// Shared helpers for Edge Functions: Supabase admin client, Telegram Bot API, mini app initData check.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

export const TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
export const SHOP_URL = "https://larisa7676.github.io/lavina-vkusa/";
export const ADMIN_URL = SHOP_URL + "admin/";

export const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

// Never throws: a slow or broken Telegram must not break the caller (e.g. an already saved order)
export async function tg(method: string, body: Record<string, unknown>) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    const j = await r.json();
    if (!j.ok) console.error(`telegram ${method}:`, j.description);
    return j;
  } catch (e) {
    console.error(`telegram ${method} failed:`, e);
    return { ok: false, description: String(e) };
  }
}

// HTML parse mode: escape everything that comes from users (Markdown silently drops messages with "_")
export const h = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const enc = new TextEncoder();
async function hmac(key: ArrayBuffer | Uint8Array, data: string) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function sha256hex(s: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s))));
}

// Secret Telegram sends with every webhook call, derived from the bot token (nothing extra to store)
export const webhookSecret = async () => (await sha256hex(TOKEN + ":lavina-webhook")).slice(0, 48);

// Checks Telegram.WebApp.initData signature; returns the Telegram user or null.
// Keys are sorted by plain code points (not locale rules). Newer clients add a "signature" field (Ed25519,
// for third parties); depending on the client it is or isn't part of the HMAC string, so both variants are tried.
export async function checkInitData(initData: string, maxAgeSec = 86400) {
  if (!initData || !TOKEN) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get("hash");
  if (!hash) { console.warn("initData: no hash"); return null; }
  const pairs = [...p.entries()].filter(([k]) => k !== "hash").sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const secret = await hmac(enc.encode("WebAppData"), TOKEN);
  const variants = [pairs, pairs.filter(([k]) => k !== "signature")];
  let ok = false;
  for (const v of variants) {
    if (hex(await hmac(secret, v.map(([k, val]) => `${k}=${val}`).join("\n"))) === hash) { ok = true; break; }
  }
  if (!ok) { console.warn("initData: bad hash, keys:", pairs.map(([k]) => k).join(",")); return null; }
  if (Date.now() / 1000 - Number(p.get("auth_date") || 0) > maxAgeSec) { console.warn("initData: too old"); return null; }
  try {
    const u = JSON.parse(p.get("user") || "null");
    return u && { id: u.id, username: u.username ?? null, first_name: u.first_name ?? "", last_name: u.last_name ?? "" };
  } catch {
    return null;
  }
}

// Checks the "Log in with Telegram" widget payload from the website; returns the Telegram user or null.
// Signature rules differ from the mini app: secret = SHA-256(bot token). Logins stay valid for 30 days.
export async function checkLogin(login: any, maxAgeSec = 30 * 86400) {
  if (!login || typeof login !== "object" || !TOKEN || !login.hash) return null;
  const check = Object.keys(login).filter((k) => k !== "hash" && login[k] != null).sort()
    .map((k) => `${k}=${login[k]}`).join("\n");
  const secret = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(TOKEN)));
  if (hex(await hmac(secret, check)) !== String(login.hash)) return null;
  if (Date.now() / 1000 - Number(login.auth_date || 0) > maxAgeSec) return null;
  return { id: Number(login.id), username: login.username ?? null, first_name: login.first_name ?? "", last_name: login.last_name ?? "" };
}

// Site addresses allowed to call our functions from the browser
const ORIGINS = ["https://larisa7676.github.io", "http://localhost:5190", "http://127.0.0.1:5190"];
export function cors(req: Request) {
  const o = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
    "Vary": "Origin",
  };
}
