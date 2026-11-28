// Admin changes an order status. Besides saving it, this keeps points right and tells people:
//  - "cancel" returns the points the buyer spent; "done" pays the inviter for a friend's first order;
//  - the buyer (if known in Telegram) gets a short message about the new status;
//  - the inviter gets a message when points arrive.
// Called from the admin with the admin's own login token; anyone else gets 403.
import { cors, db, h, SHOP_URL, tg } from "../_shared/tg.ts";


const STATUSES = ["new", "work", "done", "cancel"];
const TO_BUYER: Record<string, (code: string) => string> = {
  work: (c) => `Заказ <b>${c}</b>: начали собирать 🍊\nМы на связи, если что-то нужно уточнить.`,
  done: (c) => `Заказ <b>${c}</b> выполнен. Спасибо, что выбрали «Лавину вкуса»! 🧡\nБудем рады отзыву.`,
  cancel: (c) => `Заказ <b>${c}</b> отменён.\nЕсли это ошибка, просто ответьте на это сообщение или позвоните нам.`,
};

Deno.serve(async (req) => {
  const headers = cors(req);
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return new Response("not found", { status: 404, headers });
  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: auth } = await db.auth.getUser(jwt);
    const uid = auth?.user?.id;
    const admin = uid && (await db.from("admins").select("user_id").eq("user_id", uid).maybeSingle()).data;
    if (!admin) return Response.json({ ok: false, error: "Нет доступа" }, { status: 403, headers });

    const { id, status } = await req.json();
    if (!STATUSES.includes(status)) return Response.json({ ok: false, error: "Неизвестный статус" }, { status: 400, headers });
    const { data: o } = await db.from("orders").select("*").eq("id", id).maybeSingle();
    if (!o) return Response.json({ ok: false, error: "Заказ не найден" }, { status: 404, headers });

    // points are moved by the database trigger; compare the order's ledger rows before and after to tell people
    const ledger = async () => Object.fromEntries(((await db.from("points").select("kind, amount").eq("order_code", o.code)).data ?? []).map((r) => [r.kind, r.amount]));
    const before = await ledger();
    const changed = o.status !== status;
    if (changed) {
      const { error } = await db.from("orders").update({ status }).eq("id", id);
      if (error) throw error;
      o.status = status;
    }
    const after = await ledger();
    const res = {
      credited: !before.referral && after.referral ? after.referral : 0,
      revoked: before.referral && !after.referral ? before.referral : 0,
      refunded: !before.refund && after.refund ? after.refund : 0,
    };

    if (changed && o.tg_user?.id && TO_BUYER[status]) {
      const extra = res.refunded ? `\nСписанные баллы (${res.refunded}) вернулись на ваш счёт.` : "";
      await tg("sendMessage", { chat_id: o.tg_user.id, parse_mode: "HTML", text: TO_BUYER[status](h(o.code)) + extra });
    }
    if (res.credited && o.referrer) {
      await tg("sendMessage", {
        chat_id: o.referrer, parse_mode: "HTML",
        text: `🎁 Ваш друг сделал первый заказ – вам начислено <b>${res.credited} баллов</b>.\n1 балл = 1 ₽, ими можно оплатить часть следующего заказа.\n\nБаланс – в разделе «Мои заказы»: ${SHOP_URL}account.html`,
        link_preview_options: { is_disabled: true },
      });
    }
    return Response.json({ ok: true, status, ...res }, { headers });
  } catch (e) {
    console.error("status failed:", e);
    return Response.json({ ok: false, error: "Не сохранилось, попробуйте ещё раз" }, { status: 500, headers });
  }
});
