// Website login through the bot, step 2: the site keeps asking "has this token been confirmed?".
// Once the person pressed "Да, войти" in the bot (see tg function), it gets a signed 30-day session.
// A token works for 10 minutes after confirmation; it is random and known only to that browser and Telegram.
import { cors, db, signSession } from "../_shared/tg.ts";

const TOKEN_RE = /^[a-f0-9]{32}$/;

Deno.serve(async (req) => {
  const headers = cors(req);
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return new Response("not found", { status: 404, headers });
  const { token } = await req.json().catch(() => ({}));
  if (!TOKEN_RE.test(String(token ?? ""))) return Response.json({ ok: false, error: "bad token" }, { status: 400, headers });

  const { data: row } = await db.from("tg_logins").select("tg_user, confirmed_at").eq("token", token).maybeSingle();
  if (!row || !row.confirmed_at) return Response.json({ ok: true, pending: true }, { headers });
  if (Date.now() - +new Date(row.confirmed_at) > 10 * 60 * 1000) return Response.json({ ok: false, error: "expired" }, { headers });
  return Response.json({ ok: true, login: await signSession(row.tg_user) }, { headers });
});
