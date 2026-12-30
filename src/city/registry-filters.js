import { bankIntent, bankBrand } from './gps-banks.js';

export const statuses = {
  'Ready': ['#ffba73', 'A starter query is available. Confirm the footprint, address and access routes before claiming.'],
  'Research': ['#bda2ff', 'Unverified lead. Check current maps and photos for renamed, shared or demolished sites before claiming.'],
  'Site': ['#73c8ef', 'Discuss the scope before starting. Parts of the site may already be in the game.'],
  'Claimed': ['#ffc5d9', 'Someone has claimed this work. Check the issue before starting another model.'],
  'In game': ['#71dfb5', 'Available in the driving map.'],
  'Preview only': ['#bcb9d1', 'Available in the gallery outside the playable map.'],
};

export const fold = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('œ','oe')
  .replace(/[^a-z0-9]+/g,' ').trim();

export const dimensions = {
  presence: ['Presence', 'In game', 'Preview only', 'Absent', 'Unknown'],
  fidelity: ['Fidelity', 'Procedural', 'Verified', 'Hand-modelled', 'Unknown'],
  confidence: ['Component accuracy', 'Confirmed', 'Estimated', 'Unknown'],
};

const credits = people => (people || []).map(c => c.name + ' ' + c.role).join(' ');

// Player labels describe the whole object. A verified measurement or an
// individual component says nothing about how the rest was constructed.
export function gameState(row) {
  if (row.presence === 'Preview only' || row.status === 'Preview only') return 'Preview only';
  if (row.presence === 'Absent') return 'Not in game';
  if (row.presence !== 'In game') return 'Unconfirmed';
  if (row.customModel || row.fidelity === 'Hand-modelled') return 'Modelled';
  if (row.fidelity === 'Procedural') return 'Procedural';
  return 'In game';
}

export function prepare(rows) {
  const states = {};
  const byId = new Map(), areas = new Set(), categories = new Map(), previews = new Set();
  const buckets = new Map(Object.keys(statuses).map(status => [status,[]]));
  const pilot = { object:0, segment:0 };
  const models = { game:0, preview:0 }, businesses = new Set();
  for (const row of rows) {
    if (byId.has(row.id)) continue;
    byId.set(row.id,row);
    if (row.aliases) for (const alias of row.aliases) byId.set(alias,row);
    if (row.pilotId) byId.set(row.pilotId,row);
    if (row.slug) {
      if (previews.has(row.slug)) continue;
      previews.add(row.slug);
      if (row.status === 'In game') models.game++;
      if (row.status === 'Preview only') models.preview++;
    }
    const label = gameState(row);
    states[label] = (states[label] || 0) + 1;
    if (row.pilot) pilot[row.kind]++;
    if (row.area) areas.add(row.area);
    if (row.businessType) businesses.add(row.businessType);
    const category = categories.get(row.category) ?? { total:0, game:0, ready:0, present:0, procedural:0 };
    category.total++;
    if (row.status === 'Ready') category.ready++;
    if (row.status === 'In game') category.game++;
    if (row.presence === 'In game') {
      category.present++;
      if (row.fidelity === 'Procedural') category.procedural++;
    }
    categories.set(row.category,category);
    buckets.get(row.status).push(row);
  }
  // Preserve the source ordering within each status. Keep a single search
  // string per record, never a second copy of the full inventory on the page.
  const counts = Object.fromEntries([...buckets].map(([status,list]) => [status,list.length]));
  const entries = [...buckets.values()].flat();
  // Hundreds of thousands of footprints share a single component array.
  // Keep the searchable component text once per distinct array.
  const parts = new WeakMap();
  const index = entries.map(row => {
    const { components } = row;
    if (components?.length && !parts.has(components)) {
      parts.set(components, fold(components.map(c => [c.name,c.id,credits(c.contributors)].join(' ')).join(' ')));
    }
    const label = row.id.startsWith('fp:') && row.name.endsWith(row.id) ? 'Building' : row.name;
    const query = row.query === row.id ? '' : row.query;
    const corridor = row.pilot && ['Saint-Denis pilot',row.pilot,row.kind,row.id,row.provenance?.placement,row.provenance?.reason].join(' ');
    return fold([corridor,label,row.address,row.area,row.owner,query,row.category,credits(row.contributors),
      row.vehicleTerms,row.cultureTerms,row.churchTerms,row.groceryTerms,row.tenant,row.brand,row.storeType,row.bankKind ? null : row.businessType,row.provenance?.short_name,row.cycleTerms,row.outdoorTerms,row.businessTerms].join(' '));
  });
  const summary = { states, pilot, counts, categories, models, businesses:[...businesses].sort(), areas:[...areas].sort(new Intl.Collator('fr').compare) };
  return { entries, index, parts, byId, summary };
}

