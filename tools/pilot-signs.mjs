// Run from the repository root with the local outer tile directory as argument.
import fs from 'node:fs';
import { roads, map } from '../test/help/city.js';
import { readTile, UNIT, PROP } from '../src/city/format.js';
import { offline } from '../src/city/bixi-feed.js';

import { loadCycleNetwork } from '../src/city/cycle-network.js';

const routes = (await loadCycleNetwork()).filter(s=>s.rev || s.kind==='protected' || s.kind==='path');
function onPath(x,z) {
  return routes.some(({points})=>points.some(([a,b],i)=>{
    if (!i) return false;
    const [u,v]=points[i-1], dx=u-a,dz=v-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-a-t*dx,z-b-t*dz)<2;
  }));
}

const { roads: network, junctions } = roads(12000);
const dir = 'data/pilot-signs/';
const records = re => fs.readdirSync(dir).filter(f => re.test(f))
  .flatMap(f => JSON.parse(fs.readFileSync(dir + f)).result.records);

const round = n => +n.toFixed(3);
const norm = s => s.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');
const south = 16720, north = 11924;
const corridor = [], approaches = [];
for (const [id, r] of Object.entries(network)) {
  const a = junctions[r.from], b = junctions[r.to];
  if (!a || !b || !r.name || a[0] < -3900 || a[0] > 800 || Math.abs(a[1]+1933-.65*a[0]) > 650) continue;
  if (r.name === 'Rue Saint-Denis' && r.kind === 'secondary' &&
      Math.min(a[0],b[0]) >= junctions[north][0] && Math.max(a[0],b[0]) <= junctions[south][0]) {
    const line = [...a.slice(0,2), ...r.line, ...b.slice(0,2)];
    for (let i = 2; i < line.length; i += 2) corridor.push(line.slice(i-2,i+2));
  }
  for (const direction of [1,-1]) {
    const j = direction === 1 ? r.to : r.from;
    const [x,z,light] = junctions[j];
    const [u,v,w,h] = direction === 1 ? r.line.slice(-4) : [r.line[2],r.line[3],r.line[0],r.line[1]];
    const len = Math.hypot(w-u,h-v);
    if (!len) continue;
    const lane = Math.max(...r.lanes.filter(([d]) => d === direction).map(([,offset]) => offset));
    approaches.push({id,j,x,z,light,lane,name:r.name,dx:(w-u)/len,dz:(h-v)/len});
  }
}

