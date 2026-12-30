create table products(
  id text primary key default gen_random_uuid()::text,
  type text not null check (type in ('game','device','accessory','laptop','storage','pcacc')),
  title text not null, platform text not null, genre text not null default '',
  "desc" text not null default '', specs text not null default '', img text not null default '',
  price numeric not null check (price >= 0), stock int, hue int not null default 210,
  featured boolean not null default false, active boolean not null default true,
  sort int not null default 0, created_at timestamptz not null default now());
create index on products(active, sort desc);
create table settings(id int primary key check (id = 1), whatsapp text, phone text, currency text, about text);
insert into settings values (1,'963989815272','0989815272','ل.س','');
create table orders(id bigint generated always as identity primary key, items jsonb not null, total numeric not null,
  status text not null default 'new' check (status in ('new','confirmed','done','cancelled')), created_at timestamptz not null default now());
create table admins(user_id uuid primary key references auth.users on delete cascade);
create function is_admin() returns boolean language sql stable security definer set search_path = public
  as $$ select exists(select 1 from admins where user_id = auth.uid()) $$;
alter table products enable row level security;
alter table settings enable row level security;
alter table orders enable row level security;
alter table admins enable row level security;
create policy read on products for select using (active or is_admin());
create policy manage on products for all using (is_admin()) with check (is_admin());
create policy read on settings for select using (true);
create policy manage on settings for update using (is_admin());
create policy manage on orders for all using (is_admin()) with check (is_admin());
-- الأسعار تُحسب في الخادم، فلا يستطيع الزبون تعديلها
create function place_order(cart jsonb) returns void language plpgsql security definer set search_path = public as $$
declare l jsonb; t numeric;
begin
  if (select count(*) from jsonb_object_keys(cart)) > 50 then raise 'too many items'; end if;
  select jsonb_agg(jsonb_build_object('title',p.title,'platform',p.platform,'qty',c.value::int,'price',p.price)), sum(p.price*c.value::int)
    into l, t from jsonb_each_text(cart) c join products p on p.id = c.key and p.active where c.value::int between 1 and 99;
  if l is not null then insert into orders(items,total) values (l,t); end if;
end $$;
insert into storage.buckets(id,name,public) values ('products','products',true);
create policy "admin images" on storage.objects for all using (bucket_id='products' and is_admin()) with check (bucket_id='products' and is_admin());