// A banner alone in Storefronts is a branch lookup. Global search still
// includes transit, street names and unrelated tenants after the branches.
const groceryQueries = new Map([
  ['metro','Metro'], ['metro plus','Metro'], ['iga','IGA'], ['i g a','IGA'], ['iga extra','IGA'],
  ['provigo','Provigo'], ['maxi','Maxi'], ['super c','Super C'], ['couche tard','Couche-Tard'],
  ['couchetard','Couche-Tard'], ['depanneur','depanneur'], ['depanneurs','depanneur'],
  ['dep','depanneur'], ['convenience store','depanneur'], ['corner store','depanneur'],
  ['fruiterie','fruiterie'], ['greengrocer','fruiterie'], ['supermarche','supermarket'],
  ['supermarket','supermarket'], ['epicerie','groceries'], ['grocery','groceries'], ['groceries','groceries'],
]);

export function results({entries,index,parts,byId}, {q='',area,category,render,status,presence,fidelity,confidence,business,pilot}) {
  // Treat a pasted registry ID as an identifier, preserving signs and punctuation.
  // Opaque footprint hashes must never match unrelated place names.
  const id = /^[a-z]+:/i.test(q.trim()) ? q.trim() : '';
  // Numeric municipal IDs can be prefixes of other valid IDs.
  const segment = id.startsWith('cycle:') && byId.get(id.split(':',2).join(':'));
  const exact = segment && (id === segment.id || segment.provenance.partIds.includes(id));
  const direct = byId.get(id);
  const unique = direct?.vehicleTerms || direct?.cultureTerms || direct?.pilot || direct?.outdoorTerms || direct?.aliases || id.startsWith('sports:') || id.startsWith('surface:');
  const target = exact ? segment : unique ? direct : null;
  // Avoid matching every entry with both an A and a W somewhere in its address.
  const chain = /\ba\s*(?:&|and|et|\+|\s)?\s*w\b/i;
  const coffee = /\b(?:second|2nd)\s*cup\b/i;
  const match = !id && (chain.test(q) ? chain : coffee.test(q) ? coffee : null);
  const brand = match === chain ? 'A&W' : match === coffee ? 'Second Cup' : '';
  const fuel = /\b(?:gas(?:oline)? stations?|fuel(?: stations?)?|stations? (?:service|d essence|essence)|postes? d essence|essence|gas)\b/;
  const query = fold(match ? q.replace(match,'') : q);
  const stations = !id && !brand && fuel.test(query);
  const bankDirectory = !id && query === 'banks and atms';
  const bank = !id && !bankDirectory && !stations && !brand && query && bankIntent(query);
  const bankWords = bank && bank.filter.split(' ').filter(Boolean);
  function matchesBank(row, text) {
    if (fold(row.name) === query || fold(row.tenant) === query) return true;
    if (bank.brand && bankBrand(fold(row.brand || row.tenant)) !== bank.brand) return false;
    if (bank.kind === 'branches' ? row.bankKind === 'atm' : bank.kind && row.bankKind !== bank.kind) return false;
    return bankWords.every(word => text.includes(word));
  }
  const words = id || bankDirectory ? [] : (stations ? query.replace(fuel,'') : query).split(' ').filter(Boolean);
  const grocery = !brand && !stations && business !== 'Banks and ATMs' && groceryQueries.get(words.join(' '));
  const paved = words.includes('paved');
  // Short rail names must not match Westmount (STM), Outremont (REM) or ferroviaire (VIA).
  const railCodes = words.filter(word => ['cn','cpkc','via','stm','rem','metro'].includes(word));
  const rev = category === 'Cycling segments' && words.includes('rev');
  if (!bankDirectory && !stations && !brand && !pilot && !id && !words.length && !area && !category && !render && !status && !presence && !fidelity && !confidence && !business) return entries;
  const matches = entries.filter((row,i) =>
    (!render || gameState(row) === render) &&
    (!bankDirectory || row.bankKind) &&
    (!stations || row.kind === 'fuel' || row.storeType === 'fuel') &&
    (!brand || row.brand === brand) &&
    (!pilot || (row.pilot && (pilot === 'all' || row.kind === pilot))) &&
    (!status || row.status === status) && (!category || row.category === category)
    && (!id || (target ? row === target : row.id.startsWith(id) || row.pilotId?.startsWith(id) || row.aliases?.some(alias => alias.startsWith(id))))
    && (!area || row.area === area) && (!presence || row.presence === presence)
    && (!fidelity || row.fidelity === fidelity) && (!business || row.businessType === business)
    && (!confidence || row.components?.some(c => c.confidence === confidence))
    && (!rev || row.provenance.rev)
    && (!paved || row.provenance?.surface !== 'unpaved')
    && (!railCodes.length || row.category !== 'Railway tracks' || railCodes.every(code => (' '+index[i]+' ').includes(' '+code+' ')))
    && (bank && row.bankKind ? matchesBank(row,index[i])
      : words.every(word => index[i].includes(word) || parts.get(row.components)?.includes(word))));
  // Preserve global hits like Cinéma Banque Scotia behind the matched branches.
  if (bank) {
    const first = matches.filter(row => row.bankKind);
    if (first.length && category === 'Storefronts') return first;
    if (first.length) return first.concat(matches.filter(row => !row.bankKind));
  }
  if (words.some(w => /^(library|libraries|bibliotheques?|museums?|musees?|banq|mbam|mmfa|mumaq)$/.test(w))) {
    const sites = matches.filter(row => row.cultureTerms);
    if (words.includes('banq')) sites.sort((a,b) => Number(/\bbanq\b/i.test(b.cultureTerms))-Number(/\bbanq\b/i.test(a.cultureTerms)));
    return sites.concat(matches.filter(row => !row.cultureTerms));
  }
  if (grocery) {
    const branch = row => grocery === 'groceries' ? !!row.groceryKind :
      row.groceryKind === grocery || row.groceryBrand === grocery;
    const stores = matches.filter(branch);
    if (category === 'Storefronts') return stores;
    if (stores.length) return stores.concat(matches.filter(row => !branch(row) && !row.groceryDuplicateOf));
  }
  // A site name outranks a generic match or a street named after the church.
  if (words.some(word=>/^(church|churches|eglise|eglises|chapel|chapelle|oratory|oratoire|basilica|basilique|cathedral|cathedrale)$/.test(word))) {
    const phrase=words.join(' ');
    const churches=matches.filter(r=>r.churchUse);
    const named=row=>row.churchNames.some(name=>fold(name).includes(phrase));
    const names=churches.filter(named);
    if (words.length>1) names.sort((a,b)=>Number(!!b.slug)-Number(!!a.slug));
    return names.concat(churches.filter(r=>!named(r)),matches.filter(r=>!r.churchUse));
  }
  // An avenue can have hundreds of Ready addresses bearing the park name.
  // Keep exact site names ahead of address-only hits without sorting the city.
  if (words.length > 1) {
    const name = words.join(' ');
    const first = matches.findIndex(row => row.category === 'Parks' && fold(row.name) === name);
    if (first > 0) matches.unshift(...matches.splice(first,1));
  }
  return matches;
}

export function starter(query) {
  return "npm run new -- '" + query.replaceAll("'", "'\\''") + "' --dry";
}
