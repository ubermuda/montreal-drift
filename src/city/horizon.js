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

// Both the street tiles and the simplified skyline approach the same
// colours in their overlap. Clear air only reaches solid fog at the horizon.
const sceneryShader = /* glsl */`
  uniform float streets, horizon, cityScale, distantSnow, winterDusk;
  uniform sampler2D roofs;

  vec3 scenery(vec3 p, vec3 n, float d, float block, vec3 air) {
    float day = smoothstep(.42, .86, air.g);
    vec2 uvRoof = (p.xz + vec2(32500., 23000.)) / vec2(40800.,34800.);
    float district = texture2D(roofs,uvRoof).r;
    vec3 snow = mix(vec3(.47,.43,.66), vec3(.85,.87,.95), day);
    snow -= winterDusk * vec3(.012,.006,.044);
    vec3 grass = mix(vec3(.18,.25,.32), vec3(.36,.58,.41), day);
    vec3 park = mix(grass, snow, distantSnow);
    vec3 stone = mix(vec3(.18,.14,.31), vec3(.39,.41,.52), day);
    stone += winterDusk * vec3(.064,.051,.063);
    vec3 roof = mix(stone + .09, snow, distantSnow*.7);
    // Elevation is constant across a flat roof and shared by both layers.
    roof += winterDusk * (.024 + .034 * sin(p.y*.8));
    // Continue the faceted snow/grass treatment at neighbourhood scale.
    // Use map coordinates so the facets stay put when the camera moves.
    vec2 q = vec2(p.x + p.z*.5, p.z*.866) / 28.;
    vec2 cell = floor(q) + step(fract(q).x, fract(q).y) * .5;
    float facet = fract(sin(dot(cell, vec2(13.,37.))) * 753.) - .5;
    vec3 land = mix(park, stone, .66*district) + facet*.075*(1. - smoothstep(600.,1800.,d));
    vec3 building = mix(stone + n.x*.085, roof, step(.55, abs(n.y)));

    // Keep floors aligned while both meshes are present. Fade window
    // patterns before they become sub-pixel, and dim them during the day.
    vec2 bay = vec2(dot(p.xz, vec2(.87,.53)) / 5., p.y / 4.);
    float lit = step(.76, fract(sin(dot(floor(bay), vec2(13.,37.))) * 753.));
    lit *= (1. - smoothstep(.18,.55,fwidth(bay.y))) * step(.45, fract(bay.y));
    vec3 pane = mix(vec3(.48,.31,.13),vec3(-.12,-.105,-.07),day);
    pane += winterDusk * vec3(.16,.11,.04);
    building += pane * lit * (1. - abs(n.y));
    float contrast = .55 * (1. - smoothstep(0.,horizon,d)) / (1. + .0004 * max(0.,d-streets));
    return mix(air, mix(land,building,block), contrast);
  }
`;

// Three's Lambert shader already supplies the camera-relative position for
// both static tiles and instanced trees. Use horizontal range like tile culling.
// Retain normal short-range fog in bad weather or when no backdrop is visible.
export function blendScenery(material, uniforms, tiled = false) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = shader => {
    compile(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = sceneryShader + shader.fragmentShader.replace('#include <fog_fragment>', `
      if (horizon <= streets) {
        #include <fog_fragment>
      } else {
        vec3 delta = -vViewPosition * mat3(viewMatrix);
        float d = length(delta.xz);
        float mist = .45 * smoothstep(fogNear, streets*.8, d);
        ${tiled ? `
        // Reduce lavender on snow and lift shaded walls over the same
        // distance as the mist. Exclude emissive panes from shadow lift.
        float snow = kind < 15.5 ? step(.5,kind)*step(kind,4.5) : step(.55,abs(n.y));
        gl_FragColor.rgb -= winterDusk * snow * vec3(.018,.01,.05);
        float windowLight = clamp(lights.r, 0., 1.);
        float shade = 1. - smoothstep(.15,.55,gl_FragColor.g);
        gl_FragColor.rgb += winterDusk * mist * shade * (1. - windowLight) * .1;
        mist *= 1. - .2 * winterDusk * windowLight;` : ''}
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mist);
        if (d > streets*.55) {
          vec3 p = (delta + cameraPosition) / cityScale;
          vec3 distant = scenery(p, normal * mat3(viewMatrix), d, ${tiled ? 'step(15.5,kind)' : '0.'}, fogColor);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, distant, smoothstep(streets*.55, streets, d));
        }
      }
    `);
  };
  material.customProgramCacheKey = () => 'aerial-' + tiled + '-' + key;
  return material;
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
  coverage.magFilter = THREE.LinearFilter;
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

  const near = { value: 0 }, far = { value: 0 };
  const uniforms = { streets: near, horizon: far, roofs: { value: coverage },
    cityScale: { value: scale }, distantSnow: { value: 1 }, winterDusk: { value: 1 } };
  const material = new THREE.MeshBasicMaterial();
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'attribute float block; varying float vBlock; varying vec3 vMap;\n' + shader.vertexShader
      .replace('#include <project_vertex>', '#include <project_vertex>\nvBlock = block; vMap = position;');
    shader.fragmentShader = sceneryShader + 'varying float vBlock; varying vec3 vMap;\n' + shader.fragmentShader
      .replace('#include <fog_fragment>', `
        float d = length((cityScale * vMap).xz - cameraPosition.xz);
        if (d < streets || d > horizon) discard;
        vec3 n = normalize(cross(dFdx(vMap), dFdy(vMap)));
        gl_FragColor.rgb = scenery(vMap, n, d, vBlock, fogColor);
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
  const update = (x,z,see,horizon,params) => {
    uniforms.winterDusk.value = Number(!params?.sunny && !params?.liveTime && !params?.liveWeather);
    near.value = see;
    far.value = horizon;
    for (const p of patches) {
      p.mesh.visible = horizon > see && Math.hypot(x-p.x,z-p.z) < horizon + (CHUNK*.71+190)*scale;
    }
  };
  update.uniforms = uniforms;
  return update;
}
