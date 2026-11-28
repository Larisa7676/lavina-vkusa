-- Loyalty: buyers known by Telegram, a ledger of points, referral links.
-- 1 point = 1 rouble. Points are written only by Edge Functions (service role) and, for manual fixes, by admins.

create table public.customers (
  tg_id bigint primary key,                       -- Telegram user id (mini app or "Log in with Telegram")
  first_name text not null default '',
  username text,
  ref_code text not null unique,                  -- personal invite code: ...?ref=<code> / t.me/<bot>?start=ref_<code>
  referred_by bigint references public.customers (tg_id),
  created_at timestamptz not null default now()
);

-- Every change of a balance is a row; the balance is the sum. Rows tied to an order are unique per kind,
-- so retries and repeated status changes never credit twice.
create table public.points (
  id bigint generated always as identity primary key,
  tg_id bigint not null references public.customers (tg_id) on delete cascade,
  amount int not null,
  kind text not null check (kind in ('referral', 'spend', 'refund', 'manual', 'expire')),
  order_code text,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (order_code, kind)
);
create index points_tg on public.points (tg_id, created_at);

alter table public.orders
  add column points_used int not null default 0 check (points_used >= 0),
  add column referrer bigint;                     -- who invited this buyer (credited when the order is done)

alter table public.customers enable row level security;
alter table public.points enable row level security;

create policy "admin reads customers" on public.customers for select using (public.is_admin());
create policy "admin reads points" on public.points for select using (public.is_admin());
create policy "admin adds manual points" on public.points for insert with check (public.is_admin() and kind = 'manual');
