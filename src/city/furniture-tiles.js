// Optional local overlay. The record inventory is only for the Compendium.
import { TREE_RADII } from './tree-silhouettes.js';
import { estimateTree } from './tree-profile.js';
import { PROP, UNIT } from './format.js';

const key = (type,x,z) => type + ':' + x + ':' + z;
const types = new Set([PROP.CONIFER, PROP.BARE_TREE, PROP.LIT_TREE, PROP.HYDRANT]);

export function applyFurniture(tile, info, patches) {
  const patch = patches?.[info.file.split('/').pop()];
  if (!patch) return;
  const { add, remove } = patch;
  if (!Array.isArray(add) || !Array.isArray(remove) ||
      !remove.every(row => Array.isArray(row) && row.length === 3 && types.has(row[0]) && row.every(Number.isFinite)) ||
      !add.every(row => Array.isArray(row) && types.has(row[0]) && row.slice(0,4).every(Number.isFinite) &&
        row[3] > 0 && Math.abs(row[1]-info.x) <= 125 && Math.abs(row[2]-info.z) <= 125)) return;
  // Match old props by exact CTY coordinates so changed tiles fail closed.
  const replaced = new Set(remove.map(row => key(...row)));
  const props = tile.props.filter(p => !replaced.delete(key(p.type, p.x*UNIT, p.z*UNIT)));
  if (replaced.size) return;
  for (const [type,x,z,scale,latin,dhpCm,limit] of add) {
    const p = { type, x:x-info.x, z:z-info.z, variant:0, turn:0, scale };
    if (type <= PROP.BARE_TREE && typeof latin === 'string' && latin && Number.isFinite(limit) && limit > 0) {
      p.tree = estimateTree(latin, Number.isFinite(dhpCm) ? dhpCm : null, limit);
      p.tree.width = Math.min(p.tree.spread, limit / TREE_RADII[p.tree.profile]);
      p.scale = p.tree.height / 6;
      // Position, not stream order, determines orientation.
      const seed = (Math.imul(Math.round(x*100),73856093) ^ Math.imul(Math.round(z*100),19349663));
      p.turn = seed * Math.PI / 2147483648;
      p.tree.variant = (seed >>> 12) & 1;
    }
    props.push(p);
  }
  tile.props = props;
}

export async function loadFurniture() {
  try {
    const response = await fetch(new URL('./pilot-furniture-tiles.json', import.meta.url));
    if (response.ok) return await response.json();
  } catch { /* A missing supplement must leave the base tiles playable. */ }
  return null;
}
