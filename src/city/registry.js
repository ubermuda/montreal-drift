// Finds the folders in buildings/ and textures/. Adding a folder is enough: nothing here, or anywhere else, needs its name.
const folder = (path) => path.split('/').at(-2);
const infos = import.meta.glob('/buildings/*/building.json', { eager: true, import: 'default' });
const models = import.meta.glob('/buildings/*/model.js', { import: 'default' });
const papers = import.meta.glob('/textures/*/texture.json', { eager: true, import: 'default' });
const pictures = import.meta.glob('/textures/*/*.png', { eager: true, query: '?url', import: 'default' });

/** [{ slug, info, load }]: load() brings the model, only when it is needed. */
export const BUILDINGS = Object.keys(infos).sort().map((path) => ({ slug: folder(path), info: infos[path], load: models[path.replace('building.json', 'model.js')] }));

/** [{ slug, info, url, glow }], by layer. */
export const TEXTURES = Object.keys(papers).sort().map((path) => ({ slug: folder(path), info: papers[path], url: pictures[path.replace('texture.json', 'texture.png')], glow: pictures[path.replace('texture.json', 'glow.png')] }));
export const LAYERS = Object.fromEntries(TEXTURES.map((t, layer) => [t.slug, { layer, metres: t.info.metres }]));
