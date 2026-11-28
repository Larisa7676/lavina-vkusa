// Telegram bot webhook: /start with the shop button, linking admin chats for order notifications.
// POST ?action=setup (with the SETUP_KEY secret) registers the webhook, menu button and descriptions.
import { ADMIN_URL, db, h, SHOP_URL, tg, webhookSecret } from "../_shared/tg.ts";
import { byCode, ensureCustomer, isFirstOrder, loyalty } from "../_shared/points.ts";

const SHOP_BUTTON = { inline_keyboard: [[{ text: "🍊 Открыть магазин", web_app: { url: SHOP_URL } }]] };

// ---- website login through the bot ----
// site -> t.me/<bot>?start=login_<page>_<token> -> "Войти как ...?" [Да, войти] -> site gets a session (auth function)
const PAGES: Record<string, string> = { c: "cart.html", a: "account.html", h: "index.html" };
const LOGIN_TTL = 10 * 60 * 1000;
const fresh = (iso: string) => Date.now() - +new Date(iso) < LOGIN_TTL;

async function loginAsk(chat: number, from: any, page: string, token: string) {
  const { data: row } = await db.from("tg_logins").select("created_at, confirmed_at").eq("token", token).maybeSingle();
  if (row && (row.confirmed_at || !fresh(row.created_at))) {
    await tg("sendMessage", { chat_id: chat, text: "Эта ссылка для входа уже использована или устарела. Нажмите «Войти через Telegram» на сайте ещё раз." });
    return;
  }
  if (!row) {
    await db.from("tg_logins").delete().lt("created_at", new Date(Date.now() - 86400000).toISOString());   // tidy up old tokens
    await db.from("tg_logins").insert({ token });
  }
  const who = [from.first_name, from.last_name].filter(Boolean).join(" ") || (from.username ? "@" + from.username : "вы");
  await tg("sendMessage", {
    chat_id: chat, parse_mode: "HTML",
    text: `Войти на сайт «Лавина вкуса» как <b>${h(who)}</b>?\n\nЕсли вы сейчас не нажимали «Войти» на сайте, просто не нажимайте кнопку.`,
    reply_markup: { inline_keyboard: [[{ text: "✅ Да, войти", callback_data: `login:${page}:${token}` }]] },
  });
}

async function onCallback(q: Record<string, any>) {
  const m = String(q.data ?? "").match(/^login:([cah]):([a-f0-9]{32})$/);
  if (!m) { await tg("answerCallbackQuery", { callback_query_id: q.id }); return; }
  const [, page, token] = m;
  const { data: row } = await db.from("tg_logins").select("created_at, confirmed_at, tg_user").eq("token", token).maybeSingle();
  const mine = row?.tg_user?.id === q.from.id;
  if (!row || !fresh(row.created_at) || (row.confirmed_at && !mine)) {
    await tg("answerCallbackQuery", { callback_query_id: q.id, text: "Ссылка устарела. Нажмите «Войти» на сайте ещё раз.", show_alert: true });
    return;
  }
  const u = { id: q.from.id, first_name: q.from.first_name ?? "", last_name: q.from.last_name ?? "", username: q.from.username ?? null };
  if (!row.confirmed_at) await db.from("tg_logins").update({ tg_user: u, confirmed_at: new Date().toISOString() }).eq("token", token).is("confirmed_at", null);
  await ensureCustomer(u);
  await tg("answerCallbackQuery", { callback_query_id: q.id, text: "Готово!" });
  await tg("editMessageText", {
    chat_id: q.message.chat.id, message_id: q.message.message_id, parse_mode: "HTML",
    text: `✅ Вы вошли на сайт как <b>${h(u.first_name || u.username || "покупатель")}</b>.\n\nВернитесь в браузер: страница обновится сама. Или нажмите кнопку ниже.`,
    reply_markup: { inline_keyboard: [[{ text: "↩️ Вернуться на сайт", url: `${SHOP_URL}${PAGES[page]}?login=${token}` }]] },
  });
}

