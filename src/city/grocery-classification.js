// Worker and build tool only. The GPS imports grocery-index.js separately.
import { fold } from './registry-filters.js';

const terms = {
  supermarket:'supermarché super marché supermarket grocery groceries épicerie',
  depanneur:'dépanneur dép dépanneurs convenience store corner store groceries',
  fruiterie:'fruiterie fruits légumes greengrocer produce épicerie grocery groceries',
  grocer:'épicerie épicier alimentation grocery groceries grocer',
};
const banners = [
  [/\bmetro\b/, 'Metro'], [/\bi ?g ?a\b/, 'IGA'], [/\bprovigo\b/, 'Provigo'],
  [/\bmaxi\b/, 'Maxi'], [/\bsuper c\b/, 'Super C'], [/\badonis\b/, 'Adonis'],
  [/\bintermarche\b/, 'Intermarché'], [/\bmarche richelieu\b/, 'Marché Richelieu'],
  [/\bmarche tradition\b/, 'Marché Tradition'], [/\b(?:pa|p a) (?:nature )?(?:super ?)?marche|\bsupermarche p ?a\b/, 'PA'],
];
const corners = [
  [/\bcouche ?tard\b/, 'Couche-Tard'], [/\bboni ?soir\b/, 'Boni-Soir'],
  [/\bprovi ?soir\b/, 'Provi-Soir'], [/\b7 jours\b/, '7 Jours'],
];
const review = new Set(['Metro','IGA','Provigo']);
const eligible = new Set(['supermarket','grocery','greengrocer','convenience','Supermarché','Biens courants',
  'Épicerie','Épicerie avec préparation','Boucherie-épicerie']);

// The 2025 premises survey still calls the Maxi on Mont-Royal Ouest Provigo.
const superseded = new Set(['mtl:8ea105d1-dd4b-4bb3-a1bf-77bff1000df3',
  // Both municipal sources identify Marché Dunn. The OSM Metro banner conflicts.
  'node:477053618']);
const matches = (list,name) => list.find(([pattern]) => pattern.test(name))?.[1];

export function classifyGrocery({ tenant, storeType, brand, provenance }) {
  if (!eligible.has(storeType) || superseded.has(provenance.sourceId)) return;
  const name = fold(tenant+' '+brand);
  if (/\b(tabagie|tagagie|kiosque|pharmacie|sushi|mito|pharmaprix|jean coutu|restaurant)\b/.test(name)) return;
  const market = ['supermarket','Supermarché'].includes(storeType);
  const banner = matches(banners,name);
  const corner = matches(corners,name);
  if (/^marche express\b/.test(name) || corner || storeType === 'convenience' || /\bdepanneur\b/.test(name)) return ['depanneur',corner || brand];
  if (storeType === 'greengrocer' || /\bfruiterie\b/.test(name)) return ['fruiterie',brand];
  if (market || /^super ?marche\b/.test(name) || (banner && storeType === 'Biens courants'))
    return ['supermarket',banner || brand];
  if (storeType === 'grocery' ||
      /^(?:marche|epicerie|alimentation|mini marche)\b/.test(name)) return ['grocer',brand];
}

// Each override refers to the existing inventory key. Branch pages distinguish
// shopping-centre addresses from shop units and correct conflicting street numbers.
const metro = number => 'https://www.metro.ca/trouver-une-epicerie/'+number;
const iga = slug => 'https://www.iga.ca/stores/'+slug;
const reviewed = {
  'mtl:CC46-01':['740 boulevard de la Côte-Vertu · 134',metro(168)],
  'node:102575922':['325 boulevard Saint-Jean',metro(185)],
  'node:647091295':['1280 avenue Beaumont',metro(44)],
  'node:658445765':['50 boulevard Saint-Charles · 17',metro(183)],
  'node:892656416':['4290 rue Jean-Talon Est',metro(178)],
  'node:926984552':['3575 avenue du Parc · 5100',metro(80)],
  'node:1656963715':['7172 rue Bombardier',metro(172)],
  'node:3493656462':['4840 rue Sherbrooke Ouest',metro(66)],
  'node:7356725988':['2425 rue Remembrance',metro(384)],
  'node:11120977305':['8355 rue Notre-Dame Est',metro(64)],
  'way:924971105':["349 avenue de l'Église",metro(51)],
  'food:135437':['3553 rue de Contrecoeur',iga('2679-iga-extra-sobeys-capital-inc-contrecoeur')],
  'node:424780619':['175 boulevard René-Lévesque Ouest','https://complexedesjardins.com/fr/nos-boutiques/iga/'],
  'node:715928906':['12 place de la Triade',iga('8395-iga-extra-pointe-claire')],
  'node:716066236':['11800 boulevard de Salaberry',iga('0517-supermarche-d-d-o')],
  'node:3146864629':['7151 chemin de la Côte-Saint-Luc',iga('0108-iga-lipari-cote-st-luc')],
  'node:6329826445':['6190 boulevard Henri-Bourassa Est',iga('0573-marche-cdl-tellier-inc-')],
  'node:10050155089':['5400 rue Sherbrooke Est',iga('8186-marche-leblanc-forte-et-fils')],
  'node:11401993255':['13155 rue Sherbrooke Est',iga('8168-iga-extra-famille-lacostepointe-aux-trembles')],
  'node:12106613359':['7150 boulevard Langelier',iga('0259-iga-extra-langelier')],
  'node:1433206466':['2820 rue de Salaberry',iga('0527-marche-richard-tellier-salaberry-inc-')],
  'node:9109039568':['2305 chemin Rockland',iga('8468-iga-extra-famille-fournier')],
  'node:14456777227':['12285 boulevard Rodolphe-Forget',iga('8533-iga-bourgault-et-sanzone-inc-')],
};

