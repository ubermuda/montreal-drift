// All distances in unscaled map metres. Municipal street lines generally
// follow the road axis. The actual curb comes from the game's OSM street.
import { PROP, UNIT } from './format.js';
import { paint } from './cycle-paint.js';

function alignment(r) {
  if (r.kind === 'path') return 'path';
  if (r.kind === 'shared' && r.type !== '9') return 'shared';
  if (r.type === '6' || !['lane','protected'].includes(r.kind)) return;
  if (r.lanes === 2 && (r.subtype === '40' || r.subtype === '33' ||
    (r.subtype === '1' && r.streetDirection === 0))) return 'paired';
  if (r.side && r.lanes === 1 && r.subtype !== '44') return r.side;
}

function edges(points, fields) {
  const list = [];
  let distance = 0;
  for (let i=1; i<points.length; i++) {
    const [x,z] = points[i-1], [u,v] = points[i];
    const length = Math.hypot(u-x,v-z);
    if (!length) continue;
    const dx = (u-x)/length, dz = (v-z)/length;
    list.push({ ...fields, x,z,u,v,dx,dz,length,distance });
    distance += length;
  }
  // Bisect shallow bends so both sides of a path meet at a common edge.
  for (let i=1; i<list.length; i++) {
    const a=list[i-1], b=list[i];
    const turn=(a.dx*b.dz-a.dz*b.dx)/Math.max(.5,1+dot(a,b));
    if (Math.abs(turn)*4 < Math.min(a.length,b.length)) {
      a.end = -turn;
      b.start = turn;
    }
  }
  for (const e of list) e.total = distance;
  return list;
}

// Géobase sometimes splits a short median into two one-way lines while
// the tile has a single street. Match its axis only when both branches
// share the exact same ends and stay on opposite sides of that axis.
function medianPairs(rows) {
  const pairs = new Map(), branches = new Map();
  for (const row of rows) {
    if (!row.rev || row.kind!=='protected' || row.subtype!=='40' || row.lanes!==2 || !row.orientation || !row.streetDirection) continue;
    const [x,z]=row.points[0], [u,v]=row.points.at(-1);
    const length=Math.hypot(u-x,v-z);
    if (!length || length>70 || row.points.length<3) continue;
    const direction=row.orientation*row.streetDirection;
    if (!row.points.slice(1,-1).every(([a,b]) => {
      const offset=direction*((u-x)*(b-z)-(v-z)*(a-x))/length;
      return offset>0 && offset<5;
    })) continue;
    const key=[row.name,x,z,u,v].join('|');
    const other=branches.get(key);
    if (other && other.orientation*other.streetDirection===-direction) {
      pairs.set(row,other);
      pairs.set(other,row);
    }
    branches.set(key,row);
  }
  return pairs;
}

const key = (x,z) => Math.floor(x/250)*4096 + Math.floor(z/250);
export function indexCycles(rows) {
  const cells = new Map(), pairs = medianPairs(rows);
  for (const row of rows) {
    const mode = alignment(row);
    if (!mode) continue;
    const opposite = pairs.get(row);
    if (opposite && row.orientation*row.streetDirection<0) continue;
    const points = opposite ? [row.points[0],row.points.at(-1)] : row.points;
    for (const e of edges(points,{ row,mode,opposite })) {
      for (let x=Math.floor((Math.min(e.x,e.u)-20)/250)*250; x<=Math.max(e.x,e.u)+20; x+=250) {
        for (let z=Math.floor((Math.min(e.z,e.v)-20)/250)*250; z<=Math.max(e.z,e.v)+20; z+=250) {
          const k = key(x,z);
          if (!cells.has(k)) cells.set(k,[]);
          cells.get(k).push(e);
        }
      }
    }
  }
  return ({x,z}) => cells.get(key(x,z));
}

const dot = (a,b) => a.dx*b.dx + a.dz*b.dz;
function distanceSquared(e,x,z) {
  const a = x-e.x, b = z-e.z;
  const s = Math.min(e.length,Math.max(0,a*e.dx+b*e.dz));
  return (a-s*e.dx)**2+(b-s*e.dz)**2;
}

