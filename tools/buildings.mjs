// What the tools for contributors share: reading the map, the folders in buildings/ and textures/, and the rules they are held to.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readTile, isTile, UNIT } from '../src/city/format.js';
import { findPlain, outside, worldOutlines } from '../src/city/plain.js';
import { drawBuilding } from '../src/city/kit.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ONLINE = 'https://montreal-drift.pages.dev/city/';
export const LIMITS = { triangles: 4000, code: 60_000, picture: 64_000, side: 128, step: 0.6, overhang: 4 };
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const json = (...path) => JSON.parse(readFileSync(join(ROOT, ...path), 'utf8'));
const folders = (name) => readdirSync(join(ROOT, name), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
export const buildings = () => folders('buildings'); export const textures = () => folders('textures');
export const readBuilding = (slug) => json('buildings', slug, 'building.json');

let map; export const readMap = () => (map ??= json('public', 'city', 'map.json'));
const opened = new Map();
/** A tile from this folder, or from the public site if it is not here; it is kept in public/city/outer, which git ignores. */
export async function openTile(t) {
  if (opened.has(t.file)) return opened.get(t.file);
  const path = join(ROOT, 'public', 'city', t.file); let bytes;
  if (existsSync(path)) bytes = readFileSync(path);
  else {
    const r = await fetch(ONLINE + t.file); bytes = Buffer.from(await r.arrayBuffer()); if (!r.ok) throw new Error(`${t.file} is not here, and ${ONLINE} answered ${r.status}`);
    mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, bytes);
  }
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length); if (!isTile(buffer)) throw new Error(`${t.file} is not a map tile`);
  const tile = readTile(buffer); opened.set(t.file, tile); return tile;
}
/** [{ info, tile }] for the tiles within r metres of a place. */
export async function tilesNear(x, z, r) {
  const { tiles, tileSize } = readMap(); const near = tiles.filter((t) => Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) < tileSize / 2 + r);
  return Promise.all(near.map(async (info) => ({ info, tile: await openTile(info) })));
}
/** Every outline at street level on a tile, in world metres. */
export function footprints({ info, tile }) {
  let at = 0; return [...tile.ringSizes].map((n) => { const ring = Array.from({ length: n }, (_, i) => [info.x + tile.corners[(at + i) * 2] / UNIT, info.z + tile.corners[(at + i) * 2 + 1] / UNIT]); at += n; return ring; });
}

export const layers = () => Object.fromEntries(textures().map((slug, layer) => [slug, { layer, metres: json('textures', slug, 'texture.json').metres }]));
export async function draw(slug) {
  const { default: model } = await import(`${pathToFileURL(join(ROOT, 'buildings', slug, 'model.js'))}?${Date.now()}`); return drawBuilding(model, readBuilding(slug), layers());
}

// A model draws and does nothing else. This catches mistakes and the obvious tricks; it does not replace reading the code before merging.
const NOT_IN_A_MODEL = [[/\bimport\b/, 'import'], [/\brequire\b/, 'require'], [/\b(fetch|XMLHttpRequest|WebSocket|Worker|EventSource)\b/, 'the network'], [/(?<![-\w])(window|document|globalThis|self|navigator|location|localStorage|sessionStorage|indexedDB|process)(?![-\w])/, 'the page'],
  [/\b(eval|Function|constructor|prototype|__proto__)\b/, 'code made from text'], [/Math\s*\.\s*random|\bDate\b|\bperformance\b|\bcrypto\b/, 'chance or the clock (use chance(x, y, z), so that it looks the same every time)'], [/\bset(Timeout|Interval)\b/, 'timers'], [/\\u|\\x/, 'escaped characters']];
const strip = (code) => code.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, ' ');
export const codeProblems = (code) => NOT_IN_A_MODEL.filter(([pattern]) => pattern.test(strip(code))).map(([, what]) => `model.js uses ${what}, which a model may not`);
const text = (v) => typeof v === 'string' && v.trim().length > 0;

