-- يُشغَّل مرة واحدة بعد schema.sql و seed.sql
create table profiles(id uuid primary key references auth.users on delete cascade, email text, name text default '', phone text default '',
  role text not null default 'customer' check (role in ('admin','staff','customer')), perms text[] not null default '{}');
create function new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id,email,name,phone) values (new.id,new.email,coalesce(new.raw_user_meta_data->>'name',''),coalesce(new.raw_user_meta_data->>'phone',''));
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();
insert into profiles(id,email) select id,email from auth.users;
update profiles set role='admin' where id in (select user_id from admins);
create or replace function is_admin() returns boolean language sql stable security definer set search_path = public
  as $$ select exists(select 1 from profiles where id=auth.uid() and role='admin') $$;
create function has_perm(p text) returns boolean language sql stable security definer set search_path = public
  as $$ select exists(select 1 from profiles where id=auth.uid() and (role='admin' or (role='staff' and p=any(perms)))) $$;
drop table admins;
alter table profiles enable row level security;
create policy read on profiles for select using (id=auth.uid() or is_admin());
create policy manage on profiles for update using (is_admin()) with check (is_admin());

alter table products add old_price numeric;
alter table settings add services text default '', add address text default 'دمشق، البحصة، مقابل فرن مرحبا';
alter table orders add user_id uuid references auth.users on delete set null, add name text, add phone text, add stock_taken boolean not null default false;

drop policy read on products; drop policy manage on products;
create policy read on products for select using (active or has_perm('products'));
create policy manage on products for all using (has_perm('products')) with check (has_perm('products'));
drop policy manage on settings;
create policy manage on settings for update using (has_perm('settings'));
drop policy manage on orders;
create policy read on orders for select using (user_id=auth.uid() or has_perm('orders'));
create policy manage on orders for update using (has_perm('orders'));
drop policy "admin images" on storage.objects;
create policy "staff images" on storage.objects for all using (bucket_id='products' and has_perm('products')) with check (bucket_id='products' and has_perm('products'));

create or replace function place_order(cart jsonb) returns void language plpgsql security definer set search_path = public as $$
declare l jsonb; t numeric;
begin
  if (select count(*) from jsonb_object_keys(cart)) > 50 then raise 'too many items'; end if;
  select jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'qty',c.value::int,'price',p.price)), sum(p.price*c.value::int)
    into l,t from jsonb_each_text(cart) c join products p on p.id=c.key and p.active where c.value::int between 1 and 99;
  if l is not null then
    insert into orders(items,total,user_id,name,phone) select l,t,auth.uid(),
      (select name from profiles where id=auth.uid()),(select phone from profiles where id=auth.uid());
  end if;
end $$;

-- المخزون ينقص عند تأكيد الطلب ويعود عند إلغائه
create function order_stock() returns trigger language plpgsql security definer set search_path = public as $$
declare d int := 0;
begin
  if new.status in ('confirmed','done') and not old.stock_taken then d := -1; new.stock_taken := true;
  elsif new.status in ('new','cancelled') and old.stock_taken then d := 1; new.stock_taken := false; end if;
  if d <> 0 then
    update products p set stock = greatest(p.stock + d*(i->>'qty')::int, 0)
      from jsonb_array_elements(new.items) i where p.id = i->>'id' and p.stock is not null;
  end if;
  return new;
end $$;
create trigger stock before update on orders for each row execute function order_stock();
