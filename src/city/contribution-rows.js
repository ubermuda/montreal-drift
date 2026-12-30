// Registry only. This module also runs in Node without Vite, WebGL or the network.
import { vehicleRows } from './vehicle-rows.js';
import { mergeCulture } from './culture-rows.js';
import { mergeOutdoorRows } from './outdoor-rows.js';
import { mergeHospitals } from './hospital-rows.js';
import { cycleRows } from './cycle-rows.js';
import { surfaceRows, surfaceNote } from './road-surface-rows.js';
import { outside, worldOutlines } from './plain.js';

import { footprint, leadDetails, linkSources, mapDetails, modelDetails, applyContributions, mergeInventory, mergePilot } from './compendium.js';
import panet from './panet-sites.json' with { type:'json' };
import viau from './viau-sites.json' with { type:'json' };
import contributions from '../../docs/landmarks/components.json' with { type: 'json' };

function nearest(labels, x, z) {
  if (x == null || z == null) return '';
  let name = '', best = Infinity;
  for (let i=0; i<labels.length; i++) {
    const label = labels[i];
    const d = (label[1]-x)**2 + (label[2]-z)**2;
    if (d < best) { best = d; name = label[0]; }
  }
  return name;
}

const lines = text => text.trimEnd().split(/\r?\n/).slice(1).map(line=>line.split('\t'));
const fold = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,'');
const addressKey = s => fold(s.replace(/^(\d+)-\d+ /,'$1 '));

export function decodeIndex(text) {
  const [first,...tiles] = text.split('\n');
  const header = JSON.parse(first);
  if (header.version !== 1 || tiles.length > header.counts.tiles) throw Error('Unexpected footprint index');
  return { header, tiles };
}

function lead(fields, category) {
  const [status,name,,address,area,query,owner,slug,source] = fields;
  const gps = source.split(';').find(id=>/^G-?\d+,-?\d+$/.test(id));
  const coord = /^x (-?\d+), z (-?\d+)$/.exec(address);
  const [x,z] = gps ? gps.slice(1).split(',').map(Number) : coord ? [+coord[1],+coord[2]] : [null,null];
  return { id:'lead:'+source.split(';')[0], name, category, status, area, address, query, slug, owner, x,z, ...leadDetails(source) };
}

// Replacement footprints in the frozen map were matched by actual triangles.
// New models can opt in by exact ID. For new address-based contributions,
// match their world bounding boxes to the decimetre before the next rebuild.
function replacements(entries, coverage) {
  const covered = new Map(), centres = new Map();
  for (const { info, slug, landmark, steps } of entries) {
    if (landmark || steps || (info.mode && info.mode !== 'replace')) continue;
    for (const id of coverage[slug] || []) covered.set(id, slug);
    if (info.footprint) covered.set(info.footprint,slug);
    if (coverage[slug]) continue;
    for (const ring of worldOutlines(info.blocks ? {...info,outlines:info.blocks} : info)) {
      const [x,z] = [0,1].map(i=>{
        const values = ring.map(p=>p[i]);
        return Math.round((Math.min(...values)+Math.max(...values))*5);
      });
      centres.set(x*1000000+z,slug);
    }
  }
  return { covered, centres };
}

