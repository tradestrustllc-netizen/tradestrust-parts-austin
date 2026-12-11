import { readFileSync } from 'node:fs';

const read = file => JSON.parse(readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8'));
const catalog = read('catalog.json');
const pickup = read('pickup.json');
const targets = [
  ['catalog', catalog.parts, ['slug'], ['trade', 'title', 'model', 'keywords', 'offers', 'fit_note', 'manufacturer', 'part_number']],
  ['suppliers', catalog.suppliers, ['slug'], ['retailer', 'branch', 'address', 'phone', 'lat', 'lng', 'trades', 'source_url', 'store_id']],
  ['pickup', pickup, ['supplier_slug', 'part_slug'], ['store_id', 'manufacturer', 'part_number', 'fulfillment', 'quantity', 'minimum_quantity', 'pickup_price', 'source_url', 'checked_at']]
];

for (const [name, rows, keys, fields] of targets) {
  const table = 'public.parts_locator_' + name;
  const payload = JSON.stringify(rows).replaceAll("'", "''");
  const cols = [...keys, ...fields].join(', ');
  const guard = name === 'pickup' ? ' where excluded.checked_at > parts_locator_pickup.checked_at' : '';
  const updates = fields.map(f => f + ' = excluded.' + f).join(', ');
  console.log('insert into ' + table + ' (' + cols + ') select ' + cols + ' from jsonb_populate_recordset(null::' + table + ", '" + payload + "'::jsonb) on conflict (" + keys.join(', ') + ') do update set ' + updates + guard + ';');
}
