// Optional local overlay. The record inventory is only for the Compendium.
import { PROP, UNIT } from './format.js';

const key = (type,x,z) => type + ':' + x + ':' + z;
const types = new Set([PROP.CONIFER, PROP.BARE_TREE, PROP.LIT_TREE, PROP.HYDRANT]);

export function applyFurniture(tile, info, patches) {
  const patch = patches?.[info.file.split('/').pop()];
  if (!patch) return;
  const { add, remove } = patch;
  if (!Array.isArray(add) || !Array.isArray(remove) ||
      ![...add, ...remove].every(row => Array.isArray(row) && types.has(row[0]) && row.every(Number.isFinite)) ||
      !add.every(([,x,z,s]) => s > 0 && Math.abs(x-info.x) <= 125 && Math.abs(z-info.z) <= 125) ||
      !remove.every(row => row.length === 3)) return;
  // Match old props by exact CTY coordinates so changed tiles fail closed.
  const replaced = new Set(remove.map(row => key(...row)));
  const props = tile.props.filter(p => !replaced.delete(key(p.type, p.x*UNIT, p.z*UNIT)));
  if (replaced.size) return;
  for (const [type,x,z,scale] of add) {
    props.push({ type, x:x-info.x, z:z-info.z, variant:0, turn:0, scale });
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