async function onMessage(msg: Record<string, any>) {
  const chat = msg.chat.id;
  const text: string = msg.text ?? "";
  const name = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ");

  const login = text.match(/^\/start\s+login_([cah])_([a-f0-9]{32})$/);
  if (login && msg.from?.id) { await loginAsk(chat, msg.from, login[1], login[2]); return; }

  const link = text.match(/^\/start\s+link_([a-z0-9]{12,64})$/i);
  if (link) {
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { data: code } = await db.from("tg_link_codes").select("code").eq("code", link[1]).gte("created_at", since).maybeSingle();
    if (!code) {
      await tg("sendMessage", { chat_id: chat, text: "Ссылка устарела. Нажмите «Подключить Telegram» в админке ещё раз." });
      return;
    }
    await db.from("tg_link_codes").delete().eq("code", link[1]);
    await db.from("tg_admins").upsert({ chat_id: chat, name });
    await tg("sendMessage", {
      chat_id: chat, parse_mode: "HTML",
      text: `Готово, ${h(name || "вы подключены")}! 🎉\nСюда будут приходить новые заказы с сайта и из магазина в Telegram.\n\nВсе заказы также видны в админке: ${ADMIN_URL}`,
    });
    return;
  }

  // invite link t.me/<bot>?start=ref_<code>: remember who invited this person (new buyers only)
  const ref = text.match(/^\/start\s+ref_([a-z0-9]{4,16})$/i);
  let invited = false;
  if (ref && msg.from?.id) {
    const l = await loyalty();
    const me = await ensureCustomer({ id: msg.from.id, first_name: msg.from.first_name, username: msg.from.username });
    const owner = await byCode(ref[1]);
    if (l.enabled && owner && owner !== me.tg_id && !me.referred_by && (await isFirstOrder("-", me.tg_id))) {
      await db.from("customers").update({ referred_by: owner }).eq("tg_id", me.tg_id);
      invited = true;
    }
  }

  if (text.startsWith("/start")) {
    const { data: st } = invited ? await db.from("settings").select("data").eq("id", 1).single() : { data: null };
    const disc = st?.data?.firstOrderDiscount;
    await tg("sendMessage", {
      chat_id: chat, parse_mode: "HTML", reply_markup: SHOP_BUTTON,
      text: `Здравствуйте${name ? ", " + h(name) : ""}! 🍊\n\n<b>Лавина вкуса</b> – мастерская вкусных букетов.\nФруктовые букеты, букеты из сухофруктов, пастила и подарочные наборы.\n\nНажмите «Открыть магазин», выберите подарок и оформите заказ прямо здесь.${invited ? `\n\n🎁 Вас пригласил друг${disc ? `: на первый заказ скидка ${disc}%, мы учтём её при подтверждении` : ""}.` : ""}`,
    });
    return;
  }

  const { data: st } = await db.from("settings").select("data").eq("id", 1).single();
  const phone = st?.data?.phone ? ` или позвоните: ${st.data.phone}` : "";
  await tg("sendMessage", {
    chat_id: chat, reply_markup: SHOP_BUTTON,
    text: `Чтобы выбрать подарок, откройте магазин 👇\nЕсть вопрос? Напишите его в комментарии к заказу${phone}.`,
  });
}

async function setup() {
  const before = (await tg("getWebhookInfo", {})).result;
  const ours = `${Deno.env.get("SUPABASE_URL")}/functions/v1/tg`;
  if (before?.url && before.url !== ours) {
    return { ok: false, reason: "bot already has another webhook", url: before.url };
  }
  const me = (await tg("getMe", {})).result;
  const res = {
    me: me?.username,
    webhook: (await tg("setWebhook", { url: ours, secret_token: await webhookSecret(), allowed_updates: ["message", "callback_query"], drop_pending_updates: true })).ok,
    menu: (await tg("setChatMenuButton", { menu_button: { type: "web_app", text: "Магазин", web_app: { url: SHOP_URL } } })).ok,
    commands: (await tg("setMyCommands", { commands: [{ command: "start", description: "Открыть магазин" }] })).ok,
    description: (await tg("setMyDescription", { description: "Лавина вкуса – мастерская вкусных букетов 🍊\nФруктовые букеты, букеты из сухофруктов, пастила и подарочные наборы. Выбирайте и заказывайте прямо в Telegram." })).ok,
    short: (await tg("setMyShortDescription", { short_description: "Фруктовые букеты, пастила и подарочные наборы. Заказ прямо в Telegram 🍊" })).ok,
  };
  return { ok: true, ...res };
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "POST" && url.searchParams.get("action") === "setup") {
    const auth = req.headers.get("Authorization") ?? "";
    const key = Deno.env.get("SETUP_KEY");
    if (!key || auth !== `Bearer ${key}`) return new Response("forbidden", { status: 403 });
    return Response.json(await setup());
  }
  if (req.method !== "POST" || req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== await webhookSecret()) {
    return new Response("not found", { status: 404 });
  }
  try {
    const update = await req.json();
    if (update.message) await onMessage(update.message);
    if (update.callback_query) await onCallback(update.callback_query);
  } catch (e) {
    console.error("tg update failed:", e);
  }
  return new Response("ok"); // always 200, otherwise Telegram retries the same update
});
