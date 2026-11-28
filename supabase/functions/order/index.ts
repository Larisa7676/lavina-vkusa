// Accepts an order from the site or the Telegram mini app: validates it, recalculates prices from the
// database (never trusts the browser), saves it and notifies admins in Telegram.
import { ADMIN_URL, checkInitData, checkLogin, cors, db, h, tg } from "../_shared/tg.ts";
import { balance, ensureCustomer, findReferrer, isFirstOrder, loyalty } from "../_shared/points.ts";

const WAYS: Record<string, { title: string; need: string[] }> = {
  courier: { title: "Курьер по городу", need: ["name", "phone", "address", "date"] },
  pickup: { title: "Самовывоз", need: ["name", "phone", "date"] },
  cdek: { title: "СДЭК по России", need: ["name", "phone", "city", "address"] },
};
const FIELDS = ["name", "phone", "recipient", "city", "address", "date", "time", "card", "comment"];
const LABELS: Record<string, string> = { recipient: "Получатель", city: "Город", address: "Адрес", date: "Дата", time: "Время", card: "Открытка", comment: "Комментарий" };

const rub = (n: number) => n.toLocaleString("ru-RU").replace(/ /g, " ") + " ₽";

class Bad extends Error {}

async function build(body: any) {
  const way = String(body?.delivery ?? "");
  if (!WAYS[way]) throw new Bad("Выберите способ доставки");
  const c: Record<string, string> = {};
  for (const f of FIELDS) c[f] = String(body?.customer?.[f] ?? "").trim().slice(0, f === "comment" || f === "card" ? 600 : 200);
  for (const f of WAYS[way].need) if (!c[f]) throw new Bad("Заполните все обязательные поля");
  const digits = phoneDigits(c.phone);
  if (digits.length < 10 || digits.length > 15) throw new Bad("Проверьте номер телефона");
  if (c.date) checkDate(c.date);

  const raw = Array.isArray(body?.items) ? body.items.slice(0, 50) : [];
  const qty = new Map<string, number>();
  for (const it of raw) {
    const q = Math.floor(Number(it?.qty));
    if (typeof it?.id === "string" && q >= 1) qty.set(it.id, Math.min(99, (qty.get(it.id) ?? 0) + q));
  }
  if (!qty.size) throw new Bad("Корзина пуста");

  const { data: products } = await db.from("products").select("id, name, price, cat").in("id", [...qty.keys()]).eq("is_visible", true);
  if (!products?.length || products.length !== qty.size) throw new Bad("Некоторых товаров уже нет в продаже – обновите корзину");
  if (way === "cdek" && products.some((p) => p.cat === "bouquets")) throw new Bad("Свежие букеты не отправляем СДЭК");

  const items = products.map((p) => ({ id: p.id, name: p.name, price: p.price, qty: qty.get(p.id)!, sum: p.price * qty.get(p.id)! }));
  const subtotal = items.reduce((s, i) => s + i.sum, 0);
  const { data: st } = await db.from("settings").select("data").eq("id", 1).single();
  const courier = st?.data?.delivery?.courier ?? { price: 0 };
  const shipping = way === "pickup" ? 0 : way === "cdek" ? null : courier.freeFrom && subtotal >= courier.freeFrom ? 0 : (courier.price ?? 0);
  return { way, customer: c, digits, items, subtotal, shipping, total: subtotal + (shipping ?? 0) };
}

// 8 988 338-99-76, +7 (988) 3389976 and 79883389976 are the same number
const phoneDigits = (s: string) => s.replace(/\D/g, "").replace(/^8(?=\d{10}$)/, "7");

// Delivery date: real YYYY-MM-DD, not earlier than yesterday (buyers may be in other time zones), within a year
function checkDate(s: string) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T00:00:00Z") : null;
  if (!d || isNaN(+d) || d.toISOString().slice(0, 10) !== s) throw new Bad("Проверьте дату доставки");
  const day = 86400000, msk = Date.now() + 3 * 3600000;
  const today = Date.UTC(new Date(msk).getUTCFullYear(), new Date(msk).getUTCMonth(), new Date(msk).getUTCDate());
  if (+d < today - day) throw new Bad("Дата доставки уже прошла – выберите другую");
  if (+d > today + 366 * day) throw new Bad("Проверьте дату доставки");
}