function inside(x,z) {
  for (const end of [south,north]) {
    const [u,v] = junctions[end];
    const [a,b,c,d] = corridor.find(([a,b,c,d]) => (a === u && b === v) || (c === u && d === v));
    if ((x-u)*(a+c-2*u)+(z-v)*(b+d-2*v) < 0) return false;
  }
  return corridor.some(([a,b,c,d]) => {
    const dx = c-a, dz = d-b;
    const t = Math.max(0, Math.min(1, ((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-a-t*dx,z-b-t*dz) <= 150;
  });
}

const tiles = new Map();
function nearWall({corners,ringSizes},x,z) {
  let start=0;
  for (const n of ringSizes) {
    let inside=false;
    for (let j=n-1,i=0; i<n; j=i++) {
      const a=corners[start+j*2]/UNIT,b=corners[start+j*2+1]/UNIT;
      const dx=corners[start+i*2]/UNIT-a,dz=corners[start+i*2+1]/UNIT-b;
      if ((b>z)!==(b+dz>z) && x<a+dx*(z-b)/dz) inside=!inside;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
      if (Math.hypot(x-a-t*dx,z-b-t*dz)<1.25) return true;
    }
    if (inside) return true;
    start+=2*n;
  }
  return false;
}

function clear(x,z) {
  if (onPath(x,z)) return 'Cycle route clearance';
  if (offline.stations.some(s => s.dock && Math.hypot(x-s.dock[0],z-s.dock[1]) < 10)) return 'Dock clearance';
  let walk = false;
  for (const t of map.tiles) {
    const px = x-t.x, pz = z-t.z;
    if (Math.max(Math.abs(px),Math.abs(pz)) > map.tileSize/2+3) continue;
    if (!tiles.has(t.file)) {
      const file = t.file.startsWith('outer/') ? process.argv[2]+'/'+t.file.slice(6) : 'public/city/'+t.file;
      const buf = fs.readFileSync(file);
      tiles.set(t.file,readTile(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length)));
    }
    if (nearWall(tiles.get(t.file),px,pz)) return 'Building clearance';
    const {props,index,verts} = tiles.get(t.file);
    if (props.some(p => Math.hypot(px-p.x,pz-p.z) < (p.type === PROP.CAR ? 2.8 : 1.15))) return 'Existing prop';
    function edge(a,b) {
      return (verts[b]-verts[a])*(pz*UNIT-verts[a+2])-(verts[b+2]-verts[a+2])*(px*UNIT-verts[a]);
    }
    for (let i=0; i<index.length; i+=3) {
      const a=index[i]*4,b=index[i+1]*4,c=index[i+2]*4;
      const kind = verts[a+3] >> 8;
      if (kind !== 1 && kind !== 0) continue;
      const ab=edge(a,b),bc=edge(b,c),ca=edge(c,a);
      if (Math.min(ab,bc,ca)<0 && Math.max(ab,bc,ca)>0) continue;
      if (!kind) return 'Road overlap';
      walk = true;
    }
  }
  return walk ? '' : 'No confirmed sidewalk';
}

function orient(s) {
  const local = approaches.filter(a => Math.hypot(a.x-s.x,a.z-s.z) < 24)
    .sort((a,b) => Math.hypot(a.x-s.x,a.z-s.z)-Math.hypot(b.x-s.x,b.z-s.z));
  if (!local.length) return 'No nearby mapped junction';
  let match;
  if (s.text) {
    const named = local.filter(a => norm(a.name.replace(/ (Est|Ouest)$/,'').replace(/^(Rue|Avenue|Boulevard) (du |des |de )?/,'')) === norm(s.text));
    match = named[0];
    if (!match || named.some(a => Math.abs(a.dx*match.dx+a.dz*match.dz)<.96)) return 'Unresolved street axis';
  } else {
    if (s.support.startsWith('10-') || local.some(a => a.light)) return 'Signal conflict';
    const incoming = local.filter(a => {
      if (!Number.isFinite(a.lane) || a.name === 'Rue Saint-Denis') return false;
      const x=s.x-a.x,z=s.z-a.z, right=z*a.dx-x*a.dz-a.lane, before=-x*a.dx-z*a.dz;
      return right>1 && right<6 && before>2 && before<19;
    });
    if (incoming.length !== 1) return 'Uncertain approach';
    match = incoming[0];
  }
  s.street=match.name; s.road=match.id; s.junction=match.j;
  // Front normal in x,z. Toponym blades run parallel to the named street.
  s.angle=+Math.atan2(s.text ? match.dx : -match.dz,s.text ? -match.dz : -match.dx).toFixed(6);
  return clear(s.x,s.z);
}

const signs = [];
for (const r of records(/^(TOPONYME|ARRET)\d/)) {
  if (r.DESCRIPTION_REP !== 'Réel' || !['RA-A-4','RA-A','RA-A-3','RA-A-1O','NR-U'].includes(r.CODE_RPA)) continue;
  const x=round(r.X-299232),z=round(5040150-r.Y);
  if (!inside(x,z)) continue;
  const s={id:r.PANNEAU_ID_PAN,pole:r.POTEAU_ID_POT,version:r.POTEAU_VERSION_POT,support:r.DESCRIPTION_RTP,
    order:+r.POSITION_POP,code:r.CODE_RPA,text:r.TOPONYME_PAN,area:r.NOM_ARROND,x,z,date:r.DATE_EXECUTION_ACT};
  if (s.code==='NR-U' && !s.text) s.reason='Missing text';
  else s.reason=orient(s);
  if (!s.reason && signs.some(t => !t.reason && (s.pole===t.pole ? s.text===t.text : Math.hypot(s.x-t.x,s.z-t.z)<1.4))) s.reason='Support overlap';
  signs.push(s);
}
signs.sort((a,b) => a.id-b.id);
fs.writeFileSync('src/city/pilot-signs.json',JSON.stringify(signs)+'\n');
for (const type of [true,false]) {
  const group=signs.filter(s=>!!s.text===type);
  console.log(group.length,Object.fromEntries(Object.entries(Object.groupBy(group,s=>s.reason||'placed')).map(([k,v])=>[k,v.length])));
}
