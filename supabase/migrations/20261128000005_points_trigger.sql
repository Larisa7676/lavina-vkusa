-- Points follow the order status inside the database, whoever changes it
-- (the admin page, an old cached copy of it, or a manual edit in Supabase):
--  - cancelled: points the buyer spent come back; un-cancelled: taken again;
--  - done: the inviter gets refPercent% of the goods (max refMax); not done any more: taken back.
-- Rows are unique per (order_code, kind), so repeats never credit twice.
create or replace function public.orders_points_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  l jsonb := coalesce((select data -> 'loyalty' from public.settings where id = 1), '{}'::jsonb);
  pct int := coalesce((l ->> 'refPercent')::int, 10);
  mx int := coalesce((l ->> 'refMax')::int, 500);
  buyer bigint := (new.tg_user ->> 'id')::bigint;
  amt int;
begin
  if new.status is not distinct from old.status then return new; end if;

  if new.points_used > 0 and buyer is not null then
    if new.status = 'cancel' then
      insert into public.points (tg_id, amount, kind, order_code, note)
      values (buyer, new.points_used, 'refund', new.code, 'заказ отменён')
      on conflict (order_code, kind) do nothing;
    else
      delete from public.points where order_code = new.code and kind = 'refund';
    end if;
  end if;

  if new.referrer is not null then
    if new.status = 'done' then
      amt := least(mx, floor(greatest(0, new.subtotal - new.points_used) * pct / 100.0)::int);
      if amt > 0 then
        insert into public.points (tg_id, amount, kind, order_code, note)
        values (new.referrer, amt, 'referral', new.code, 'друг сделал первый заказ')
        on conflict (order_code, kind) do nothing;
      end if;
    else
      delete from public.points where order_code = new.code and kind = 'referral';
    end if;
  end if;
  return new;
end $$;

create trigger orders_points after update of status on public.orders
  for each row execute function public.orders_points_sync();
