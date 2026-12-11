import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {branchStock, priceInfo, sortBranches, stockLifetime, sourceUrl} from '../dist/stock.mjs';

const now=Date.parse('2026-12-11T01:10:00Z');
const item={slug:'test',manufacturer:'Example',part_number:'A-1'};
const shop={slug:'store',store_id:'0123',retailer:'Home Depot'};
const sample={supplier_slug:'store',store_id:'0123',part_slug:'test',manufacturer:'Example',part_number:'A-1',
  fulfillment:'on_hand',quantity:3,pickup_price:10,source_url:'https://www.homedepot.com/p/example/1',checked_at:'2026-12-11T01:00:00Z'};
const stock=changes=>branchStock(item,shop,[{...sample,...changes}],now);

test('on-hand is bound to the physical branch, exact model, maker, retailer and time',()=>{
  assert.equal(stock({}).rank,0);
  for (const invalid of [{supplier_slug:'other'}, {part_slug:'other'}, {store_id:'123'}, {part_number:'A1'}, {manufacturer:'Other'},
    {checked_at:'tomorrow'}, {checked_at:'2026-12-12T00:00Z'}, {source_url:'https://www.example.com/'},{source_url:'https://www.homedepot.com/l/store'},
    {source_url:'https://www.homedepot.com.invalid/'},{source_url:'https://www.fergusonhome.com/product/1'}]) {
    assert.equal(stock(invalid).kind,'unknown');
  }
  assert.equal(branchStock(item,shop,[sample],Date.parse(sample.checked_at)+stockLifetime).kind,'expired');
  assert.equal(branchStock(item,shop,[sample],Date.parse(sample.checked_at)+stockLifetime).pickupPrice,null);
});
test('explicit store counts, minimums, zero, unknown and shipping have separate meanings',()=>{
  assert.equal(stock({quantity:1}).rank,1);
  assert.equal(stock({quantity:null}).label,'In stock · quantity undisclosed');
  assert.equal(stock({quantity:null,minimum_quantity:5}).label,'5+ units in stock');
  assert.equal(stock({quantity:null,minimum_quantity:5}).rank,0);
  assert.equal(stock({fulfillment:'sold_out',quantity:0}).label,'0 units at this store');
  for(const invalid of [{quantity:0},{quantity:-1},{quantity:1.5},{quantity:'4'},{fulfillment:'shipping'},{fulfillment:'ship_to_store',quantity:65}]) {
    assert.notEqual(stock(invalid).kind,'available');
  }
  assert.equal(stock({fulfillment:'ship_to_store',quantity:null}).kind,'shipping');
  assert.equal(stock({fulfillment:'pickup_unavailable',quantity:null}).label,'Pickup unavailable · count undisclosed');
  assert.equal(stock({fulfillment:'ship_to_store',quantity:null}).pickupPrice,null);
});
test('a newer sold-out or shipping-only check replaces an earlier positive observation',()=>{
  const changed={...sample,checked_at:'2026-12-11T01:08:00Z',fulfillment:'sold_out',quantity:0};
  assert.equal(branchStock(item,shop,[sample,changed],now).kind,'empty');
});
test('2+ stores come first, nearest first even when a different remaining-store order is selected',()=>{
  const row=(id,dist,rank,pickupPrice)=>({id,dist,stock:{rank,pickupPrice}});
  const rows=[row('one',1,1,1),row('far2',8,0,2),row('near2',3,0,20),row('unknown',0.2,2,null),row('undisclosed',5,1,null)];
  for(const order of ['distance','price','trip']) assert.deepEqual(sortBranches(rows,order,.7).map(r=>r.id),['near2','far2','one','undisclosed','unknown']);
});
test('Ferguson Home price requires exact manufacturer/MPN and typed first-party URL',()=>{
  const offer={...item,retailer:'Ferguson Home',url:'https://www.fergusonhome.com/example/s1234',price:65.75,checked_at:sample.checked_at};
  assert.equal(priceInfo(offer,item,now).value,65.75);
  for(const invalid of [{manufacturer:'Other'}, {part_number:'A1'}, {part_number:'A-1B'}, {url:'https://www.ferguson.com/example'}]){
    assert.equal(priceInfo({...offer,...invalid},item,now),null);
  }
  assert.equal(priceInfo(offer,item,now+2*86400000).current,false);
});
test('published branch evidence reconciles to a real catalog item, official branch and source',()=>{
  const catalog=JSON.parse(readFileSync(new URL('../dist/catalog.json',import.meta.url)));
  const checks=JSON.parse(readFileSync(new URL('../dist/pickup.json',import.meta.url)));
  const seen=new Set();
  for (const r of checks){
    const p=catalog.parts.find(x=>x.slug===r.part_slug),s=catalog.suppliers.find(x=>x.slug===r.supplier_slug);
    assert.ok(p&&s);assert.equal(s.store_id,r.store_id);assert.ok(s.address&&s.phone&&s.lat&&s.lng);
    assert.ok(sourceUrl(s.retailer,r.source_url)); const key=r.part_slug+'/'+s.slug;assert.ok(!seen.has(key));seen.add(key);
    assert.notEqual(branchStock(p,s,[r],Date.parse(r.checked_at)).kind,'unknown');
  }
});