function match(candidates,road,x,z) {
  let nearest, best = Infinity;
  for (const e of candidates) {
    if (e.mode === 'path' || Math.abs(dot(e,road)) < .96) continue;
    const d = distanceSquared(e,x,z);
    if (d >= best || d > (e.row.side ? road.half+1 : 2.5)**2) continue;
    if (e.opposite && e.row.name!==road.name) continue;
    if (e.row.side && road.name && e.row.name !== road.name) continue;
    nearest = e; best = d;
  }
  return nearest;
}

// Ice and race kerbs can sit under apparent paths, especially by the river.
function excluded(tile,cx,cz) {
  const {verts,index} = tile, faces = [];
  for (let i=0; i<index.length; i+=3) {
    const kind = verts[index[i]*4+3] >> 8;
    if (kind !== 6 && kind !== 7) continue;
    const point = j => [cx+verts[j*4]/UNIT, cz+verts[j*4+2]/UNIT];
    const a=point(index[i]), b=point(index[i+1]), c=point(index[i+2]);
    if ((b[0]-a[0])*(c[1]-a[1]) !== (c[0]-a[0])*(b[1]-a[1])) faces.push([a,b,c]);
  }
  if (!faces.length) return () => false;
  return (x,z) => faces.some(([a,b,c]) => {
    const side = (p,q) => (x-p[0])*(q[1]-p[1]) - (z-p[1])*(q[0]-p[0]);
    const u=side(a,b), v=side(b,c), w=side(c,a);
    return Math.min(u,v,w)>=0 || Math.max(u,v,w)<=0;
  });
}

function streetEdges(tile) {
  return tile.streets.flatMap(([name,kind,width,line]) => {
    const points = [];
    for (let i=0; i<line.length; i+=2) points.push([line[i],line[i+1]]);
    return edges(points,{ name, kind, half:width/2, first:points[0], last:points.at(-1) });
  });
}

// Parked cars and their collision shapes use this exact same filtered list.
// Reserve only well-supported paired lanes, never the ambiguous single side.
export function reserveCycleLanes(candidates,tile,info) {
  if (!candidates?.some(e => e.mode==='paired') || !tile.props.some(p=>p.type===PROP.CAR)) return;
  const roads = streetEdges(tile);
  tile.props = tile.props.filter(p => {
    if (p.type!==PROP.CAR) return true;
    const x=p.x+info.x, z=p.z+info.z;
    return !roads.some(e => {
      if (skipRoad(e) || e.half<4.9) return false;
      const along = (x-e.x)*e.dx+(z-e.z)*e.dz;
      const across = Math.abs((z-e.z)*e.dx-(x-e.x)*e.dz);
      if (along<0 || along>e.length || across>e.half+.5 || across<e.half-3.7) return false;
      const hit = match(candidates,e,e.x+along*e.dx,e.z+along*e.dz);
      return hit?.mode==='paired' && hit.row.winter===true && stripWidth(hit,roads,e,along)>0;
    });
  });
}

const skipRoad = e => ['service','motorway','trunk','raceway'].includes(e.kind);

// An 11 m REV street has travel lines 2.55 m from the axis. Allow
// another 1.15 m for the car and rounded map coordinates, even in tapers.
export const innerLimit = row => row.rev ? 3.7 : 3;

function stripWidth({row,mode},roads,e,along) {
  const width = Math.min(row.kind==='lane' ? 1.6 : 2.05, e.half-.55-innerLimit(row));
  if (width+1e-6 < (row.rev ? 1.25 : 1.35)) return 0;

  // A one-way branch beside another carriageway cannot support a
  // mirrored pair. At Rosemont that would cover the outside motor lane.
  if (mode==='paired' && row.rev && row.streetDirection) {
    const x=e.x+along*e.dx, z=e.z+along*e.dz;
    if (roads.some(other => other!==e && other.name===e.name && Math.abs(dot(e,other))>.9 &&
      distanceSquared(other,x,z)<12**2 && Math.abs((other.z-z)*e.dx-(other.x-x)*e.dz)>4)) return 0;
  }
  return width;
}

