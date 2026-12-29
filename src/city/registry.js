// Finds the folders in buildings/ and textures/. Adding a folder is enough: nothing here, or anywhere else, needs its name.
import { transit } from './transit/network.js';
const folder = (path) => path.split('/').at(-2);
const infos = import.meta.glob('/buildings/*/building.json', { eager: true, import: 'default' });
const models = import.meta.glob('/buildings/*/model.js', { import: 'default' });
const papers = import.meta.glob('/textures/*/texture.json', { eager: true, import: 'default' });
const pictures = import.meta.glob('/textures/*/*.png', { eager: true, query: '?url', import: 'default' });

/** [{ slug, info, load }]: load() brings the model, only when it is needed. */
const contributions = Object.keys(infos).sort().map((path) => ({ slug: folder(path), info: infos[path], load: models[path.replace('building.json', 'model.js')] }));
export const BUILDINGS = [...contributions, ...transit.filter(b => b.info.mode !== 'isolated')];
export const PREVIEWS = [...contributions, ...transit].sort((a,b) => a.info.name.localeCompare(b.info.name, 'fr', { numeric: true }));

/** [{ slug, info, url, glow }], by layer. */
export const TEXTURES = Object.keys(papers).sort().map((path) => ({ slug: folder(path), info: papers[path], url: pictures[path.replace('texture.json', 'texture.png')], glow: pictures[path.replace('texture.json', 'glow.png')] }));
export const LAYERS = Object.fromEntries(TEXTURES.map((t, layer) => [t.slug, { layer, metres: t.info.metres }]));
