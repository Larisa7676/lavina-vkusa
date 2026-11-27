-- Лавина вкуса: products, categories, settings, admins + photo storage.
-- Everyone can read what is visible on the site; only admins can change anything.

create table public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create table public.categories (
  id text primary key,
  name text not null,
  short text not null default '',
  tint text not null default 'orange',
  sort int not null default 0,
  is_visible boolean not null default true
);

create table public.occasions (
  id text primary key,
  name text not null,
  sort int not null default 0
);

create table public.products (
  id text primary key,                         -- slug used in links: product.html?id=...
  cat text not null references public.categories (id) on update cascade,
  name text not null,
  short text not null default '',
  description text not null default '',
  price int not null check (price >= 0),
  old_price int check (old_price is null or old_price >= 0),
  badges text[] not null default '{}',         -- hit | new | sale
  occasions text[] not null default '{}',
  weight text not null default '',
  size text not null default '',
  inside text[] not null default '{}',
  images text[] not null default '{}',         -- public URLs from the "products" bucket
  is_visible boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_cat_sort on public.products (cat, sort);

create table public.settings (
  id int primary key default 1 check (id = 1), -- exactly one row
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();

-- Row level security
alter table public.admins enable row level security;
alter table public.categories enable row level security;
alter table public.occasions enable row level security;
alter table public.products enable row level security;
alter table public.settings enable row level security;

create policy "admin sees own row" on public.admins for select using (user_id = auth.uid());

create policy "read categories" on public.categories for select using (is_visible or public.is_admin());
create policy "admin writes categories" on public.categories for all using (public.is_admin()) with check (public.is_admin());

create policy "read occasions" on public.occasions for select using (true);
create policy "admin writes occasions" on public.occasions for all using (public.is_admin()) with check (public.is_admin());

create policy "read products" on public.products for select using (is_visible or public.is_admin());
create policy "admin writes products" on public.products for all using (public.is_admin()) with check (public.is_admin());

create policy "read settings" on public.settings for select using (true);
create policy "admin writes settings" on public.settings for all using (public.is_admin()) with check (public.is_admin());

-- Photo storage: public to read, only admins upload / replace / delete
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "admin uploads photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'products' and public.is_admin());
create policy "admin updates photos" on storage.objects for update to authenticated
  using (bucket_id = 'products' and public.is_admin());
create policy "admin deletes photos" on storage.objects for delete to authenticated
  using (bucket_id = 'products' and public.is_admin());