export function assembleRegistry({ entries, map, stores, bridges, buildings, outdoors, claims, index,
  hospitals = [], visibleEntrances = [],
  surfaces, cycles = [], cyclePresence, pilot = [], outdoorRows = [], inventory = [], frontageIds = [], records = contributions, unavailable = [] }) {
  const { header, tiles } = index;
  const { covered, centres } = replacements(entries,header.coverage);
  const models = new Map();
  const rows = [], leads = new Map(), byAddress = new Map(), byFootprint = new Map();
  const areaFor = (x,z) => nearest(map.labels,x,z);
  for (const entry of entries) {
    const {info,slug,kind} = entry;
    const {name,x,z} = info;
    const status = info.mode==='isolated' ? 'Preview only' : 'In game';
    models.set(slug,{id:'model:'+slug,name,category:kind,status,area:areaFor(x,z),
      address:info.address || '',query:'',slug,owner:info.author || '',x,z,...modelDetails(entry)});
  }
  const landmarks = entries.filter(e=>e.landmark?.ring.length)
    .map(e=>({model:models.get(e.slug),ring:worldOutlines(e.info)[0]}));
  for (const [source,category] of [[buildings,'Building leads'],[outdoors,'Outdoor sites']]) {
    for (const fields of lines(source)) {
      const row = lead(fields,category);
      if (source === outdoors && fields[2] === 'Parc') row.category = 'Parks';
      const model = models.get(row.slug);
      if (model) {
        linkSources(model, row);
        (model.aliases ??= []).push(row.id);
        if (!model.address) model.address = row.address;
        if (row.area) model.area = row.area;
        continue;
      }
      if (row.slug) throw Error('Missing registry model '+row.slug);
      if (fields[8]==='T2') continue; // custom Jacques-Cartier span below
      leads.set(row.id,row);
      if (source===outdoors) continue;
      const fp = fields[8].split(';').map(key=>header.links[key]).find(Boolean);
      if (!fp && row.x != null) {
        const host = landmarks.find(l=>outside(l.ring,row.x,row.z)<0);
        if (host) {
          leads.delete(row.id);
          linkSources(host.model, row);
          if (!host.model.name.includes(row.name)) host.model.name += ' · '+row.name;
          continue;
        }
      }
      if (fp) {
        if (!byFootprint.has(fp)) byFootprint.set(fp,[]);
        byFootprint.get(fp).push(row);
      } else if (/^\d+/.test(row.address)) {
        const key = addressKey(row.address);
        // Homonyms and shared venues need human review.
        byAddress.set(key,byAddress.has(key) ? null : row);
      }
    }
  }

  const blocks = new Map([...viau,...panet].map(site=>[site.id,site]));
  const panetIds = new Set(panet.map(site=>site.id));
  const ordinary = [], named = [], addressHits = new Map();
  let available = 0, coveredCount = 0;
  for (const tile of tiles) {
    const [key,values] = JSON.parse(tile);
    for (let i=0; i<values.length; i+=5) {
      const id = 'fp:'+key+':'+values[i];
      const x = values[i+1]/10, z = values[i+2]/10;
      const slug = covered.get(id) || centres.get(values[i+1]*1000000+values[i+2]);
      const linked = byFootprint.get(id);
      if (slug) {
        coveredCount++;
        // A tenant in a finished block is not a second replacement task.
        for (const item of linked || []) {
          leads.delete(item.id);
          const model = models.get(slug);
          linkSources(model, item);
          if (!model.name.includes(item.name)) model.name += ' · '+item.name;
        }
        continue;
      }
      available++;
      const street = header.labels[values[i+3]];
      const address = street ? values[i+4]+' '+street : '';
      const area = areaFor(x,z);
      const row = {id,name:address || 'Building · '+id,category:'Footprints',status:'Ready',area,
        address:address || 'x '+x+', z '+z,query:id,slug:'',owner:'',x,z,...footprint};
      const site = blocks.get(id);
      if (site) {
        const isPanet = panetIds.has(id);
        const guide = isPanet ? 'docs/panet/README.md' : 'docs/viau/README.md';
        const block = isPanet ? 'Rue Panet · René-Lévesque Est à Sainte-Catherine Est' : 'MTL-80 · Îlot Viau';
        row.status = 'In game';
        row.query = '';
        row.sources = [...row.sources,guide];
        row.sources.push(guide.replace('README.md','survey.md#')+id.split(':')[2]);
        if (site.style === 'tower') row.name = 'Clocher de Saint-Pierre-Apôtre · rue de la Visitation';
        if (site.style === 'bo') row.name = 'Bō · '+row.name;
        row.components = [footprint.components[0], {
          id:'facade',name:block+' · façade et toiture',fidelity:'Procedural',confidence:'Estimated',
          evidence:[row.sources.at(-1),site.style+' · '+site.floors+' estimated levels. Materials and openings are illustrative.'],contributors:[],
        },{
          id:'threshold',name:'Seuil et accès',fidelity:'Procedural',confidence:'Estimated',
          evidence:[row.sources.at(-1),site.flight && site.flight !== 'none' ? site.steps+' estimated lower steps and 20 estimated upper risers.' : site.flights ? 'Estimated risers by flight · '+site.flights.join(' / ') : site.style==='church' ? 'Entrance via the tower on rue de la Visitation.' : site.steps+' estimated steps from local terrain.'],contributors:[],
        }];
      }
      if (linked) {
        for (const item of linked) { leads.delete(item.id); linkSources(row, item); }
        const main = linked.find(l=>l.status==='Claimed') || linked.find(l=>l.status==='Ready') || linked[0];
        row.name = linked.map(l=>l.name).join(' · ');
        row.address = address || main.address;
        row.area = main.area || area;
        row.owner = main.owner;
        row.query = main.query || id;
        if (!site || main.status==='Claimed') row.status = main.status;
        named.push(row);
      } else ordinary.push(row);
      if (address) {
        const candidate = byAddress.get(addressKey(address));
        if (candidate) addressHits.set(candidate,addressHits.has(candidate) ? null : row);
      }
    }
  }
  if (available+coveredCount!==header.counts.sites) throw Error('Incomplete footprint index');
  for (const [item,row] of addressHits) {
    if (!row) continue;
    // Preserve the lead's historical name. An address alone does not verify it.
    leads.delete(item.id);
    linkSources(row, item);
    if (row.name === row.address) row.name = item.name;
    else row.name += ' · '+item.name;
    if (item.status==='Claimed') { row.status = 'Claimed'; row.owner = item.owner; }
    else if (row.query===row.id) row.status = 'Research';
  }
  const { added, aliases } = mergeOutdoorRows(leads.values(), models, outdoorRows, areaFor);
  rows.push(...mergeHospitals(hospitals,leads,models,aliases,visibleEntrances));
  rows.push(...named,...leads.values(),...models.values());
  const culturalSites = mergeCulture(rows, aliases, areaFor);
  for (const row of ordinary) rows.push(row);
  for (const row of added) rows.push(row);
  rows.push(...culturalSites);

  function add(id,name,category,status,x,z,address='') {
    rows.push({id,name,category,status,area:areaFor(x,z),address,query:'',slug:'',owner:'',x,z,...mapDetails(id)});
    return rows.at(-1);
  }
  const shops = stores.map(store => add('store:'+store.id,store.name,'Storefronts','In game',store.x,store.z,store.address));
  mergeInventory(rows, shops, inventory, areaFor, frontageIds);
  for (const row of inventory) if (row.aliases) {
    for (const id of row.aliases) aliases.set(id,row.id);
  }
  const segments = cycleRows(cycles,areaFor,cyclePresence);
  for (const row of segments) rows.push(row);
  if (surfaces) for (const row of surfaceRows(surfaces,areaFor)) rows.push(row);
  for (const [name,x,z] of header.roads) {
    if (name==='Pont Jacques-Cartier') continue;
    add('street:'+name,name,'Streets','Site',x,z);
  }
  add('bridge:jacques-cartier','Pont Jacques-Cartier','Crossings','In game',2160,-2318);
  for (const {paths} of bridges.groups) {
    const id = Math.min(...paths.flatMap(p=>p.ways));
    const path = paths.reduce((a,b)=>a.nodes.length>b.nodes.length ? a : b);
    const [x,z] = path.nodes[Math.floor(path.nodes.length/2)];
    const name = [...new Set(paths.map(p=>p.name).filter(Boolean))].join(' / ');
    add('crossing:'+id,name || 'Crossing · '+id,'Crossings','Site',x,z);
  }

  rows.push(...vehicleRows());
  const pilotNotes = mergePilot(rows, pilot);

  // A failed supplement must not strand unrelated claims or assessments.
  // Only skip IDs in the failed namespace. The offline checks remain strict.
  const missing = id => unavailable.some(prefix => id.startsWith(prefix));
  applyContributions(rows, records.filter(record=>!missing(record.id)).map(record =>
    aliases.has(record.id) ? { ...record, id:aliases.get(record.id) } : record));
  const pending = new Map();
  for (const [sourceId,owner] of lines(claims)) {
    const id = aliases.get(sourceId) || sourceId;
    if (missing(id)) continue;
    if (!owner?.trim() || pending.has(id)) throw Error('Invalid claim '+id);
    pending.set(id,owner);
  }
  if (pending.size) for (const row of rows) {
    if (!pending.has(row.id)) continue;
    if (row.owner || row.status==='In game' || row.status==='Preview only') throw Error('Already assigned '+row.id);
    row.status = 'Claimed';
    row.owner = pending.get(row.id);
    pending.delete(row.id);
  }
  if (pending.size) throw Error('Unknown claim '+pending.keys().next().value);
  const notes = [
    ...pilotNotes,
    available.toLocaleString('en-CA')+' exterior footprints on '+header.counts.tiles.toLocaleString('en-CA')+' tiles. Excludes courtyards, duplicates, built-ins, missing blocks and '+coveredCount+' covered or partly covered outlines. A building may span several footprints.',
    'Presence describes what appears on the driving map. A procedural building can be ready for a model. Evidence and estimates apply to individual components. Claims do not establish authorship.',
    'Footprint queries select map geometry. Verify doors, site boundaries and terrain. Addresses are sample points. Map areas use the nearest label, not legal boundaries.',
    'Parks include municipal records and historical leads. Map points are estimates. Coverage in neighbouring municipalities is partial. Individual sports fields and amenities can share a park.',
    'Historical leads can share a building. GPS matches and unique address hints are combined where possible. Unmatched leads need research.',
    'Gallery entries count individual transit entrances and separate off-map previews. Storefronts count shops, not walls or all possible tenants.',
    'Streets group identical GPS names. Crossings group connected bridge paths. Site means the visual work needs review, even where a road or deck is drivable.',
    '© OpenStreetMap contributors (ODbL), Ville de Montréal (CC BY 4.0), Natural Resources Canada. See the data guide for sources and scope.'
  ];
  if (hospitals.length) notes.push(hospitals.length+' hospital records include a campus, facilities, long-term care and a pavilion. Selected Montréal installations from MSSS M02 (CC BY 4.0) and MUHC. Locations are estimates. Entrance addresses do not imply visible doors or current services.');
  if (surfaces) notes.push(surfaceNote(surfaces));
  if (cycles.length) {
    const rev = segments.filter(row => row.provenance.rev).length;
    notes.push(segments.length.toLocaleString('en-CA')+' municipal cycling segments include '+rev.toLocaleString('en-CA')+
      ' REV segments. One route can include many segments. In game means at least one strip was generated. Gaps and seasonal visibility vary.');
  }
  return {rows,notes};
}
