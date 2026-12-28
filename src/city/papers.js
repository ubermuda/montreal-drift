// The pictures in textures/, packed into one, and the material that shows them. Loaded when the first building that uses them comes near.
import * as THREE from 'three';
import { propMaterial } from './models.js';

export const SIDE = 128; // pixels

async function pixels(url) {
  const image = new Image(); image.src = url; await image.decode(); const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIDE;
  const g = canvas.getContext('2d', { willReadFrequently: true }); g.translate(0, SIDE); g.scale(1, -1); g.drawImage(image, 0, 0, SIDE, SIDE); return g.getImageData(0, 0, SIDE, SIDE).data; // bottom row first, as the graphics card has it
}

/** list: [{ url, glow }], addresses of the pictures, by layer. The alpha of each dot says how much it shines by itself. */
export async function packTextures(list) {
  const data = new Uint8Array(SIDE * SIDE * 4 * Math.max(1, list.length));
  await Promise.all(list.map(async ({ url, glow }, n) => {
    try {
      const [look, shine] = await Promise.all([pixels(url), glow ? pixels(glow) : null]); const at = n * SIDE * SIDE * 4;
      for (let i = 0; i < look.length; i += 4) { data[at + i] = look[i]; data[at + i + 1] = look[i + 1]; data[at + i + 2] = look[i + 2]; data[at + i + 3] = shine ? shine[i] : 0; }
    } catch (e) { console.error(`${url} could not be shown`, e); }
  }));
  const all = new THREE.DataArrayTexture(data, SIDE, SIDE, Math.max(1, list.length));
  all.colorSpace = THREE.SRGBColorSpace; all.wrapS = all.wrapT = THREE.RepeatWrapping; all.magFilter = THREE.NearestFilter; all.minFilter = THREE.LinearMipmapLinearFilter; all.generateMipmaps = true; all.anisotropy = 4; all.needsUpdate = true;
  return all;
}

/** For shapes with pictures on some of their faces. Colours and glow work as everywhere else, and tint the pictures. */
export function paperMaterial(textures) {
  const m = propMaterial(); const before = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    before(s); s.uniforms.papers = { value: textures };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wall; varying vec3 vPaper;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaper = wall.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; varying vec3 vPaper; uniform sampler2DArray papers;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float shine = vGlow; vec4 paper = texture(papers, vec3(vPaper.xy, max(0.0, floor(vPaper.z + .5))));
        if (vPaper.z > -.5) { diffuseColor.rgb *= paper.rgb; shine = max(shine, paper.a); }`)
      .replace('totalEmissiveRadiance += diffuseColor.rgb * vGlow; diffuseColor.rgb *= 1.0 - vGlow;', 'totalEmissiveRadiance += diffuseColor.rgb * shine; diffuseColor.rgb *= 1.0 - shine;');
  };
  m.customProgramCacheKey = () => 'papers'; return m;
}
