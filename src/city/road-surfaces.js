// Road kind 0 reserves the low byte for finishes. Zero is the original
// pavement. Broad OSM tags do not establish a particular grain or stone.
export const finishes = {
  asphalt: 0, paved: 0, dirt: 1, ground: 1, compacted: 1,
  gravel: 2, fine_gravel: 2, pebblestone: 2, unpaved: 3,
  concrete: 4, 'concrete:plates': 4, 'concrete:lanes': 4,
  paving_stones: 5, sett: 5, cobblestone: 5,
};

export async function loadRoadSurfaces() {
  const response = await fetch(new URL('./road-surfaces.json', import.meta.url));
  if (!response.ok) throw Error('Road surface supplement unavailable');
  return response.json();
}

function distance(x,z, ax,az, bx,bz) {
  const dx = bx-ax, dz = bz-az;
  const t = Math.max(0, Math.min(1, ((x-ax)*dx + (z-az)*dz) / (dx*dx + dz*dz || 1)));
  return (ax+t*dx-x)**2 + (az+t*dz-z)**2;
}

// Limit tests to the pieces that touch each 250 m tile. Everything here
// is in unscaled map metres, just like the streets shipped with each tile.
export function roadFinishes(ways, size, seen) {
  const bins = new Map();
  const cell = x => Math.floor(x/size);
  for (const [id,name,surface,width,,,,line] of ways) {
    const radius = width/2 + .3;
    for (let i=2; i<line.length; i+=2) {
      const ax=line[i-2], az=line[i-1], bx=line[i], bz=line[i+1];
      const piece = { id,name,finish:finishes[surface],ax,az,bx,bz,r2:radius**2 };
      for (let u=cell(Math.min(ax,bx)-radius); u<=cell(Math.max(ax,bx)+radius); u++) {
        for (let v=cell(Math.min(az,bz)-radius); v<=cell(Math.max(az,bz)+radius); v++) {
          const key = u*65536+v;
          if (!bins.has(key)) bins.set(key,[]);
          bins.get(key).push(piece);
        }
      }
    }
  }
  return (info, streets) => {
    const local = bins.get(cell(info.x)*65536+cell(info.z));
    if (!local) return;
    return (x,z, trail = false) => {
      let best, closest = Infinity;
      for (const p of local) {
        const d = distance(x,z,p.ax,p.az,p.bx,p.bz);
        if (d < closest && d <= p.r2) { best=p; closest=d; }
      }
      if (!best) return 0;
      if (trail) {
        if (best.name !== 'Chemin Olmsted' || best.finish !== 1) return 0;
        seen?.add(best.id);
        return best.finish;
      }
      // Confirm against the existing street network. Reject a nearby
      // parallel street or paved cross street with a closer centreline.
      let match = false;
      for (const [name,,width,line] of streets) {
        for (let i=2; i<line.length; i+=2) {
          const d = distance(x,z,line[i-2],line[i-1],line[i],line[i+1]);
          if (d + .25 < closest) return 0;
          if ((name || '') === best.name && d <= (width/2 + .3)**2 && Math.abs(d-closest)<.5) match=true;
        }
      }
      if (!match) return 0;
      seen?.add(best.id);
      return best.finish;
    };
  };
}

// West of the detailed map the existing park path is a seasonal cycling
// strip. Confirm its municipal ID and nearby compacted OSM centreline.
const west = new Set(['cycle:27524', 'cycle:27525', 'cycle:26932']);
export function olmstedStrips(strips, finish) {
  if (!finish) return [];
  return strips.filter(({row,e,s,t}) => {
    if (!west.has(row.id) || row.kind !== 'path') return false;
    const mid = (s+t)/2;
    return finish(e.x+e.dx*mid, e.z+e.dz*mid, true);
  });
}
