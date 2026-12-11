// Only a store-specific pickup observation can affect a branch's availability.
export const stockLifetime = 2 * 60 * 60 * 1000;
const day = 24 * 60 * 60 * 1000;
const retailDomains = {
  'Home Depot': 'homedepot.com',
  'Lowe’s': 'lowes.com',
  'Ferguson': 'ferguson.com',
  'Ace Hardware': 'acehardware.com',
  'Ferguson Home': 'fergusonhome.com'
};
const canonical = s => typeof s === 'string' ? s.trim().toUpperCase() : '';
export function exactPart(record, part) {
  return !!part && !!canonical(part.manufacturer) && !!canonical(part.part_number)
    && canonical(record?.manufacturer) === canonical(part.manufacturer)
    && canonical(record?.part_number) === canonical(part.part_number);
}
export function sourceUrl(retailer, url) {
  try {
    const parsed = new URL(url);
    const base = retailDomains[retailer];
    return base && parsed.protocol === 'https:' && !parsed.username && !parsed.password
      && (parsed.hostname === base || parsed.hostname === 'www.' + base) ? parsed.href : null;
  } catch { return null; }
}
function productSource(retailer,url) {
  const safe=sourceUrl(retailer,url);
  if (!safe) return null;
  const path=new URL(safe).pathname;
  const patterns={
    'Home Depot':/^\/p\/(?:[^/]+\/)?\d+\/?$/i,
    'Lowe’s':/^\/pd\/[^/]+\/\d+\/?$/i,
    'Ferguson':/^\/product\/.+?\/\d+\.html$/i,
    'Ace Hardware':/^\/(?:p\/|departments\/.+?\/)\d+\/?$/i,
    'Ferguson Home':/^\/[^/]+\/s\d+\/?$/i
  };
  return patterns[retailer]?.test(path) ? safe : null;
}
function isAgeWithin(checkedAt, now, maxAge) {
  const checked = Date.parse(checkedAt);
  return Number.isFinite(checked) && checked <= now && now - checked < maxAge;
}
export function branchStock(part, store, observations, now = Date.now()) {
  const unknown = {rank:2, label:'Store stock unverified', checked:null, pickupPrice:null, source:null, kind:'unknown'};
  if (!part || !store.slug || !store.store_id) return unknown;
  const matching = observations.filter(r => r.part_slug === part.slug && r.supplier_slug === store.slug
    && r.store_id === store.store_id && exactPart(r,part) && productSource(store.retailer,r.source_url)
    && Number.isFinite(Date.parse(r.checked_at)) && Date.parse(r.checked_at) <= now);
  const r = matching.sort((a,b)=>Date.parse(b.checked_at)-Date.parse(a.checked_at))[0];
  if (!r) return unknown;
  const base = {...unknown, checked:r.checked_at, source:r.source_url};
  if (!isAgeWithin(r.checked_at,now,stockLifetime)) return {...base, label:'Stock check expired', kind:'expired'};
  const exact = Number.isInteger(r.quantity) && r.quantity >= 0;
  const bounded = Number.isInteger(r.minimum_quantity) && r.minimum_quantity > 0;
  if (r.fulfillment === 'on_hand' && ((r.quantity == null) || (exact && r.quantity > 0)) && !(exact && bounded)) {
    const qty = exact ? r.quantity : bounded ? r.minimum_quantity : null;
    const label = exact ? qty + (qty === 1 ? ' unit' : ' units') + ' in stock'
      : bounded ? qty + '+ units in stock' : 'In stock · quantity undisclosed';
    return {...base, label, kind:'available', rank:qty >= 2 ? 0 : 1,
      pickupPrice:Number.isFinite(r.pickup_price) && r.pickup_price >= 0 ? r.pickup_price : null};
  }
  if (r.fulfillment === 'sold_out' && exact && r.quantity === 0) return {...base, rank:4, label:'0 units at this store', kind:'empty'};
  if (r.fulfillment === 'pickup_unavailable' && r.quantity == null) return {...base,rank:4,label:'Pickup unavailable · count undisclosed',kind:'empty'};
  if (r.fulfillment === 'ship_to_store' && r.quantity == null) return {...base, rank:3, label:'Ships to store · shelf stock unverified', kind:'shipping'};
  return {...base,label:'Local quantity unconfirmed'};
}
export function priceInfo(offer,part,now = Date.now()) {
  if (!offer || !productSource(offer.retailer,offer.url)) return null;
  if (offer.retailer === 'Ferguson Home' && !exactPart(offer,part)) return null;
  const value = Number.isFinite(offer.price) && offer.price >= 0 ? offer.price : null;
  const stamp = offer.checked_at || offer.checked_on;
  let current = false;
  if (offer.checked_at) current = isAgeWithin(offer.checked_at,now,day);
  else if (offer.checked_on && /^\d{4}-\d{2}-\d{2}$/.test(offer.checked_on)) {
    // A date-only public reference is dated, never a live store price.
    const centralDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Chicago'}).format(now);
    current = centralDate === offer.checked_on;
  }
  return {value, current, stamp, url:offer.url, related:offer.match==='related', branch:offer.price_source_store||null};
}
export function sortBranches(rows, mode='distance', rate=0) {
  function cost(row) {
    const amount = row.stock.pickupPrice ?? (row.price?.current && !row.price.related ? row.price.value : null);
    return amount == null ? Infinity : amount + (mode==='trip' ? 2*row.dist*rate : 0);
  }
  return [...rows].sort((a,b)=>{
    if (a.stock.rank !== b.stock.rank) return a.stock.rank-b.stock.rank;
    if (a.stock.rank < 2 || mode==='distance') return a.dist-b.dist;
    return cost(a)-cost(b) || a.dist-b.dist;
  });
}
export function checkedLabel(stamp) {
  if (!stamp || !Number.isFinite(Date.parse(stamp))) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(stamp)) return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(stamp));
  return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short',timeZone:'America/Chicago'}).format(new Date(stamp));
}
