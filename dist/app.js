import {endpoint, publicKey} from './config.js';
import {branchStock, checkedLabel, priceInfo, sortBranches, sourceUrl} from './stock.mjs';
import {photoFor} from './part-photos.mjs';
const $=id=>document.getElementById(id);
const html=text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=url=>{try{const u=new URL(url);return u.protocol==='https:'?html(u.href):'#'}catch{return '#'}};
const marks={search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',camera:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',pin:'<path d="M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',chevron:'<path d="m7 10 5 5 5-5"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',crosshair:'<circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',fitting:'<path d="M4 5h7v6h8v8H8a4 4 0 0 1-4-4zM3 5h9m5 5h3v10h-3"/>',valve:'<path d="M3 13h4l4 4h3l4-4h3M3 18h4l4-4h3l4 4h3M12 14V8M7 6h10M8 4v4m8-4v4"/>',cartridge:'<path d="M9 3h6v4H9zm-1 4h8v12H8zm1 12v3m6-3v3M8 11h8m-8 4h8"/>',phone:'<path d="m6 3 4 5-2 2a14 14 0 0 0 6 6l2-2 5 4c-1 4-4 4-7 3A24 24 0 0 1 3 10C2 7 2 4 6 3z"/>',route:'<path d="m3 10 18-7-7 18-3-8z"/>',link:'<path d="M13 4h7v7m0-7-10 10M10 5H4v15h15v-6"/>',back:'<path d="m10 5-7 7 7 7M3 12h18"/>'};
function icon(k){return '<i aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(marks[k]||marks.valve)+'</svg></i>'}
document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon));
const retailers=['Lowe’s','Home Depot','Ferguson','Ace Hardware'];
const dollars=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n);
const norm=s=>String(s).toLowerCase().replace(/½/g,'1/2').replace(/[^a-z0-9]+/g,' ').trim();
const score=(p,q)=>{const query=norm(q);if(!query)return 0;const phrases=[p.model,p.title,...p.keywords].map(norm);const compact=query.replaceAll(' ','');if(compact.length>=3&&phrases.some(x=>x.replaceAll(' ','')===compact))return 100;const terms=query.split(' ').filter(x=>!['a','an','the','for','my','need','to','with','is','i','new','replacement','and','of','part'].includes(x));const words=new Set(phrases.join(' ').split(' '));const hits=terms.filter(w=>words.has(w)||w.length>3&&phrases.some(x=>x.includes(w)));return terms.length&&hits.length/terms.length>=.5?hits.length*7+(phrases.some(x=>x.includes(query))?7:0):0};
function category(p){if(/cartridge|canister seal|flapper/i.test(p.title))return 'Cartridges & seals';if(/valve|stop|vent kit/i.test(p.title))return 'Valves & vents';if(/coupling|tee|strainer/i.test(p.title))return 'Fittings & drains';return 'Water heaters'}
const catIcon=p=>category(p)==='Cartridges & seals'?'cartridge':category(p)==='Fittings & drains'?'fitting':'valve';
function readLocal(k,f){try{return JSON.parse(localStorage.getItem('tt-parts-'+k))??f}catch{return f}}
function saveLocal(k,v){try{localStorage.setItem('tt-parts-'+k,JSON.stringify(v))}catch{}}
let device=readLocal('device',null);if(!device){device=crypto.randomUUID();saveLocal('device',device)}
const baseHeaders={apikey:publicKey,'x-parts-device':device};
async function db(table,qs='',options={}){const r=await fetch(endpoint+'/rest/v1/parts_locator_'+table+qs,{...options,headers:{...baseHeaders,...options.headers},signal:AbortSignal.timeout(6500)});if(!r.ok)throw new Error(String(r.status));return r.status===204||options.method?null:r.json()}
let parts=[],shops=[],filter='All parts',currentPart=null,freeText='',sort='distance',origin=readLocal('origin',{lat:30.2672,lng:-97.7431,label:'Austin, TX',default:true}),rate=Number(readLocal('rate',0.70));
let stockRecords=[], onlyTwo=false;
let directoryMode='austin';let localRows=[],geoSeq=0;let lastSearchToken=0;
$('locationName').textContent=origin.label;
function productImage(p, photo, large=false) {
  const frame = '<span class="part-image" aria-hidden="true">'+icon(catIcon(p));
  if (!photo) return frame+'</span>';
  return frame+'<img src="'+html(photo.url)+'" alt="" loading="'+(large?'eager':'lazy')+'" decoding="async" referrerpolicy="no-referrer"></span>';
}
document.addEventListener('error', event => {
  const img=event.target;
  if (img instanceof HTMLImageElement && img.closest('.part-image')) img.hidden=true;
}, true);
function row(p) {
  return '<button class="part-row" data-slug="'+html(p.slug)+'">'+productImage(p,photoFor(p))+
    '<span class="part-body"><strong>'+html(p.title)+'</strong><small>'+html(p.model)+'</small></span>'+
    '<span class="row-arrow" aria-hidden="true">›</span></button>';
}
function browse(){currentPart=null;freeText='';$('results').hidden=true;$('browse').hidden=false;const categories=['All parts',...new Set(parts.map(category))];$('filterList').innerHTML=categories.map(x=>'<button class="filter" data-filter="'+html(x)+'" aria-pressed="'+(x===filter)+'">'+html(x)+'</button>').join('');const matched=parts.filter(p=>filter==='All parts'||category(p)===filter);$('count').textContent=matched.length+' parts';$('catalogList').innerHTML=matched.map(row).join('')||'<div class="empty">Catalog is loading.</div>'}
function showResults(markup,scroll=true){$('browse').hidden=true;$('results').hidden=false;$('results').innerHTML='<button class="back" data-back>'+icon('back')+'All plumbing parts</button>'+markup;if(scroll){$('results').scrollIntoView({block:'start'});$('results').focus({preventScroll:true})}}
function privateRecord(p){let ids=readLocal('recent',[]).filter(x=>x!==p.slug);saveLocal('recent',[p.slug,...ids].slice(0,12));const params='?device_id=eq.'+device+'&part_slug=eq.'+encodeURIComponent(p.slug);
const body=JSON.stringify({device_id:device,part_slug:p.slug});const headers={'Content-Type':'application/json',Prefer:'return=minimal'};
db('recent','',{method:'POST',headers,body}).catch(e=>{if(e.message==='409')return db('recent',params,{method:'PATCH',headers,body:JSON.stringify({viewed_at:new Date().toISOString()})})}).catch(()=>{});}
async function history(){const d=$('historyDialog');d.showModal();const paint=ids=>{$('historyList').innerHTML=ids.map(id=>parts.find(p=>p.slug===id)).filter(Boolean).map(row).join('')||'<div class="empty">Open a part to save it here.</div>'};const local=readLocal('recent',[]);paint(local);try{const r=await db('recent','?select=part_slug&order=viewed_at.desc&limit=12');paint([...new Set([...local,...r.map(x=>x.part_slug)])].slice(0,12))}catch{}}
const miles=(a,b)=>{const rad=n=>n*Math.PI/180;const x=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lng-a.lng)/2)**2;return 3958.8*2*Math.asin(Math.sqrt(Math.min(1,x)))};
const searchLink=(name,q)=>({'Home Depot':'https://www.homedepot.com/s/','Lowe’s':'https://www.lowes.com/search?searchTerm=','Ferguson':'https://www.ferguson.com/search?searchKey=','Ace Hardware':'https://www.acehardware.com/search?query='}[name])+encodeURIComponent(q);
const maps=(q)=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
const external=(url,label,ic='link')=>'<a class="chip-link" target="_blank" rel="noopener noreferrer" href="'+safeUrl(url)+'">'+icon(ic)+html(label)+'</a>';
function storePhone(value) {
  const raw = String(value || '').replace(/[^0-9]/g,'');
  const digits = raw.length===11 && raw[0]==='1' ? raw.slice(1) : raw;
  if (digits.length!==10) return null;
  return {href:'tel:+1'+digits, label:'('+digits.slice(0,3)+') '+digits.slice(3,6)+'-'+digits.slice(6)};
}
function offerFor(p,retailer) {
  const offer = p?.offers?.find(o=>o.retailer===retailer);
  return offer && sourceUrl(retailer,offer.url) ? offer : null;
}
function onlineLine(info,name) {
  if (!info || info.value==null || !info.stamp) return '';
  const label = info.related ? 'Comparable item online' : name+' online';
  return '<div class="published-price"><b>'+html(dollars(info.value))+'</b> '+html(label)+
    '<small>'+(info.current?'Checked ':'Last published ')+html(checkedLabel(info.stamp))+
    (info.branch?' · '+html(info.branch)+' selected':'')+'</small></div>';
}
function buildSupplierRow(p,store) {
  const offer=offerFor(p,store.retailer);
  return {store,dist:miles(origin,store),offer,price:priceInfo(offer,p),stock:branchStock(p,store,stockRecords)};
}
function storeCard(row,p,query) {
  const {store:s,stock,price,offer,dist}=row;
  const phone=storePhone(s.phone);
  const directions='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(s.address || s.lat+','+s.lng);
  const homeOffer=s.retailer==='Ferguson'?offerFor(p,'Ferguson Home'):null;
  const homePrice=priceInfo(homeOffer,p);
  const productUrl=stock.source || offer?.url;
  const pricePanel=(stock.pickupPrice!=null?'<div class="pickup-price"><b>'+dollars(stock.pickupPrice)+'</b> Online pickup price at this branch</div>':'')+
    onlineLine(price,s.retailer)+onlineLine(homePrice,'Ferguson Home');
  const when=stock.checked ? (stock.kind==='available'||stock.kind==='empty'?'Inventory verified ':'Last checked ')+checkedLabel(stock.checked) : 'No verified pickup time';
  const productLabel=offer?.match==='related'&&!stock.source?'Comparable product':'Product page';
  return '<article class="supplier stock-card"><div class="branch-info"><strong>'+html(s.retailer)+'</strong>'+
    '<p class="branch-name">'+html(s.branch||'Nearby store')+(s.store_id?' · #'+html(s.store_id):'')+'</p>'+
    '<p class="muted">'+html(s.address||'Address unavailable')+'</p>'+
    '<p class="distance-line">'+html(dist.toFixed(1))+' mi · straight-line</p>'+
    '<p class="phone-line">'+(phone?'<a href="'+phone.href+'">'+icon('phone')+html(phone.label)+'</a>':'Phone unavailable')+'</p></div>'+
    '<div class="stock-and-price"><span class="stock-tag '+stock.kind+'">'+html(stock.label)+'</span>'+
    '<small class="checked">'+html(when)+'</small>'+
    (pricePanel||'<div class="muted no-price">Price unverified</div>')+'</div>'+
    '<div class="shop-actions">'+external(directions,'Directions','route')+
    (productUrl?external(productUrl,productLabel):external(searchLink(s.retailer,query),'Search retailer'))+
    (sourceUrl(s.retailer,s.source_url)?external(s.source_url,'Store details','pin'):'')+
    (homePrice?external(homePrice.url,'Ferguson Home price'):'')+'</div>'+
    (offer?.match==='related'?'<p class="muted">Comparable listing: '+html(offer.detail)+'. Confirm the model.</p>':'')+
    (sort==='trip' && (stock.pickupPrice!=null || (price?.current&&!price.related&&price.value!=null))?
      '<p class="muted">Estimated part + round trip '+dollars((stock.pickupPrice??price.value)+2*dist*rate)+'</p>':'')+'</article>';
}
function supplierCards(p,query) {
  const candidates=directoryMode==='austin'?shops:localRows;
  const rows=sortBranches(candidates.map(s=>buildSupplierRow(p,s)),sort,rate);
  const confirmed=rows.filter(r=>r.stock.rank===0).length;
  const visible=onlyTwo&&p?rows.filter(r=>r.stock.rank===0):rows;
  const base=origin.default?'Distances from central Austin.':'Distances from '+origin.label+'.';
  const heading='<div class="result-head"><h3>Supplier comparison</h3></div>';
  const filters='<div class="stock-controls">'+(p?'<label><input id="onlyTwo" type="checkbox" '+(onlyTwo?'checked':'')+'> 2+ confirmed ('+confirmed+')</label>':'')+
    '<label>Other stores <select id="sort"><option value="distance">Nearest first</option><option value="price">Lowest price</option><option value="trip">Part + trip estimate</option></select></label></div>';
  const notice='<p class="section-note">'+html(base)+' Stores with 2+ confirmed units come first, nearest first. Pickup checks expire after 2 hours.</p>';
  if (!candidates.length) {
    const links=retailers.map(name=>{
      const offer=offerFor(p,name);
      const home=name==='Ferguson'?priceInfo(offerFor(p,'Ferguson Home'),p):null;
      return '<article class="supplier"><div><strong>'+html(name)+'</strong><p class="muted">Choose a physical store to check pickup.</p></div><div>'+
        onlineLine(priceInfo(offer,p),name)+onlineLine(home,'Ferguson Home')+'</div><div class="shop-actions">'+
        external(maps(name+' near '+origin.lat+','+origin.lng),'Find store','pin')+
        external(offer?.url||searchLink(name,query),offer?'Product page':'Search retailer')+(home?external(home.url,'Ferguson Home price'):'')+'</div></article>';
    }).join('');
    return heading+'<p class="empty">'+(directoryMode==='loading'?'Looking for nearby branches…':'No branch details available for this location.')+'</p>'+links;
  }
  const cards=visible.map(r=>storeCard(r,p,query)).join('') || '<p class="empty">No nearby store currently has two verified units for this part. Clear the filter to see other stores.</p>';
  const trip='<details class="extras" '+(sort==='trip'?'open':'')+'><summary>Trip cost estimate</summary><div class="result-tools"><label>Vehicle cost per mile $ <input id="rate" type="number" min="0" max="20" step=".01" value="'+rate+'"></label><span>Estimate uses twice the straight-line distance.</span></div></details>';
  return heading+filters+notice+cards+trip;
}
function detail(p,record=true,scroll=true) {
  currentPart=p;
  freeText='';
  if(record) privateRecord(p);
  const photo=photoFor(p);
  const image=photo?'<button class="detail-photo" id="enlargePart" aria-label="Enlarge photo of '+html(p.model)+'">'+
    productImage(p,photo,true)+'<span class="enlarge-icon" aria-hidden="true">'+icon('search')+'</span></button>':'';
  const info='<div><h2>'+html(p.title)+'</h2><span class="model">'+html(p.model)+'</span><p>'+html(p.fit_note)+'</p></div>';
  showResults('<div class="result-box match-box">'+image+info+'</div>'+supplierCards(p,p.model),scroll);
  if ($('sort')) $('sort').value=sort;
  if (photo) $('enlargePart').onclick=()=>openPartImage(p,photo);
  $('lookupStatus').textContent=p.title+', supplier comparison ready.';
}
function openPartImage(p,photo) {
  const dialog=$('partImageDialog');
  const image=$('fullPartImage');
  $('partImageTitle').textContent=p.title;
  $('partImageModel').textContent=p.model;
  $('partImageError').hidden=true;
  image.hidden=false;
  image.alt=p.model+' '+p.title;
  image.onerror=()=>{image.hidden=true;$('partImageError').hidden=false};
  image.src=photo.url;
  $('partImageSource').href=photo.source;
  dialog.showModal();
}
function search(q,scroll=true){q=q.trim();if(!q){browse();$('query').focus();return}const list=parts.map(p=>({p,n:score(p,q)})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n);if(list.length===1||list[0]?.n===100&&list[1]?.n!==100){detail(list[0].p,true,scroll);return}freeText=q;currentPart=null;
const candidates=list.length?'<div class="section-head"><h2>Matching parts</h2><span class="count">'+list.length+' matches</span></div><div class="catalog-list search-list">'+list.map(v=>row(v.p)).join('')+'</div>':'';
showResults(candidates+'<div class="result-box"><span class="kicker dark">SUPPLIER SEARCH</span><h2>'+html(q)+'</h2><p>'+(list.length?'Choose a matching part above, or check suppliers for your search.':'No catalog match yet. Search the retailers directly or call a nearby counter.')+'</p></div>'+supplierCards(null,q),scroll);if($('sort'))$('sort').value=sort;}
function repaint(){if(currentPart)detail(currentPart,false,false);else if(freeText)search(freeText,false)}
function chooseLocation(o){origin=o;saveLocal('origin',o);$('locationName').textContent=o.label;$('locationDialog').close();refreshDirectory();repaint()}
async function refreshDirectory(){
  const seq=++geoSeq;
  const nearby=shops.filter(s=>miles(origin,s)<=32);
  localRows=[];
  if(miles(origin,{lat:30.2672,lng:-97.7431})<=32) { directoryMode='austin';return; }
  localRows=nearby;
  directoryMode='loading';
  try{
    const {lat,lng}=origin;
    const q='[out:json][timeout:12];nwr(around:45000,'+lat+','+lng+')[~"^(brand|name)$"~"Home Depot|Lowe.s|Lowes|Ferguson|Ace Hardware",i];out center tags 65;';
    const resp=await fetch('https://overpass-api.de/api/interpreter?data='+encodeURIComponent(q),{signal:AbortSignal.timeout(15000)});
    if(!resp.ok)throw Error('Directory unavailable');
    const data=await resp.json();
    if(seq!==geoSeq)return;
    const rows=[...nearby];
    for(const el of data.elements) {
      const t=el.tags||{}, name=(t.brand||'')+' '+(t.name||''), pos=el.center||el;
      const retailer=/home depot/i.test(name)?'Home Depot':/lowe.s|lowes/i.test(name)?'Lowe’s':/ferguson/i.test(name)?'Ferguson':/ace hardware/i.test(name)?'Ace Hardware':null;
      if(!retailer||!Number.isFinite(pos.lat)||!Number.isFinite(pos.lon))continue;
      const location={lat:pos.lat,lng:pos.lon};
      if(rows.some(s=>s.retailer===retailer&&miles(s,location)<0.12))continue;
      const address=[t['addr:housenumber'],t['addr:street'],t['addr:city'],t['addr:state'],t['addr:postcode']].filter(Boolean).join(' ');
      rows.push({retailer,branch:t.name,phone:t.phone||t['contact:phone'],address,...location});
    }
    localRows=rows.sort((a,b)=>miles(origin,a)-miles(origin,b));
    directoryMode='local';
  }catch{if(seq!==geoSeq)return; directoryMode=nearby.length?'local':'links';}
  repaint();
}
$('searchForm').onsubmit=e=>{e.preventDefault();search($('query').value)};
document.addEventListener('click',e=>{const a=e.target.closest('[data-slug],[data-filter],[data-back]');if(!a)return;if(a.hasAttribute('data-back')){browse();return}if(a.dataset.filter){filter=a.dataset.filter;browse();return}const p=parts.find(x=>x.slug===a.dataset.slug);if(!p)return;for(const d of document.querySelectorAll('dialog[open]'))d.close();$('query').value=p.model;detail(p)});
document.addEventListener('change',e=>{if(e.target.id==='onlyTwo'){onlyTwo=e.target.checked;repaint()}if(e.target.id==='sort'){sort=e.target.value;repaint()}if(e.target.id==='rate'){const v=Number(e.target.value);if(Number.isFinite(v)&&v>=0&&v<=20){rate=v;saveLocal('rate',v);repaint()}}});
$('historyButton').onclick=history;$('locationButton').onclick=()=>{$('geoStatus').textContent='';$('locationDialog').showModal()};
$('gps').onclick=()=>{if(!navigator.geolocation){$('geoStatus').textContent='Enter a ZIP code to use this location.';return}$('geoStatus').textContent='Locating your device…';navigator.geolocation.getCurrentPosition(pos=>chooseLocation({lat:pos.coords.latitude,lng:pos.coords.longitude,label:'My location'}),()=>{$('geoStatus').textContent='Location unavailable. Enter your ZIP code instead.'},{timeout:9000,maximumAge:180000})};
$('zipForm').onsubmit=async e=>{e.preventDefault();const z=$('zip').value.trim();$('geoStatus').textContent='Looking up ZIP code…';try{const r=await fetch('https://api.zippopotam.us/us/'+z,{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error();const a=(await r.json()).places[0];chooseLocation({lat:+a.latitude,lng:+a.longitude,label:a['place name']+', '+a['state abbreviation']+' '+z})}catch{const zipFallback={'78701':[30.271,-97.743],'78727':[30.426,-97.72],'78723':[30.313,-97.687],'78757':[30.351,-97.733],'78758':[30.383,-97.705]};if(zipFallback[z])chooseLocation({lat:zipFallback[z][0],lng:zipFallback[z][1],label:'Austin, TX '+z});else $('geoStatus').textContent='Could not locate that ZIP. Try again or use your device location.'}};
$('photoButton').onclick=()=>{$('photoDialog').showModal()};
$('file').onchange=async()=>{const f=$('file').files[0];if(!f)return;const token=++lastSearchToken;$('photoMatches').innerHTML='';$('photoTextForm').hidden=false;$('photoText').value='';$('photoStatus').textContent='Reading the photo…';try{const m=await import('./photo.js');await m.identify(f,{parts,score,showText:s=>{if(token===lastSearchToken)$('photoText').value=s},status:s=>{if(token===lastSearchToken)$('photoStatus').textContent=s},matches:ps=>{if(token===lastSearchToken)$('photoMatches').innerHTML=ps.map(row).join('')},preview:$('photoPreview')})}catch{$('photoStatus').textContent='Photo tools could not load. Enter the model number or a short description below.'}};
$('photoTextForm').onsubmit=e=>{e.preventDefault();const q=$('photoText').value.trim();if(!q)return;$('query').value=q;$('photoDialog').close();search(q)};
document.querySelector('.brand').onclick=e=>{e.preventDefault();$('query').value='';filter='All parts';browse();window.scrollTo(0,0)};
let updating=null;
async function reloadEvidence() {
  if (updating) return updating;
  updating=(async()=>{
    const [items,branches,checks]=await Promise.all([
      db('catalog','?select=*&trade=eq.Plumbing&order=title'),
      db('suppliers','?select=*&order=retailer'),
      db('pickup','?select=*&order=checked_at.desc&limit=1000')
    ]);
    // Keep the catalog in place when the saved directory finishes loading.
    const positions=new Map(parts.map((part,index)=>[part.slug,index]));
    parts=items.sort((a,b)=>(positions.get(a.slug)??Infinity)-(positions.get(b.slug)??Infinity) || a.title.localeCompare(b.title));
    shops=branches.filter(x=>retailers.includes(x.retailer)); stockRecords=checks;
    if(currentPart)currentPart=parts.find(p=>p.slug===currentPart.slug)??currentPart;
    if(!currentPart&&!freeText)browse();else repaint();
  })().catch(()=>{}).finally(()=>{updating=null});
  return updating;
}
async function init(){
  const [snapshot,checks]=await Promise.all([
    fetch('./catalog.json').then(r=>r.ok?r.json():null).catch(()=>null),
    fetch('./pickup.json').then(r=>r.ok?r.json():[]).catch(()=>[])
  ]);
  if(snapshot?.parts?.length){
    parts=snapshot.parts;shops=snapshot.suppliers;stockRecords=checks;browse();refreshDirectory();
    $('findPart').disabled=false;
  }
  await reloadEvidence();
  if(!parts.length)throw Error('Catalog unavailable');
  $('findPart').disabled=false;
  setInterval(()=>{if(document.visibilityState==='visible'){repaint();reloadEvidence()}},60000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){repaint();reloadEvidence()}});
}
init().catch(()=>{$('catalogList').innerHTML='<div class="empty">Could not load the catalog. Refresh to try again.</div>'});
