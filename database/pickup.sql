create table public.parts_locator_pickup (
  supplier_slug text not null references public.parts_locator_suppliers(slug),
  part_slug text not null references public.parts_locator_catalog(slug),
  store_id text not null check (length(trim(store_id)) > 0),
  manufacturer text not null,
  part_number text not null,
  fulfillment text not null check (fulfillment in ('on_hand','sold_out','ship_to_store','pickup_unavailable','unverified')),
  quantity integer check (quantity >= 0),
  pickup_price numeric(10,2) check (pickup_price >= 0),
  source_url text not null check (source_url like 'https://%'),
  checked_at timestamptz not null,
  primary key (supplier_slug,part_slug),
  check (
    (fulfillment='on_hand' and (quantity is null or quantity >= 1))
    or (fulfillment='sold_out' and quantity = 0 and quantity is not null)
    or (fulfillment in ('ship_to_store','pickup_unavailable','unverified') and quantity is null)
  )
);
alter table public.parts_locator_pickup enable row level security;
revoke all on public.parts_locator_pickup from public, anon, authenticated;
grant select on public.parts_locator_pickup to anon, authenticated;
create policy parts_locator_pickup_read on public.parts_locator_pickup for select to anon, authenticated using (true);
alter table public.parts_locator_suppliers add column store_id text;
alter table public.parts_locator_suppliers add constraint parts_locator_supplier_store_id unique (retailer, store_id);
alter table public.parts_locator_catalog add column manufacturer text, add column part_number text;
alter table public.parts_locator_pickup add column minimum_quantity integer check (minimum_quantity > 0);
alter table public.parts_locator_pickup add constraint parts_locator_pickup_bounds check (minimum_quantity is null or (fulfillment='on_hand' and quantity is null));
