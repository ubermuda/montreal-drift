// Refresh the contributor index from the same sources as the gallery.
// Keep claims and research notes in the hand-edited candidate files.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildings, readBuilding, readMap } from './buildings.mjs';
import { catalog } from '../src/city/catalog.js';
import { transit } from '../src/city/transit/network.js';

const directory = new URL('../docs/landmarks/', import.meta.url);
const entries = catalog(readMap().landmarks, [
  ...transit, ...buildings().map(slug => ({ slug, info: readBuilding(slug) }))
]);
const slugs = new Set(entries.map(b => b.slug));
const rows = entries.map(({ slug, kind, info }) => [
  info.mode === 'isolated' ? 'Preview only' : 'In game', info.name, kind, info.address || '',
  Math.round(info.x), Math.round(info.z), slug
].join('\t')).sort((a,b) => a.localeCompare(b, 'fr'));
const output = ['Status\tName\tKind\tAddress\tX\tZ\tPreview slug', ...rows, ''].join('\n');
const file = new URL('models.tsv', directory);
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8') !== output) throw Error('Refresh models.tsv with node tools/landmarks.mjs');
} else writeFileSync(file, output);

const ids = new Set();
for (const group of ['buildings', 'outdoors']) {
  const [, ...lines] = readFileSync(new URL(group + '.tsv', directory), 'utf8').trimEnd().split('\n');
  for (const line of lines) {
    const fields = line.split('\t');
    const [status, name, , , , , owner, slug, id] = fields;
    if (fields.length !== 9 || !name || !id || ids.has(id) ||
        !['Ready', 'Research', 'Claimed', 'In game', 'Site'].includes(status) ||
        (status === 'Claimed' && !owner) ||
        (status === 'In game' ? !slugs.has(slug) : !!slug)) throw Error('Check row: ' + line);
    ids.add(id);
  }
}
console.log(rows.length, 'models and previews,', ids.size, 'sites indexed');
