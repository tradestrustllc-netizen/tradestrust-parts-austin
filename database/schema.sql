create table public.parts_locator_catalog (
  slug text primary key,
  trade text not null check (trade = 'Plumbing'),
  title text not null,
  model text not null,
  keywords text[] not null,
  offers jsonb not null default '[]',
  fit_note text not null
);
create table public.parts_locator_suppliers (
  slug text primary key,
  retailer text not null,
  branch text not null,
  address text not null,
  phone text not null,
  lat double precision not null,
  lng double precision not null,
  trades text[] not null,
  source_url text not null
);
create table public.parts_locator_recent (
  device_id uuid not null,
  part_slug text not null references public.parts_locator_catalog(slug),
  viewed_at timestamptz not null default now(),
  primary key(device_id, part_slug)
);
alter table public.parts_locator_catalog enable row level security;
alter table public.parts_locator_suppliers enable row level security;
alter table public.parts_locator_recent enable row level security;
revoke all on public.parts_locator_catalog, public.parts_locator_suppliers, public.parts_locator_recent from public, anon, authenticated;
grant select on public.parts_locator_catalog, public.parts_locator_suppliers to anon, authenticated;
grant select, insert, update(viewed_at) on public.parts_locator_recent to anon, authenticated;
create policy parts_locator_catalog_read on public.parts_locator_catalog for select to anon, authenticated using (true);
create policy parts_locator_suppliers_read on public.parts_locator_suppliers for select to anon, authenticated using (true);
create policy parts_locator_recent_read on public.parts_locator_recent for select to anon, authenticated using (device_id::text = (select current_setting('request.headers',true)::jsonb ->> 'x-parts-device'));
create policy parts_locator_recent_insert on public.parts_locator_recent for insert to anon, authenticated with check (device_id::text = (select current_setting('request.headers',true)::jsonb ->> 'x-parts-device'));
create policy parts_locator_recent_update on public.parts_locator_recent for update to anon, authenticated using (device_id::text = (select current_setting('request.headers',true)::jsonb ->> 'x-parts-device')) with check (device_id::text = (select current_setting('request.headers',true)::jsonb ->> 'x-parts-device'));
