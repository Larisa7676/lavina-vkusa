// Buyer's account: orders, points balance and history, personal invite code.
// The buyer is identified only by a Telegram signature: initData from the mini app or the
// "Log in with Telegram" payload from the website. No passwords.
// { lite: true } skips the order list (the cart only needs the balance).
import { checkInitData, checkLogin, cors, db } from "../_shared/tg.ts";
import { balance, ensureCustomer, loyalty } from "../_shared/points.ts";

const KIND = { referral: "За приглашённого друга", spend: "Оплата заказа", refund: "Возврат за отменённый заказ", manual: "Начислено магазином", expire: "Баллы сгорели" };

Deno.serve(async (req) => {
  const headers = cors(req);
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return new Response("not found", { status: 404, headers });
  try {
    const body = await req.json().catch(() => ({}));
    const user = (await checkInitData(String(body?.initData ?? ""))) ?? (await checkLogin(body?.login));
    if (!user) return Response.json({ ok: false, error: "auth" }, { status: 401, headers });

    const [me, l] = await Promise.all([ensureCustomer(user), loyalty()]);
    const bal = await balance(user.id, l);
    const program = { enabled: l.enabled, refPercent: l.refPercent, refMax: l.refMax, maxPayPercent: l.maxPayPercent, expireDays: l.expireDays };
    const points = { balance: bal, code: me.ref_code, program };
    if (body?.lite) return Response.json({ ok: true, user: { first_name: user.first_name, username: user.username }, points }, { headers });

    const [ordersRes, historyRes, pendingRes] = await Promise.all([
      db.from("orders").select("code, status, created_at, items, subtotal, shipping, total, delivery, customer, points_used")
        .eq("tg_user->>id", String(user.id)).order("created_at", { ascending: false }).limit(100),
      db.from("points").select("amount, kind, order_code, note, created_at").eq("tg_id", user.id).order("created_at", { ascending: false }).limit(50),
      db.from("orders").select("id", { count: "exact", head: true }).eq("referrer", user.id).in("status", ["new", "work"]),
    ]);
    if (ordersRes.error) throw ordersRes.error;
    const history = (historyRes.data ?? []).map((p) => ({ amount: p.amount, what: p.kind === "manual" && p.note ? p.note[0].toUpperCase() + p.note.slice(1) : (KIND as any)[p.kind] || p.kind, code: p.order_code, at: p.created_at }));
    const invited = history.filter((h) => h.what === KIND.referral);

    // only what the buyer needs to see; the admin's private note never leaves the database
    const orders = ordersRes.data.map((o) => ({
      code: o.code, status: o.status, created_at: o.created_at, delivery: o.delivery,
      items: o.items.map((i: any) => ({ id: i.id, name: i.name, qty: i.qty, sum: i.sum })),
      subtotal: o.subtotal, shipping: o.shipping, total: o.total, points_used: o.points_used,
      date: o.customer?.date || "", time: o.customer?.time || "",
    }));
    return Response.json({
      ok: true, user: { first_name: user.first_name, username: user.username }, orders,
      points: { ...points, history, friends: invited.length, earned: invited.reduce((s, h) => s + h.amount, 0), pending: pendingRes.count ?? 0 },
    }, { headers });
  } catch (e) {
    console.error("me failed:", e);
    return Response.json({ ok: false, error: "Не удалось загрузить данные. Попробуйте позже." }, { status: 500, headers });
  }
});
