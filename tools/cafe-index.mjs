import { writeFile } from 'node:fs/promises';
import { loadStores } from '../src/city/store-inventory.js';
import { cafeRows } from '../src/city/cafe-rows.js';

const cafes = cafeRows(await loadStores()).map(({ id, brand, address, area, x, z }) =>
  ({ id, name:brand, brand, kind:brand === 'A&W' ? 'fast_food' : 'cafe', address, area, x, z }));
await writeFile(new URL('../src/city/cafe-index.json', import.meta.url),
  '[\n' + cafes.map(row => JSON.stringify(row)).join(',\n') + '\n]\n');
