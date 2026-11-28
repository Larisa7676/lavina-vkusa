-- Website login through the bot: the site makes a random token and opens t.me/<bot>?start=login_<token>;
-- the bot asks "log in as ...?", the person confirms, and the site (which keeps asking the server) gets a session.
-- Only Edge Functions touch this table (no policies = no access for site visitors).
create table public.tg_logins (
  token text primary key,
  tg_user jsonb,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.tg_logins enable row level security;
