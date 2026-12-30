import { Mesh } from 'three';
import { C, Shape } from './shape.js';
import { UNIT } from './format.js';
import { toModel, toWorld } from './plain.js';
import stage from '../../buildings/theatre-de-verdure/building.json' with { type: 'json' };
import chalet from '../../buildings/chalet-du-parc-la-fontaine/building.json' with { type: 'json' };

export async function loadOutdoorRows() {
  return [[stage, 'theatre-de-verdure', 'Open stage and stepped wooden seating'],
    [chalet, 'chalet-du-parc-la-fontaine', 'Pond terrace and curved approaches']].map(([info, slug, detail]) => {
    const { name, address, x, z } = info;
    const sources = [...info.sources, '© OpenStreetMap contributors (ODbL) · public/city/LICENSE.md',
      'Terrain · Natural Resources Canada HRDEM (Open Government Licence – Canada)'];
    const contributors = [];
    const fidelity = 'Hand-modelled';
    return { id:'model:'+slug, slug, name, address, x, z, category:'Park amenities', area:'Le Plateau-Mont-Royal',
      status:'In game', presence:'In game', fidelity, sources, contributors,
      components:[{ id:slug+':site', name:detail, fidelity, confidence:'Estimated', evidence:sources, contributors }] };
  });
}

// A compressed fan between the stage apron and the small mapped booth.
// Aisles are pedestrian steps cut into the same retaining wall as the seats.
const point = (r, a) => [r*Math.cos(a), r*Math.sin(a)];
const arc = r => Array.from({length: 9}, (_,i) => point(r,(i-4)*.145));
const sector = (r, end, a, b) => [point(r,a), point(r,b), point(end,b), point(end,a)];

export function addParkAmenities(group, info, ground, solids, material) {
  if (info.file !== '0_10.tile') return [];
  const s = new Shape();
  const rows = 12, start = 26, depth = 1.4;
  const ring = [...arc(start), ...arc(start+rows*depth).reverse()];
  const rings = [ring];
  const sample = p => ground(...toWorld(stage,p));
  const floor = Math.min(...ring.map(sample));
  let y = 0;
  for (let i=0; i<rows; i++) {
    const r = start + i*depth;
    const step = [...arc(r), ...arc(r+depth).reverse()];
    y = Math.max(y+.2, Math.max(...step.map(sample))-floor+.14);
    s.prism(step, -.65, y, C.stone, C.trim);
    for (let j=-4; j<4; j++) {
      const a = j*.145, b = a+.145;
      const left = a + (j%2 === 0 ? .023 : .002);
      const right = b - (j%2 === 0 ? .002 : .023);
      s.prism(sector(r+.65,r+1.14,left,right), y, y+.4, C.wood, 0xbc8763);
      s.prism(sector(r+1.11,r+1.22,left,right), y+.4, y+.8, C.wood, C.bronze);
    }
  }
  // Two short flights from the lower landings. Keep all three features
  // in stage space so the tile needs only one mesh and one solids handle.
  const landing = ground(chalet.x,chalet.z) - floor + .49;
  const local = (x,z) => toModel(stage,toWorld(chalet,[x,z]));
  for (const side of [-1,1]) {
    // Offset each run between the surveyed tree trunks.
    const z = side < 0 ? -32.1 : 31, startX = side < 0 ? 17 : 17.08;
    const tread = .34, width = 1.1;
    const box = (a,b) => [local(a,z-width),local(a,z+width),local(b,z+width),local(b,z-width)];
    const level = x => sample(local(x,z))-floor;
    let n = 2;
    while (n < 14 && landing-level(startX+n*tread) > .18*n) n++;
    const end = startX+n*tread;
    const rise = Math.max(.05,(landing-level(end))/n);
    rings.push(box(startX,end));
    for (let i=0; i<n; i++) {
      const x = startX+i*tread;
      const step = box(x,x+tread);
      s.prism(step, Math.min(...step.map(sample))-floor-.35, landing-i*rise, C.rubble, C.trim);
    }
    for (const edge of [z-width,z+width]) {
      const rail = (i,h) => {
        const [x,v] = local(startX+i*tread,edge);
        return [x,landing-i*rise+h,v];
      };
      s.bar(rail(0,1),rail(n,1),.055,C.slate);
      for (const i of [0,Math.floor(n/2),n]) s.bar(rail(i,-.08),rail(i,1),.05,C.slate);
    }
  }
  const corners = rings.flat().flatMap(p => {
    const [x,z] = toWorld(stage,p);
    return [(x-info.x)*UNIT,(z-info.z)*UNIT];
  });
  const mesh = new Mesh(s.build(),material);
  mesh.name = 'Parc La Fontaine · gradins et marches';
  mesh.position.set(stage.x-info.x, floor, stage.z-info.z);
  mesh.rotation.y = stage.turn;
  group.add(mesh);
  const body = solids.addTile({ corners, ringSizes:rings.map(r => r.length), props:[], streets:[] },info.x,info.z);
  function dispose() {
    solids.removeTile(body);
    group.removeEventListener('removed',dispose);
  }
  group.addEventListener('removed',dispose);
  return [mesh.geometry];
}
