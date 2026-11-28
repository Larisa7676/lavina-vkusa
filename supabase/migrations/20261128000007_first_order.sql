-- Marks a buyer's first order (by phone or Telegram, cancelled orders don't count):
-- the first-order discount is given by hand when the order is confirmed, so mom must see it.
alter table public.orders add column first_order boolean not null default false;
