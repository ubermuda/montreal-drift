// Run after tools/churches.py. Pass a complete local city directory for
// containment checks. Read only the frozen map. No changes to public/city.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { readMap, footprints } from './buildings.mjs';
import { readTile } from '../src/city/format.js';
import { exterior, footprintKey, signature, tileKey } from './registry-footprints.mjs';
import { outside } from '../src/city/plain.js';
import { decodeIndex } from '../src/city/contribution-rows.js';

const source=JSON.parse(readFileSync('data/sites.json'));
const {places}=JSON.parse(readFileSync('public/city/gps.json'));
const map=readMap();
const {tiles}=decodeIndex(gunzipSync(readFileSync('src/city/footprints.bin')).toString());
const keys=new Set();
for (const tile of tiles) {
  const [key,values]=JSON.parse(tile);
  for (let i=0;i<values.length;i+=5) keys.add('fp:'+key+':'+values[i]);
}

// Co-located OSM labels and structures reviewed together. No radius clustering.
const duplicate = new Map([
  ['node/369598162','way/369761718'], ['node/9140636207','way/142866062'],
  ['node/11973169126','way/662246065'], ['node/12562526047','way/376208673'],
  ['way/345811307','way/113703170'], ['way/365889041','way/46867163'],
]);
// Presbyteries, institutions, non-church meeting halls, and ambiguous uses.
const skip=new Set(['node/4462310481','node/4450700853','node/4450707198','node/4450730148',
  'node/4705777661','node/13078244110','way/46788440','way/47220452','relation/2516749',
  'way/145030039','relation/2224690','way/656582880','way/1078369579','way/1091640628',
  'way/243065420','way/46866804']);
const clean = t=>t?.trim();
const label = t=>clean(t.name || t['name:fr'] || t['name:en'] || t.old_name);
const fold = name=>name.toLowerCase().normalize('NFD').replaceAll('œ','oe').replace(/[^a-z0-9]/g,'');
const rows=[];
for (const {id,x,z,tags:t} of source) {
  const name=label(t);
  if (!name || duplicate.has(id) || skip.has(id) || /jehovah|jéhovah/i.test(name+' '+t.denomination)) continue;
  const others=source.filter(o=>duplicate.get(o.id)===id);
  const names=[...new Set([name,t['name:en'],t['name:fr'],t.alt_name,t.old_name,t.official_name,
    ...others.map(o=>label(o.tags))].filter(Boolean).flatMap(s=>s.split(';')).map(clean))];
  const address=[t['addr:housenumber'],t['addr:street']].filter(Boolean).join(' ');
  const mapped = [t,...others.map(o=>o.tags)].some(o=>o.amenity==='place_of_worship') &&
    !Object.keys(t).some(k=>/^(disused|abandoned|demolished)/.test(k));
  const row={id,name,x,z};
  if (names.length>1) row.alt=names.slice(1);
  if (others.length) row.also=others.map(o=>o.id);
  if (address) row.address=address;
  if (mapped) row.mapped=true;
  if (t.denomination) row.denomination=t.denomination.replaceAll('_',' ');
  const forms=names.map(fold);
  const matches=places.filter(([n,,u,v])=>Math.hypot(u-x,v-z)<90 && forms.includes(fold(n)));
  if (matches.length) row.gps=matches.map(([,,u,v])=>[u,v]);
  rows.push(row);
}

// One containing outer ring with a committed footprint ID, never the nearest
// building. Source pins and centroids can still be approximate.
for (const info of map.tiles) {
  const local=rows.filter(r=>Math.max(Math.abs(r.x-info.x),Math.abs(r.z-info.z))<map.tileSize/2+70);
  if (!local.length) continue;
  const tile=readTile(Uint8Array.from(readFileSync(join(process.argv[2],info.file))).buffer);
  for (const ring of footprints({info,tile})) {
    if (!exterior(ring)) continue;
    for (const row of local) {
      if (outside(ring,row.x,row.z)>=0) continue;
      const id='fp:'+tileKey(info)+':'+footprintKey(signature(ring));
      if (keys.has(id)) (row.hosts??=[]).push(id);
    }
  }
}
for (const r of rows) {
  if (r.hosts?.length===1) r.fp=r.hosts[0];
  delete r.hosts;
}
rows.sort((a,b)=>a.id.localeCompare(b.id,'en'));
writeFileSync('src/city/church-index.json','[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n');
console.log(rows.length,'sites,',rows.filter(r=>r.fp).length,'footprints,',rows.filter(r=>r.gps).length,'GPS joins');
for (const group of Object.values(Object.groupBy(rows.filter(r=>r.fp),r=>r.fp))) if(group.length>1) console.log(group.map(r=>r.name));