const KEY_RE = /^[a-z0-9-]{8,64}$/i;

async function existing(key: string) {
  const { data } = await db.from("orders").select("code, total, shipping").eq("client_key", key).maybeSingle();
  return data && { ok: true, code: data.code, total: data.total, shipping: data.shipping, repeat: true };
}

function message(o: any, code: string, tgUser: any) {
  const c = o.customer;
  const rows = [
    `🛍 <b>Новый заказ ${code}</b> · ${o.fromApp ? "из Telegram" : "с сайта"}`, "",
    ...o.items.map((i: any) => `• ${h(i.name)} × ${i.qty} = ${rub(i.sum)}`), "",
    `Товары: ${rub(o.subtotal)}`,
    `Доставка (${WAYS[o.way].title}): ${o.shipping === null ? "по тарифу СДЭК" : o.shipping === 0 ? "бесплатно" : rub(o.shipping)}`,
    ...(o.used ? [`Баллами: −${rub(o.used)}`] : []),
    `<b>Итого: ${rub(o.total)}${o.shipping === null ? " + СДЭК" : ""}</b>`, "",
    `👤 ${h(c.name)}`, `📞 ${h(c.phone)}`,
  ];
  if (tgUser) rows.push(`💬 ${tgUser.username ? "@" + h(tgUser.username) : `<a href="tg://user?id=${tgUser.id}">${h(tgUser.first_name || "покупатель")}</a>`}`);
  for (const [k, label] of Object.entries(LABELS)) {
    if (!c[k]) continue;
    const v = k === "date" ? c[k].split("-").reverse().join(".") : c[k];
    rows.push(`${label}: ${h(v)}`);
  }
  if (o.first) rows.push("", o.disc ? `🎉 <b>Первый заказ – скидка ${o.disc}%</b> (≈ ${rub(Math.round((o.subtotal - (o.used || 0)) * o.disc / 100))}), учесть при подтверждении` : "🎉 <b>Первый заказ</b>");
  if (o.refName) rows.push("", `🤝 Пришёл по приглашению: ${h(o.refName)}`);
  rows.push("", `Все заказы: ${ADMIN_URL}`);
  return rows.join("\n");
}

