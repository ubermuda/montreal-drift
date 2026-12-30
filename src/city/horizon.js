// A second, cheap layer behind the streamed streets. Map metres until the
// camera test. No gameplay objects, texture loads or changes to tile budgets.
import * as THREE from 'three';

const CHUNK = 2000, STEP = 100;
const MAX = 8000;

export const COVERAGE_BYTES = 816 * 696 / 8;

export function horizonRange(eye, scale, see, fogFar) {
  if (fogFar < see) return see; // real fog hides even the near layer
  const lift = THREE.MathUtils.smoothstep(eye / scale, 45, 180);
  return Math.max(see, scale * (3500 + (MAX - 3500) * lift));
}

// Keep the horizon just inside the far clip plane, including in the corners
// of wide views. The sky sphere writes no depth so it needn't grow with it.
export function setHorizon(camera, scale, see, fogFar) {
  const horizon = horizonRange(camera.position.y, scale, see, fogFar);
  const far = Math.max(1200, Math.ceil(horizon / 250) * 250 + 500 * scale);
  if (far !== camera.far) { camera.far = far; camera.updateProjectionMatrix(); }
  return horizon;
}

// The terrain and every proxy share one draw per visible patch. Eight bytes
// per block: int16 x,z and uint8 height,width,depth,rotation in half turns.
export function createHorizon(root, buffer, terrain, scale) {
  const chunks = new Map();
  function patch(x,z) {
    const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK);
    const key = i * 1000 + j;
    if (!chunks.has(key)) chunks.set(key, { x: i * CHUNK, z: j * CHUNK, at: [], index: [], shade: [] });
    return chunks.get(key);
  }
  const data = new DataView(buffer);
  // Unpack the 50 m occupancy grid into a single-channel mask. A failed
  // download still allows the terrain and the authored landmarks to draw.
  const mask = new Uint8Array(COVERAGE_BYTES * 8);
  for (let k = 0; k < Math.min(COVERAGE_BYTES, data.byteLength); k++) {
    const byte = data.getUint8(k);
    for (let bit = 0; bit < 8; bit++) mask[k*8+bit] = byte & (1<<bit) ? 255 : 0;
  }
  const coverage = new THREE.DataTexture(mask,816,696,THREE.RedFormat);
  coverage.minFilter = THREE.LinearMipmapLinearFilter;
  coverage.generateMipmaps = true;
  coverage.needsUpdate = true;
  for (let i = COVERAGE_BYTES; i + 8 <= data.byteLength; i += 8) {
    const x = data.getInt16(i,true), z = data.getInt16(i+2,true);
    const height = data.getUint8(i+4), width = data.getUint8(i+5), depth = data.getUint8(i+6);
    const turn = data.getUint8(i+7) * Math.PI / 256;
    const c = Math.cos(turn), s = Math.sin(turn);
    const { at, index, shade } = patch(x,z);
    const start = at.length / 3;
    const floor = terrain(x,z);
    for (const y of [floor - 20, floor + height]) {
      for (const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]) {
        at.push(x + (u*width*c - v*depth*s)/2, y, z + (u*width*s + v*depth*c)/2);
        shade.push(1);
      }
    }
    for (let k = 0; k < 4; k++) {
      const a = start + k, b = start + (k+1)%4;
      index.push(a,b,b+4,a,b+4,a+4);
    }
    index.push(start+4,start+5,start+6,start+4,start+6,start+7);
  }

  // Match the ordinary fog at the street handoff. Distant silhouettes are
  // darker than their ground and dissolve into the same live fog colour.
  const near = { value: 0 }, far = { value: 0 };
  const material = new THREE.MeshBasicMaterial({ color: 0x271942 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { streets: near, horizon: far, roofs: { value: coverage }, cityScale: { value: scale } });
    shader.vertexShader = 'attribute float block; varying float vBlock; varying vec3 vEye, vMap;\n' + shader.vertexShader
      .replace('#include <project_vertex>', '#include <project_vertex>\nvBlock = block; vEye = mvPosition.xyz; vMap = position;');
    shader.fragmentShader = 'uniform sampler2D roofs; uniform float streets, horizon, cityScale; varying float vBlock; varying vec3 vEye, vMap;\n' + shader.fragmentShader
      .replace('#include <fog_fragment>', `
        float d = length((cityScale * vMap).xz - cameraPosition.xz);
        if (d < streets || d > horizon) discard;
        float weight = smoothstep(streets, streets + 230., d) * (1. - smoothstep(.38*horizon, horizon, d));
        vec3 n = normalize(cross(dFdx(vEye), dFdy(vEye)));
        vec2 uvRoof = (vMap.xz + vec2(32500., 23000.)) / vec2(40800.,34800.);
        float district = texture2D(roofs,uvRoof).r;
        float contrast = mix(.09 + .18 * district, .34 + n.x * .1, vBlock);
        // A few warm bands on resolvable floors. Fade them before they shimmer.
        vec2 bay = vec2(dot(vMap.xz, vec2(.87, .53)) / 5., vMap.y / 4.);
        float lit = step(.76, fract(sin(dot(floor(bay), vec2(13., 37.))) * 753.));
        lit *= (1. - smoothstep(.18,.55,fwidth(bay.y))) * step(.45, fract(bay.y));
        gl_FragColor.rgb = mix(fogColor, gl_FragColor.rgb, contrast*weight);
        gl_FragColor.rgb += vec3(.23,.14,.04) * vBlock * lit * weight;
      `);
  };
  const patches = [];
  // Cover the full elevation grid in coarse steps. Sink the ground slightly
  // below the detailed tiles so it never fights the streets at their edge.
  for (let x = -34000; x < 8000; x += CHUNK) for (let z = -24000; z < 12000; z += CHUNK) {
    const { at, index, shade } = patch(x,z);
    const stride = CHUNK / STEP + 1;
    for (let i = 0; i < stride; i++) for (let j = 0; j < stride; j++) {
      const k = at.length / 3, u = x+i*STEP, v = z+j*STEP;
      at.push(u, terrain(u,v)-3, v); shade.push(0);
      if (i*j) index.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
    }
  }
  for (const { x,z,at,index,shade } of chunks.values()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(at,3));
    geometry.setAttribute('block',new THREE.Uint8BufferAttribute(shade,1));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry,material);
    root.add(mesh);
    patches.push({ mesh, x:(x+CHUNK/2)*scale, z:(z+CHUNK/2)*scale });
  }
  return (x,z,see,horizon) => {
    near.value = see;
    far.value = horizon;
    for (const p of patches) {
      p.mesh.visible = horizon > see && Math.hypot(x-p.x,z-p.z) < horizon + (CHUNK*.71+190)*scale;
    }
  };
}
