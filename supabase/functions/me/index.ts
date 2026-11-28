// "My orders" for the buyer's account page. The buyer is identified only by a Telegram signature:
// initData from the mini app or the "Log in with Telegram" payload from the website. No passwords.
import { checkInitData, checkLogin, cors, db } from "../_shared/tg.ts";

Deno.serve(async (req) => {
  const headers = cors(req);
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return new Response("not found", { status: 404, headers });
  try {
    const body = await req.json().catch(() => ({}));
    const user = (await checkInitData(String(body?.initData ?? ""))) ?? (await checkLogin(body?.login));
    if (!user) return Response.json({ ok: false, error: "auth" }, { status: 401, headers });

    const { data, error } = await db.from("orders")
      .select("code, status, created_at, items, subtotal, shipping, total, delivery, customer")
      .eq("tg_user->>id", String(user.id)).order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    // only what the buyer needs to see; the admin's private note never leaves the database
    const orders = data.map((o) => ({
      code: o.code, status: o.status, created_at: o.created_at, delivery: o.delivery,
      items: o.items.map((i: any) => ({ id: i.id, name: i.name, qty: i.qty, sum: i.sum })),
      subtotal: o.subtotal, shipping: o.shipping, total: o.total,
      date: o.customer?.date || "", time: o.customer?.time || "",
    }));
    return Response.json({ ok: true, user: { first_name: user.first_name, username: user.username }, orders }, { headers });
  } catch (e) {
    console.error("me failed:", e);
    return Response.json({ ok: false, error: "Не удалось загрузить заказы. Попробуйте позже." }, { status: 500, headers });
  }
});