Deno.serve(async (req) => {
  const headers = cors(req);
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return new Response("not found", { status: 404, headers });
  try {
    const body = await req.json().catch(() => { throw new Bad("Не удалось прочитать заказ. Обновите страницу и попробуйте ещё раз."); });

    // hidden "website" field: people never see it, bots fill it in. Pretend success, save nothing.
    if (String(body?.customer?.website ?? "").trim()) return Response.json({ ok: true, code: "LV-0000", total: 0, shipping: 0 }, { headers });

    // the same checkout retried (bad connection, double tap): answer with the order already saved
    const key = KEY_RE.test(String(body?.key ?? "")) ? String(body.key) : null;
    if (key) { const prev = await existing(key); if (prev) return Response.json(prev, { headers }); }

    const o = await build(body);
    // buyer's Telegram: from the mini app, or from "Log in with Telegram" on the website
    const appUser = await checkInitData(String(body?.initData ?? ""));
    const tgUser = appUser ?? await checkLogin(body?.login);
    // every order belongs to a Telegram account: that is how the buyer sees its status, gets messages and points
    if (!tgUser) throw new Bad("Войдите через Telegram, чтобы оформить заказ. Нет Telegram? Позвоните нам или напишите в WhatsApp.");

    // anti-spam: at most 3 orders from one number and 30 orders in total per 10 minutes
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const [mine, all] = await Promise.all([
      db.from("orders").select("id", { count: "exact", head: true }).eq("customer->>phone_digits", o.digits).gte("created_at", since),
      db.from("orders").select("id", { count: "exact", head: true }).gte("created_at", since),
    ]);
    if ((mine.count ?? 0) >= 3) throw new Bad("Слишком много заказов подряд. Позвоните нам, и мы всё оформим.");
    if ((all.count ?? 0) >= 30) throw new Bad("Сейчас очень много заказов. Позвоните или напишите нам, и мы всё оформим.");

    // loyalty: who invited this buyer (first order only) and how many points they pay with
    const l = await loyalty();
    if (tgUser) await ensureCustomer(tgUser);
    // first order of this person (by phone or Telegram): the first-order discount is applied by hand
    const first = await isFirstOrder(o.digits, tgUser?.id ?? null);
    const { data: st } = await db.from("settings").select("data").eq("id", 1).single();
    const disc = first ? Math.max(0, Math.round(Number(st?.data?.firstOrderDiscount) || 0)) : 0;
    const referrer = l.enabled ? await findReferrer(o.digits, tgUser?.id ?? null, String(body?.ref ?? "")) : null;
    let used = 0;
    const want = Math.floor(Number(body?.points) || 0);
    if (l.enabled && tgUser && want > 0) {
      used = Math.min(want, await balance(tgUser.id, l), Math.floor((o.subtotal * l.maxPayPercent) / 100));
      used = Math.max(0, used);
    }
    o.total -= used;

    const { data: saved, error } = await db.from("orders").insert({
      source: appUser ? "telegram" : "site", items: o.items, subtotal: o.subtotal, shipping: o.shipping,
      total: o.total, delivery: o.way, customer: { ...o.customer, phone_digits: o.digits }, tg_user: tgUser, client_key: key,
      points_used: used, referrer, first_order: first,
    }).select("code").single();
    if (error) {
      // two identical requests at the same moment: the second one hits the unique key
      if (key && error.code === "23505") { const prev = await existing(key); if (prev) return Response.json(prev, { headers }); }
      throw error;
    }

    if (used) await db.from("points").insert({ tg_id: tgUser!.id, amount: -used, kind: "spend", order_code: saved.code, note: "оплата заказа" });
    const ref = referrer ? (await db.from("customers").select("first_name, username").eq("tg_id", referrer).maybeSingle()).data : null;
    const refName = ref ? (ref.username ? "@" + ref.username : ref.first_name || "покупатель") : "";

    // notifications never fail the order: tg() swallows errors and times out after 8 s
    const text = message({ ...o, fromApp: !!appUser, used, refName, first, disc }, saved.code, tgUser);
    const { data: chats } = await db.from("tg_admins").select("chat_id");
    await Promise.allSettled((chats ?? []).map((ch) =>
      tg("sendMessage", { chat_id: ch.chat_id, text, parse_mode: "HTML", link_preview_options: { is_disabled: true } })));
    if (tgUser) {
      await tg("sendMessage", {
        chat_id: tgUser.id, parse_mode: "HTML",
        text: `Спасибо! Заказ <b>${saved.code}</b> принят 🎉\nСумма: ${rub(o.total)}${o.shipping === null ? " + доставка СДЭК" : ""}${used ? ` (списано ${used} баллов)` : ""}.${disc ? `\nЭто ваш первый заказ – скидку ${disc}% учтём при подтверждении.` : ""}\nМы свяжемся с вами, чтобы подтвердить детали.`,
      });
    }
    return Response.json({ ok: true, code: saved.code, total: o.total, shipping: o.shipping, points: used, first, discount: disc, notified: (chats ?? []).length }, { headers });
  } catch (e) {
    const bad = e instanceof Bad;
    if (!bad) console.error("order failed:", e);
    return Response.json({ ok: false, error: bad ? e.message : "Не удалось отправить заказ. Попробуйте ещё раз или позвоните нам." },
      { status: bad ? 400 : 500, headers });
  }
});
