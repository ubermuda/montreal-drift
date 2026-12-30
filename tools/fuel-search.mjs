// Refresh after changes to either the business snapshot or fuel.json.
import { gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { loadFuel } from '../src/city/fuel-inventory.js';

const rows = (await loadFuel()).map(r => [r.id,r.name,r.brand,r.address,r.area,r.x,r.z]);
const bytes = gzipSync(JSON.stringify({version:1,rows}),{level:9});
writeFileSync(new URL('../src/city/fuel-search.bin',import.meta.url),bytes);
console.log(rows.length,'stations,',bytes.length,'bytes');
