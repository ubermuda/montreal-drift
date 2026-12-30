// Deterministic count of instances, instancing batches and geometry across the pilot.
import { readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { readTile } from '../../src/city/format.js';
import { treeSilhouette } from '../../src/city/tree-silhouettes.js';
import { createModels } from '../../src/city/models.js';
import { applyFurniture } from '../../src/city/furniture-tiles.js';
import patches from '../../src/city/pilot-furniture-tiles.json' with { type:'json' };

const { tiles } = JSON.parse(readFileSync('public/city/map.json'));
const tileset = tiles.filter(t=>patches[basename(t.file)]).map(info=>{
  const bytes = readFileSync(join(process.argv[2], info.file));
  const tile = readTile(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
  return { info, props:tile.props };
});
const models = createModels();
for (const enabled of [false,true]) {
  const times = [];
  let instances, triangles, batches;
  for (let i = 0; i < 101; i++) {
    const start = performance.now();
    const overlay = tileset.map(({ info,props })=>{
      const tile = { props };
      if (enabled) applyFurniture(tile,info,patches);
      return tile.props;
    });
    times.push(performance.now() - start);
    if (i) continue;
    instances = triangles = batches = 0;
    const shapes = new Map();
    for (const props of overlay) {
      const types = new Set();
      for (const p of props) {
        if (![0,1,2,5].includes(p.type)) continue;
        instances++;
        if (p.tree) {
          const { profile, variant } = p.tree;
          const key = profile+variant;
          if (!shapes.has(key)) shapes.set(key,treeSilhouette(profile,variant));
          triangles += shapes.get(key).attributes.position.count/3;
        } else {
          types.add(p.type);
          triangles += models[p.type].attributes.position.count/3;
        }
      }
      batches += types.size;
    }
    batches += shapes.size;
  }
  console.log({ enabled, tiles:tileset.length, instances, triangles, batches,
    medianMs:times.sort((a,b)=>a-b)[50] });
}
