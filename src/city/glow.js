// Light without real lights: star-shaped halos in the air and flat pools on the snow. All are
// single quads that add to the picture, so there is no full-screen glow pass to pay for.
import * as THREE from 'three';

/** How far you can see, in metres. Shared by every glow, so that they fade with the haze. Set in sky.js. */
export const SEE = { value: 480 };
// Reflected light is much less visible under a bright sky. Leave signal lenses
// and emergency beacons at full strength, even in direct sunlight.
export const ROAD_GLOW = { value: 1 };

const quad = new THREE.PlaneGeometry(2, 2);
const place = new THREE.Matrix4(); const colour = new THREE.Color();

/** Halos always face the camera. They stay small close up, where they would cover the screen, and fade with the fog. */
export const haloMaterial = (brightness = ROAD_GLOW) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { see: SEE, brightness },
  vertexShader: `uniform float see, brightness; varying vec2 q; varying vec3 c; varying float a;
    void main(){ q = position.xy; c = instanceColor * brightness; float size = instanceMatrix[0][0];
      vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float d = length(mv.xyz);
      a = smoothstep(see * .96, see * .33, d); mv.xyz *= 1.0 - .5 / max(d, 1.0);
      mv.xy += position.xy * size * clamp(d / 16.0, .35, 1.0) * (1.0 + smoothstep(60.0, 300.0, d) * .8);
      gl_Position = projectionMatrix * mv; if (a < .01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
  fragmentShader: `varying vec2 q; varying vec3 c; varying float a;
    void main(){ vec2 p = abs(q); float d = length(q), s = max(0.0, 1.0 - d);
      float ray = max(0.0, 1.0 - p.x * 26.0) * max(0.0, 1.0 - p.y) + max(0.0, 1.0 - p.y * 26.0) * max(0.0, 1.0 - p.x * 1.5);
      float v = s * s * s * .55 + pow(s, 12.0) * .9 + ray * .28 * s;
      gl_FragColor = vec4(c * v * a, 1.0); }`,
});

/** list: [{ x, y, z, size, hex }] */
export function createHalos(list, material) {
  const mesh = new THREE.InstancedMesh(quad, material, list.length);
  list.forEach((h, i) => { mesh.setMatrixAt(i, place.makeScale(h.size, h.size, h.size).setPosition(h.x, h.y, h.z)); mesh.setColorAt(i, colour.setHex(h.hex, THREE.LinearSRGBColorSpace)); });
  mesh.computeBoundingSphere(); mesh.renderOrder = 2; return mesh;
}

/** A pool of light in three flat steps, so it looks cut out like everything else. */
export const poolMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { see: SEE, brightness: ROAD_GLOW },
  vertexShader: `uniform float see, brightness; varying vec2 q; varying float far; void main(){ q = position.xz; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    far = brightness * smoothstep(min(280.0, see * .58), 60.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec2 q; varying float far; void main(){ float d = length(q), w = fwidth(d) + .012;
    float v = smoothstep(1.0 + w, 1.0 - w, d) * .3 + smoothstep(.68 + w, .68 - w, d) * .32 + smoothstep(.36 + w, .36 - w, d) * .38;
    gl_FragColor = vec4(vec3(.42, .23, .10) * v * (1.0 - .35 * d) * far, 1.0); }`,
});

/** One soft patch of light lying on the ground or standing upright, for the car. */
export function createPatch(hex, w, h, falloff = 2) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { c: { value: new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace) }, power: { value: 1 } },
    vertexShader: 'varying vec2 q; void main(){ q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 q; uniform vec3 c; uniform float power; void main(){ gl_FragColor = vec4(c * pow(max(0.0, 1.0 - length(q)), ${falloff.toFixed(1)}) * power, 1.0); }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.renderOrder = 1; return mesh;
}
