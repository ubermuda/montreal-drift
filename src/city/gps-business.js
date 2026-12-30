// Runs in the GPS worker. Keep the address graph independent of the optional
// business snapshots and build each small search index on first use.
import { bankBrand, bankIntent } from './gps-banks.js';

const labels = {
  bank:'Bank branch', caisse:'Caisse', atm:'ATM',
  supermarket:'Supermarket', depanneur:'Dépanneur', grocer:'Épicerie', fruiterie:'Fruiterie',
  fuel:'Gas station', cafe:'Café', fast_food:'Fast food', station:'Métro station',
};
const baseKinds = { supermarket:'supermarket', convenience:'depanneur', grocery:'grocer', greengrocer:'fruiterie' };

function clean(value) {
  return (value || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('œ','oe')
    .replace(/[^a-z0-9]+/g,' ').trim()
    .replace(/\ba (?:and |et )?w\b/g,'aw').replace(/\bi g a\b/g,'iga')
    .replace(/\bsecond cup\b/g,'secondcup').replace(/\bpetro canada\b/g,'petrocanada')
    .replace(/\b(st|ste|sainte)\b/g,'saint');
}

const phrases = [
  ['fuel','fuel', /\b(?:stations? (?:(?:de|d) )?(?:service|essence|gaz)|postes? (?:d )?essence|essence|gas(?:oline)?(?: stations?)?|petrol(?: stations?)?|fuel|gaz)\b/],
  ['station','station', /\b(?:stations? (?:de )?metro|metro stations?|subway(?: stations?)?)\b/],
  ['grocery','depanneur', /\b(?:dep(?:s|ann?eurs?)?|convenience stores?|corner stores?)\b/],
  ['grocery','supermarket', /\b(?:super ?marches?|supermarkets?)\b/],
  ['grocery','fruiterie', /\b(?:fruiteries?|greengrocers?)\b/],
  ['grocery','groceries', /\b(?:epiceries?|grocer(?:ies|y|s)?(?: stores?)?)\b/],
];
const banners = [
  ['cafe', /\b(?:aw|secondcup)\b/],
  ['fuel', /\b(?:esso|shell|petrocanada|ultramar|harnois|petroles irving)\b/],
  ['grocery', /\b(?:metro|iga|provigo|maxi|super c)\b/],
];
function intent(text) {
  const bank = bankIntent(text);
  if (bank) return bank;
  for (const [source,kind,re] of phrases) {
    if (re.test(text)) return { source, kind, filter:text.replace(re,'').trim() };
  }
  for (const [source,re] of banners) {
    if (re.test(text)) return { source, filter:source === 'cafe' ? text.replace(/^(cafe|restaurant) /,'') : text };
  }
  if (/\b(?:provi|supermar|depan|epicer)\w*\b/.test(text)) return { source:'grocery', filter:text };
}

function index(rows, source) {
  const unique = new Map();
  for (const {id,name,brand,kind,address,area,x,z} of rows) {
    if (!name || !Number.isFinite(x) || !Number.isFinite(z) || unique.has(id)) continue;
    const title = clean(name);
    const banner = clean(brand);
    const type = ['bank','cafe','grocery'].includes(source) ? kind : source;
    const label = labels[type] || 'Grocery';
    const note = [label,banner && !title.includes(banner) && brand,address || area].filter(Boolean).join(' · ');
    unique.set(id, { id, name, kind:type, x, z, note, title, banner,
      brand:source === 'bank' ? bankBrand(banner) || bankBrand(title) : undefined,
      terms:[title,banner,clean(address),clean(area)].join(' ').split(' ') });
  }
  return [...unique.values()];
}

function nearest(rows, filter, kind, x, z, {named,brand} = {}) {
  const words = filter.split(' ').filter(w=>w && !/^(de|du|des|la|le|les|l|d|rue|avenue|boulevard|near|me|nearby)$/.test(w));
  const banner = words.find(w=>['metro','iga','provigo','aw','secondcup'].includes(w));
  const matches = [];
  for (const row of rows) {
    if (brand && row.brand !== brand) continue;
    if (kind === 'branches') {
      if (row.kind !== 'bank' && row.kind !== 'caisse') continue;
    } else if (kind === 'groceries' ? row.kind === 'depanneur' : kind && row.kind !== kind) continue;
    if (banner && !(row.banner || row.title).split(' ').includes(banner)) continue;
    if (named && row.title !== filter && !row.title.startsWith(filter+' ')) continue;
    if (!words.every(word=>row.terms.some(t=>t.startsWith(word)))) continue;
    const away = Math.hypot(row.x-x,row.z-z);
    matches.push({ id:row.id, label:row.name, note:row.note, x:row.x, z:row.z, street:-1, away });
  }
  return matches.sort((a,b)=>a.away-b.away || a.id.localeCompare(b.id)).slice(0,6);
}

// The GPS snapshot predates the supplemental inventories. Use it on failure,
// never concatenate another copy of the same banner on successful searches.
function fallback(places, source) {
  const rows = [];
  for (const [name,type,x,z] of places) {
    let kind = baseKinds[type];
    if (source === 'station') {
      if (type !== 'metro' && !(type === 'landmark' && name.startsWith('Station '))) continue;
      kind = 'station';
    } else if (source === 'bank') {
      if (type !== 'bank' && type !== 'atm') continue;
      if (/hsbc|western union/i.test(name)) continue;
      kind = type === 'bank' && /caisse|desjardins|^uni$/i.test(name) ? 'caisse' : type;
    } else if (source === 'fuel') {
      if (type !== 'fuel') continue;
    } else if (source === 'cafe') {
      if (!['fast_food','cafe','restaurant'].includes(type)) continue;
      kind = type === 'cafe' ? 'cafe' : 'fast_food';
    } else if (!kind) continue;
    const label = kind === 'station' ? name.replace(/^Station /,'').split(' · ')[0] : name;
    rows.push({ id:kind === 'station' ? 'metro:'+clean(label) : 'gps:'+type+':'+x+':'+z, name:label, kind, x, z });
  }
  return index(rows,source);
}

export function businessSearch(search, places, loaders) {
  const cached = new Map();
  function lookup(source) {
    if (!cached.has(source)) {
      const load = loaders[source];
      if (!load) cached.set(source,Promise.resolve(fallback(places,source)));
      else cached.set(source,load().then(rows=>{
        const found = index(rows,source);
        if (!found.length) throw Error('Empty GPS supplement');
        return found;
      }).catch(()=>{
        // An interrupted fetch must not lock the worker into fallback mode.
        cached.delete(source);
        return fallback(places,source);
      }));
    }
    return cached.get(source);
  }
  return async (query,x,z) => {
    const text = clean(query);
    const rule = intent(text);
    if (!rule) {
      const base = search(query,x,z);
      // Preserve address, landmark and street ranking. Try independent
      // shop names when the old GPS has no exact non-shop match.
      if (text.length < 3 || /^\d/.test(text)) return base;
      const shop = r => ['Supermarket','Convenience','Grocery','Greengrocer'].includes(r.note);
      if (base.some(r=>!shop(r) && clean(r.label)===text)) return base;
      if (base.length && !base.some(shop) && !text.includes(' ') && text !== 'marche') return base;
      const shops = nearest(await lookup('grocery'),text,'',x,z,{named:true});
      if (!shops.length) return base;
      const other = base.filter(r=>!shops.some(s=>Math.hypot(s.x-r.x,s.z-r.z)<25 && clean(s.label)===clean(r.label)));
      return (clean(shops[0].label)===text ? [...shops,...other] : [...other,...shops]).slice(0,6);
    }
    const {source,kind,filter} = rule;
    const shops = nearest(await lookup(source),filter,kind,x,z,rule);
    if (source === 'grocery' && !kind && /\bmetro\b/.test(text)) {
      const stationName = text.replace(/\bmetro\b/,'').trim();
      const stations = nearest(await lookup('station'),stationName,'station',x,z);
      if (!stationName) {
        const n = Math.max(3,6-stations.length);
        return [...shops.slice(0,n),...stations].slice(0,6);
      }
      if (stations.length) return [...stations,...shops].slice(0,6);
    }
    return shops.length || kind ? shops : search(query,x,z);
  };
}