export function cycleStrips(candidates,tile,info,blocked) {
  const strips = [];
  if (!candidates) return strips;
  const streetLines = candidates.filter(e=>e.mode!=='path');
  const roads = streetEdges(tile);
  // Ease a curb inward before a change in carriageway width. Some REV
  // blocks change by a full lane at a single OSM node.
  const ends = new Map();
  const key = (x,z,name) => x+','+z+','+name;
  for (const e of roads) {
    if (!e.name || skipRoad(e) || e.half<4.9) continue;
    for (const k of [key(e.x,e.z,e.name),key(e.u,e.v,e.name)]) ends.set(k,Math.min(e.half,ends.get(k)??Infinity));
  }
  for (const e of roads) {
    const a = ends.get(key(...e.first,e.name)), b = ends.get(key(...e.last,e.name));
    e.narrowStart = e.half-(a??e.half);
    e.narrowEnd = e.half-(b??e.half);
  }
  const ice = excluded(tile,info.x,info.z);
  const obstacles = tile.props.map(p => ({
    x:p.x+info.x, z:p.z+info.z, radius:p.type === PROP.CAR ? 2.6 : .65,
  }));

  function place(e,row,s,t,side,width,style) {
    const mid = (s+t)/2, reach = (t-s)/2;
    if (style===paint.shared && Math.abs((mid+e.distance)%24-12)>reach+1) return;
    const x = e.x+mid*e.dx-side*e.dz, z = e.z+mid*e.dz+side*e.dx;
    if (Math.max(Math.abs(x-info.x),Math.abs(z-info.z)) > 125+reach+width/2) return;
    if (obstacles.some(p => {
      const a=p.x-x, b=p.z-z;
      return Math.abs(a*e.dx+b*e.dz)<reach+p.radius && Math.abs(b*e.dx-a*e.dz)<width/2+p.radius;
    })) return;
    for (const along of [-reach,0,reach]) for (const across of [-width/2,0,width/2]) {
      const u=x+along*e.dx-across*e.dz, v=z+along*e.dz+across*e.dx;
      if (blocked(u,v) || ice(u,v)) return;
    }
    let crossing = false;
    for (const road of roads) {
      if (road===e || distanceSquared(road,x,z)>(road.half+.25)**2) continue;
      if (Math.abs(dot(e,road))>.65) {
        if (row.kind==='path') return; // no path painted down a motor road
        continue;
      }
      if (row.kind==='shared' || ['motorway','trunk','raceway'].includes(road.kind)) return;
      // Require cycling evidence beyond both edges of the intersecting
      // street. Do not extend a trail or a terminating lane into a junction.
      const angle = e.dx*road.dz-e.dz*road.dx;
      const centre = ((road.x-x)*road.dz-(road.z-z)*road.dx)/angle;
      const reach = (road.half+1)/Math.abs(angle);
      for (const delta of [centre-reach,centre+reach]) {
        if (row.kind==='path') {
          const along = mid+e.distance+delta;
          if (along<0 || along>e.total) return;
        } else {
          const beyond = match(streetLines,e,e.x+e.dx*(mid+delta),e.z+e.dz*(mid+delta));
          if (!beyond || beyond.row.kind!==row.kind) return;
        }
      }
      crossing = true;
    }
    strips.push({ e,row,s,t,side,width,style:crossing ? paint.crossing : style });
  }

  for (const e of roads) {
    if (!streetLines.length || skipRoad(e) || e.half<3) continue;
    const n = Math.ceil(e.length/3);
    for (let i=0; i<n; i++) {
      const s=i*e.length/n, t=(i+1)*e.length/n, mid=(s+t)/2;
      const hit = match(streetLines,e,e.x+e.dx*mid,e.z+e.dz*mid);
      if (!hit) continue;
      const {row,mode} = hit;
      if (mode==='shared') {
        // Street digitization is not a travel direction. Use a neutral
        // bicycle without an arrow on shared roads.
        place(e,row,s,t,0,1.7,paint.shared);
        continue;
      }
      const width = stripWidth(hit,roads,e,mid);
      if (!width) continue;
      const buffer = ['M','D','S','J','C'].includes(row.separator);
      const style = row.rev ? paint.rev : buffer ? paint.buffer : paint[row.kind];
      const sign = (mode==='left' ? -1 : 1)*Math.sign(dot(hit,e));
      const offset = sign*(e.half-width/2-.55);
      place(e,row,s,t,offset,width,style);
      if (mode==='paired') place(e,hit.opposite ?? row,s,t,-offset,width,style);
    }
  }
  for (const e of candidates) {
    if (e.mode!=='path') continue;
    const n = Math.ceil(e.length/2);
    for (let i=0; i<n; i++) place(e,e.row,i*e.length/n,(i+1)*e.length/n,0,3,
      e.row.subtype==='44' ? paint.path : paint.multi);
  }
  return strips;
}
