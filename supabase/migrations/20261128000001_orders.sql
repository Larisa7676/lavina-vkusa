-- Orders from the site and the Telegram mini app + Telegram chats that receive order notifications.
-- Orders are written only by the "order" Edge Function (service role); admins read and change status.

create sequence public.order_no_seq start 1001;

create table public.orders (
  id bigint primary key default nextval('public.order_no_seq'),
  code text not null unique,                      -- human number, e.g. LV-1001
  source text not null check (source in ('site', 'telegram')),
  status text not null default 'new' check (status in ('new', 'work', 'done', 'cancel')),
  items jsonb not null,                           -- [{id, name, price, qty, sum}] with prices from the database
  subtotal int not null,
  shipping int,                                   -- null = by CDEK tariff
  total int not null,
  delivery text not null check (delivery in ('courier', 'pickup', 'cdek')),
  customer jsonb not null,                        -- name, phone, recipient, city, address, date, time, card, comment
  tg_user jsonb,                                  -- Telegram buyer (id, username, first_name) for mini app orders
  note text not null default '',                  -- admin's private note
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_created on public.orders (created_at desc);
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- Telegram chats that get "new order" messages (mom, Valery)
create table public.tg_admins (
  chat_id bigint primary key,
  name text not null default '',
  linked_at timestamptz not null default now()
);

-- One-time codes: admin presses "Connect Telegram" -> t.me/<bot>?start=link_<code>
create table public.tg_link_codes (
  code text primary key,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;
alter table public.tg_admins enable row level security;
alter table public.tg_link_codes enable row level security;

create policy "admin reads orders" on public.orders for select using (public.is_admin());
create policy "admin updates orders" on public.orders for update using (public.is_admin()) with check (public.is_admin());

create policy "admin reads tg chats" on public.tg_admins for select using (public.is_admin());
create policy "admin removes tg chats" on public.tg_admins for delete using (public.is_admin());

create policy "admin creates link codes" on public.tg_link_codes for insert with check (public.is_admin());