/** Problems with a building, as sentences. Empty is good. Fills in facts, for telling people. */
export async function checkBuilding(slug, facts = {}) {
  const bad = []; const say = (ok, words) => { if (!ok) bad.push(words); return ok; };
  say(SLUG.test(slug), 'The folder name may only have small letters, digits and dashes');
  const files = readdirSync(join(ROOT, 'buildings', slug)); for (const f of files) say(['building.json', 'model.js', 'README.md'].includes(f), `${f} does not belong here: a building is building.json and model.js, and pictures go in textures/`);
  if (!say(files.includes('building.json') && files.includes('model.js'), 'A building needs building.json and model.js')) return bad;
  const info = readBuilding(slug); for (const k of ['name', 'address', 'author']) say(text(info[k]), `building.json: "${k}" is empty`);
  say(Array.isArray(info.sources) && info.sources.length > 0 && info.sources.every(text), 'building.json: "sources" should say what the model was made from, such as "my own photos" or a link');
  if (!say([info.x, info.z, info.turn, info.height].every(Number.isFinite) && Array.isArray(info.outlines) && info.outlines.length > 0 && info.outlines.every((o) => o.length > 2 && o.flat().every(Number.isFinite)), 'building.json: the place or the outline is damaged; make it again with npm run new')) return bad;

  const path = join(ROOT, 'buildings', slug, 'model.js'); const code = readFileSync(path, 'utf8'); say(statSync(path).size <= LIMITS.code, `model.js is over ${LIMITS.code / 1000} kB`);
  bad.push(...codeProblems(code)); if (bad.length) return bad;

  let s; try { s = await draw(slug); } catch (e) { bad.push(`model.js stopped with: ${e.message}`); return bad; }
  const n = s.p.length / 9; facts.triangles = n; say(n > 0, 'The model is empty'); say(n <= LIMITS.triangles, `${n} triangles; the most is ${LIMITS.triangles}`);
  if (!say([...s.p, ...s.c, ...s.g, ...s.w].every(Number.isFinite), 'Some corner or colour is not a number')) return bad;
  const again = await draw(slug); say(again.p.length === s.p.length && again.p.every((v, i) => v === s.p[i]), 'The model comes out different every time');
  let top = 0; let low = 0; let step = 0; let far = 0;
  for (let i = 0; i < s.p.length; i += 3) { const [x, y, z] = [s.p[i], s.p[i + 1], s.p[i + 2]]; top = Math.max(top, y); low = Math.min(low, y); const out = Math.min(...info.outlines.map((o) => outside(o, x, z))); far = Math.max(far, out); if (y < 2.5) step = Math.max(step, out); }
  facts.top = top; const most = Number.isFinite(info.tall) ? info.tall + 1 : info.height * 1.5 + 4;
  say(low >= -0.01, `The model goes ${(-low).toFixed(1)} m into the ground`); say(step <= LIMITS.step, `Below 2.5 m something sticks ${step.toFixed(1)} m out of the outline. Cars hit the outline, so they would drive through it; the most is ${LIMITS.step} m`); say(far <= LIMITS.overhang, `Something is ${far.toFixed(1)} m outside the outline; the most is ${LIMITS.overhang} m`);
  say(top <= most, `The model is ${top.toFixed(1)} m tall and the building was measured at ${info.height} m. If it really has a spire or a mast, add "tall": ${Math.ceil(top)} to building.json and say in "sources" where that comes from`); say(top >= info.height * 0.5, `The model is only ${top.toFixed(1)} m tall; the building was measured at ${info.height} m`);

  const outlines = worldOutlines(info); const reach = Math.max(...outlines.flat().map(([x, z]) => Math.hypot(x - info.x, z - info.z)));
  const found = (await tilesNear(info.x, info.z, reach + 5)).reduce((sum, { info: t, tile }) => sum + findPlain(tile.verts, tile.index, t.x, t.z, outlines).first.length, 0);
  say(found > 0, 'There is no plain building at this place on the map for the model to replace; make building.json again with npm run new');
  for (const l of readMap().landmarks) say(Math.hypot(l.x - info.x, l.z - info.z) > 8, `The map already has a model here: ${l.model}`);
  for (const other of buildings()) if (other !== slug) { const o = readBuilding(other); say(Math.hypot(o.x - info.x, o.z - info.z) > 2, `buildings/${other} is the same building`); }
  return bad;
}

const picture = (path) => { const b = readFileSync(path); return b.length > 24 && b.readUInt32BE(0) === 0x89504e47 ? { wide: b.readUInt32BE(16), high: b.readUInt32BE(20), size: b.length } : null; };
export function checkTexture(slug) {
  const bad = []; const say = (ok, words) => { if (!ok) bad.push(words); return ok; }; const files = readdirSync(join(ROOT, 'textures', slug));
  say(SLUG.test(slug), 'The folder name may only have small letters, digits and dashes'); for (const f of files) say(['texture.json', 'texture.png', 'glow.png'].includes(f), `${f} does not belong here`);
  if (!say(files.includes('texture.json') && files.includes('texture.png'), 'A texture needs texture.json and texture.png')) return bad;
  const info = json('textures', slug, 'texture.json'); for (const k of ['name', 'author', 'source']) say(text(info[k]), `texture.json: "${k}" is empty`); say(info.metres >= 0.5 && info.metres <= 30, 'texture.json: "metres" is how wide the picture is on a wall, 0.5 to 30');
  for (const f of files.filter((n) => n.endsWith('.png'))) { const p = picture(join(ROOT, 'textures', slug, f)); if (!say(p, `${f} is not a PNG picture`)) continue; say(p.wide === LIMITS.side && p.high === LIMITS.side, `${f} is ${p.wide} x ${p.high}; it should be ${LIMITS.side} x ${LIMITS.side}`); say(p.size <= LIMITS.picture, `${f} is over ${LIMITS.picture / 1000} kB`); }
  return bad;
}
