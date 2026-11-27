-- Order number is derived from the id, so two orders can never get the same number.
alter table public.orders drop column code;
alter table public.orders add column code text generated always as ('LV-' || id::text) stored unique;
