// Loyalty rules shared by the order, me and tg functions.
// 1 point = 1 rouble. The inviter gets points only when the friend's FIRST order is marked "done",
// points can pay only part of an order, and they expire after a quiet period.
import { db } from "./tg.ts";

export const DEFAULTS = {
  enabled: true,
  refPercent: 10,     // inviter gets this % of the friend's first order (goods only)...
  refMax: 500,        // ...but not more than this
  maxPayPercent: 30,  // points can cover at most this % of the goods in an order
  expireDays: 180,    // balance burns if there was no activity (orders, credits) for this long
};
export type Loyalty = typeof DEFAULTS;

export async function loyalty(): Promise<Loyalty> {
  const { data } = await db.from("settings").select("data").eq("id", 1).single();
  const l = { ...DEFAULTS, ...(data?.data?.loyalty ?? {}) };
  for (const k of ["refPercent", "refMax", "maxPayPercent", "expireDays"] as const) l[k] = Math.max(0, Math.round(Number(l[k]) || 0));
  l.maxPayPercent = Math.min(l.maxPayPercent, 100);
  return l;
}

const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");

// Buyer record (created on first contact). Keeps name and username fresh.
export async function ensureCustomer(u: { id: number; first_name?: string; username?: string | null }) {
  const { data: have } = await db.from("customers").select("*").eq("tg_id", u.id).maybeSingle();
  if (have) {
    if (have.first_name !== (u.first_name ?? "") || have.username !== (u.username ?? null)) {
      await db.from("customers").update({ first_name: u.first_name ?? "", username: u.username ?? null }).eq("tg_id", u.id);
    }
    return have;
  }
  for (let i = 0; i < 5; i++) {
    const row = { tg_id: u.id, first_name: u.first_name ?? "", username: u.username ?? null, ref_code: newCode() };
    const { data, error } = await db.from("customers").insert(row).select("*").single();
    if (!error) return data;
    if (error.code === "23505") {                        // same user created in parallel, or code collision
      const { data: again } = await db.from("customers").select("*").eq("tg_id", u.id).maybeSingle();
      if (again) return again;
      continue;
    }
    throw error;
  }
  throw new Error("could not create customer");
}

export const byCode = async (code: string) =>
  /^[a-z0-9]{4,16}$/i.test(code) ? (await db.from("customers").select("tg_id").eq("ref_code", code.toLowerCase()).maybeSingle()).data?.tg_id ?? null : null;

// Current balance; burns it (with a visible "expire" row) after a long quiet period
export async function balance(tg: number, l: Loyalty) {
  const { data } = await db.from("points").select("amount, created_at").eq("tg_id", tg);
  const rows = data ?? [];
  const sum = rows.reduce((s, r) => s + r.amount, 0);
  if (sum > 0 && l.expireDays > 0) {
    const last = Math.max(...rows.map((r) => +new Date(r.created_at)));
    const { data: lastOrder } = await db.from("orders").select("created_at").eq("tg_user->>id", String(tg))
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    const active = Math.max(last, lastOrder ? +new Date(lastOrder.created_at) : 0);
    if (Date.now() - active > l.expireDays * 86400000) {
      await db.from("points").insert({ tg_id: tg, amount: -sum, kind: "expire", note: `не было заказов ${l.expireDays} дней` });
      return 0;
    }
  }
  return Math.max(0, sum);
}

// Has this person ordered before (any order that wasn't cancelled)? Checked by phone and by Telegram.
export async function isFirstOrder(digits: string, tg: number | null) {
  const or = [`customer->>phone_digits.eq.${digits}`, ...(tg ? [`tg_user->>id.eq.${tg}`] : [])].join(",");
  const { count } = await db.from("orders").select("id", { count: "exact", head: true }).or(or).neq("status", "cancel");
  return !count;
}

// Who invited this buyer, if the order qualifies: first order, not self-invite (by Telegram or by phone)
export async function findReferrer(digits: string, tg: number | null, refCode: string) {
  if (!(await isFirstOrder(digits, tg))) return null;
  let cand: number | null = null;
  if (tg) cand = (await db.from("customers").select("referred_by").eq("tg_id", tg).maybeSingle()).data?.referred_by ?? null;
  if (!cand && refCode) cand = await byCode(refCode);
  if (!cand || cand === tg) return null;
  const { count } = await db.from("orders").select("id", { count: "exact", head: true })
    .eq("tg_user->>id", String(cand)).eq("customer->>phone_digits", digits);
  return count ? null : cand;
}

// Crediting / refunding on status changes lives in the database (trigger orders_points_sync,
// migration 20261128000005), so it works however the status is changed.
