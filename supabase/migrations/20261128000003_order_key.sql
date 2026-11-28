-- One key per checkout attempt from the browser: a retried request returns the same order instead of a duplicate.
alter table public.orders add column client_key text unique;
