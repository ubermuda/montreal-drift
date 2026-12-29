// Shows the buildings of buildings/ in the city: loads a model when the car comes near, drops it far behind.
import * as THREE from 'three';
import { propMaterial } from './models.js';
import { drawBuilding, plainBlock } from './kit.js';
import { packTextures, paperMaterial } from './papers.js';
import { worldOutlines } from './plain.js';
import { BUILDINGS, TEXTURES, LAYERS } from './registry.js';

/** plain: leave the map as it is, to compare. */
export function createBuildings(root, scale = 1, plain = false, ground = () => 0) {
  const material = propMaterial(); let papers = null;
  const all = plain ? [] : BUILDINGS.map(({ slug, info, load }) => {
    const outlines = worldOutlines(info.blocks ? { ...info, outlines: info.blocks } : info);
    const reach = Math.max(...outlines.flat().map(([x, z]) => Math.hypot(x - info.x, z - info.z)));
    return { slug, info, load, outlines, reach, state: 'away', mesh: null };
  });
  async function bring(b) {
    b.state = 'coming'; let drawing;
    try { drawing = drawBuilding(await b.load(), b.info, LAYERS); } catch (e) { console.error(`buildings/${b.slug} could not be drawn`, e); drawing = drawBuilding(plainBlock, b.info, LAYERS); }
    const shape = drawing.build(); const textured = !!shape.attributes.wall; if (textured) papers ??= packTextures(TEXTURES).then(paperMaterial);
    const mesh = new THREE.Mesh(shape, textured ? await papers : material); mesh.name = b.slug; mesh.position.set(b.info.x, ground(b.info.x, b.info.z), b.info.z); mesh.rotation.y = b.info.turn; mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
    b.mesh = mesh; b.state = 'here'; root.add(mesh);
  }
  const by = (slug) => all.find((b) => b.slug === slug);
  return {
    /** Outlines of the buildings that a tile with this middle may hold the plain blocks of. */
    on: (cx, cz, size) => all.filter((b) => (!b.info.mode || b.info.mode === 'replace') &&
      Math.max(Math.abs(b.info.x - cx), Math.abs(b.info.z - cz)) < size / 2 + b.reach + 5).map((b) => b.outlines),
    mesh: (slug) => by(slug)?.mesh ?? null,
    /** Once a frame. near: metres from the car within which tiles are built. */
    update(x, z, see, near) {
      for (const b of all) {
        const away = Math.hypot(b.info.x * scale - x, b.info.z * scale - z) - b.reach * scale;
        if (b.state === 'away' && away < near) bring(b);
        if (b.state !== 'here') continue;
        b.mesh.visible = away < see; if (away > near + 500) { root.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = null; b.state = 'away'; }
      }
    },
  };
}
