// Accepts an order from the site or the Telegram mini app: validates it, recalculates prices from the
// database (never trusts the browser), saves it and notifies admins in Telegram.
import { ADMIN_URL, checkInitData, db, h, tg } from "../_shared/tg.ts";

const ORIGINS = ["https://larisa7676.github.io", "http://localhost:5190", "http://127.0.0.1:5190"];
const WAYS: Record<string, { title: string; need: string[] }> = {
  courier: { title: "Курьер по городу", need: ["name", "phone", "address", "date"] },
  pickup: { title: "Самовывоз", need: ["name", "phone", "date"] },
  cdek: { title: "СДЭК по России", need: ["name", "phone", "city", "address"] },
};
const FIELDS = ["name", "phone", "recipient", "city", "address", "date", "time", "card", "comment"];
const LABELS: Record<string, string> = { recipient: "Получатель", city: "Город", address: "Адрес", date: "Дата", time: "Время", card: "Открытка", comment: "Комментарий" };

const rub = (n: number) => n.toLocaleString("ru-RU").replace(/ /g, " ") + " ₽";

function cors(req: Request) {
  const o = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
    "Vary": "Origin",
  };
}

class Bad extends Error {}

async function build(body: any) {
  const way = String(body?.delivery ?? "");
  if (!WAYS[way]) throw new Bad("Выберите способ доставки");
  const c: Record<string, string> = {};
  for (const f of FIELDS) c[f] = String(body?.customer?.[f] ?? "").trim().slice(0, f === "comment" || f === "card" ? 600 : 200);
  for (const f of WAYS[way].need) if (!c[f]) throw new Bad("Заполните все обязательные поля");
  if (c.phone.replace(/\D/g, "").length < 10) throw new Bad("Проверьте номер телефона");

  const raw = Array.isArray(body?.items) ? body.items.slice(0, 50) : [];
  const qty = new Map<string, number>();
  for (const it of raw) {
    const q = Math.floor(Number(it?.qty));
    if (typeof it?.id === "string" && q >= 1 && q <= 99) qty.set(it.id, (qty.get(it.id) ?? 0) + q);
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
  return { way, customer: c, items, subtotal, shipping, total: subtotal + (shipping ?? 0) };
}

function message(o: any, code: string, tgUser: any) {
  const c = o.customer;
  const rows = [
    `🛍 <b>Новый заказ ${code}</b> · ${tgUser ? "из Telegram" : "с сайта"}`, "",
    ...o.items.map((i: any) => `• ${h(i.name)} × ${i.qty} = ${rub(i.sum)}`), "",
    `Товары: ${rub(o.subtotal)}`,
    `Доставка (${WAYS[o.way].title}): ${o.shipping === null ? "по тарифу СДЭК" : o.shipping === 0 ? "бесплатно" : rub(o.shipping)}`,
    `<b>Итого: ${rub(o.total)}${o.shipping === null ? " + СДЭК" : ""}</b>`, "",
    `👤 ${h(c.name)}`, `📞 ${h(c.phone)}`,
  ];
  if (tgUser) rows.push(`💬 ${tgUser.username ? "@" + h(tgUser.username) : `<a href="tg://user?id=${tgUser.id}">${h(tgUser.first_name || "покупатель")}</a>`}`);
  for (const [k, label] of Object.entries(LABELS)) {
    if (!c[k]) continue;
    const v = k === "date" ? c[k].split("-").reverse().join(".") : c[k];
    rows.push(`${label}: ${h(v)}`);
  }
  rows.push("", `Все заказы: ${ADMIN_URL}`);
  return rows.join("\n");
}

Deno.serve(async (req) => {
  const headers = cors(req);
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return new Response("not found", { status: 404, headers });
  try {
    const body = await req.json();
    const o = await build(body);
    const tgUser = await checkInitData(String(body?.initData ?? ""));

    // simple anti-spam: at most 3 orders from one phone in 10 minutes
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count } = await db.from("orders").select("id", { count: "exact", head: true })
      .eq("customer->>phone", o.customer.phone).gte("created_at", since);
    if ((count ?? 0) >= 3) throw new Bad("Слишком много заказов подряд. Позвоните нам, и мы всё оформим.");

    const { data: saved, error } = await db.from("orders").insert({
      source: tgUser ? "telegram" : "site", items: o.items, subtotal: o.subtotal, shipping: o.shipping,
      total: o.total, delivery: o.way, customer: o.customer, tg_user: tgUser,
    }).select("code").single();
    if (error) throw error;

    const text = message(o, saved.code, tgUser);
    const { data: chats } = await db.from("tg_admins").select("chat_id");
    await Promise.all((chats ?? []).map((ch) =>
      tg("sendMessage", { chat_id: ch.chat_id, text, parse_mode: "HTML", link_preview_options: { is_disabled: true } })));
    if (tgUser) {
      await tg("sendMessage", {
        chat_id: tgUser.id, parse_mode: "HTML",
        text: `Спасибо! Заказ <b>${saved.code}</b> принят 🎉\nСумма: ${rub(o.total)}${o.shipping === null ? " + доставка СДЭК" : ""}.\nМы свяжемся с вами, чтобы подтвердить детали.`,
      });
    }
    return Response.json({ ok: true, code: saved.code, total: o.total, shipping: o.shipping, notified: (chats ?? []).length }, { headers });
  } catch (e) {
    const bad = e instanceof Bad;
    if (!bad) console.error("order failed:", e);
    return Response.json({ ok: false, error: bad ? e.message : "Не удалось отправить заказ. Попробуйте ещё раз или позвоните нам." },
      { status: bad ? 400 : 500, headers });
  }
});