// Secondary IDs reviewed against the same branch, including operator names.
const branches = {
  'food:116687':'mtl:023fb499-7aba-4b17-8c93-7b1b742c79f0',
  'food:124236':'node:3493656462', 'food:135625':'way:224941530',
  'food:126673':'node:3013603657', 'food:13839':'way:708130919',
  'food:134901':'node:13520952246', 'food:126018':'node:1433206466',
  'food:132322':'node:2332268381',
};
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const identity = row => fold(row.tenant).replace(/ (inc|ltee|enr)$/,'')
  .replace(/^(depan+eur|fruiterie|epicerie|marche) /,'').replaceAll(' ','');
const street = row => fold(row.address).replace(/\b(de|la|le|du|des|d|l)\b/g,'')
  .replace(/\best$/, 'e').replace(/\bouest$/, 'o').replaceAll(' ','');
const number = row => row.address.match(/^\d+/)?.[0];

export function annotateGroceries(rows) {
  const bySource = new Map(), groups = new Map(), addresses = new Map();
  const candidates = [];
  for (const row of rows) {
    const classification = classifyGrocery(row);
    if (!classification) continue;
    const [kind,brand] = classification;
    const key = row.provenance.sourceId;
    const override = reviewed[key];
    if (override) {
      row.provenance.originalAddress = row.address;
      [row.address,row.provenance.addressSource] = override;
      row.sources.push(override[1]);
    }
    row.groceryKind = kind;
    row.groceryBrand = brand;
    candidates.push(row);
    bySource.set(key,row);
  }
  // OSM points precede premises and permits. Preserve all IDs for direct
  // Compendium lookup and keep a single destination in the GPS.
  const rank = r => r.id.startsWith('store:osm:') ? 0 : r.id.startsWith('store:mtl:') ? 1 : 2;
  candidates.sort((a,b) => rank(a)-rank(b) || a.id.localeCompare(b.id,'en'));
  for (const row of candidates) {
    const { groceryKind:kind, groceryBrand:brand, provenance } = row;
    const group = brand || identity(row);
    if (!groups.has(group)) groups.set(group,[]);
    const prior = groups.get(group);
    const address = kind+' '+street(row);
    const atAddress = addresses.get(address) ?? [];
    const atSite = atAddress.find(other => rank(row) !== rank(other) && distance(row,other) < 35 &&
      !(brand && other.groceryBrand && brand !== other.groceryBrand));
    const same = bySource.get(branches[provenance.sourceId]) || prior.find(other => {
      const d = distance(row,other);
      if (rank(row) === rank(other)) return false;
      if (kind !== 'supermarket' && row.address.includes('·') && other.address.includes('·') &&
          row.address.split('·')[1] !== other.address.split('·')[1]) return false;
      if (review.has(brand)) return d < 400;
      if (kind === 'supermarket' && brand && other.groceryKind === kind) return d < 200;
      if (number(row) && number(other) && number(row) !== number(other)) return false;
      return d < 18 || (d < 65 && number(row) && number(row) === number(other));
    }) || atSite;
    if (same) {
      row.groceryDuplicateOf = same.id;
      delete row.groceryKind;
      delete row.groceryBrand;
      for (const source of row.sources) if (!same.sources.includes(source)) same.sources.push(source);
      if (row.address && (!same.address || ['food:132322','food:123507','food:108173'].includes(provenance.sourceId))) {
        same.provenance.originalAddress ??= same.address;
        same.address = row.address;
        same.provenance.addressSource = provenance.addressSource;
      }
      continue;
    }
    if (number(row) && !row.address.includes('·')) {
      atAddress.push(row);
      addresses.set(address,atAddress);
    }
    prior.push(row);
    row.groceryTerms = [terms[kind],brand,brand === 'IGA' ? 'i g a iga extra' :
      brand === 'Metro' ? 'metro plus' : brand.replaceAll('-','')].join(' ');
    row.components.push({ id:'grocery', name:'Grocery classification · '+kind, fidelity:'Unknown', confidence:'Estimated',
      evidence:[row.storeType, row.tenant, 'docs/groceries.md'], contributors:[] });
  }
  return rows;
}
