// Winter dusk: sky, clouds, lights, fog and falling snow for the city page.
import * as THREE from 'three';
import { SEE } from './glow.js';

const SUN = new THREE.Vector3(-0.74, 0.62, 0.42).normalize(); // the glow is in the west-south-west

export function createSky(scene) {
  scene.fog = new THREE.Fog(0x7d4a8e, 50, 480);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: 0 }, sun: { value: new THREE.Vector2(SUN.x, SUN.z).normalize() } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform float t; uniform vec2 sun;
      float hash(vec2 p){ p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
      void main(){
        vec3 n = normalize(d); float h = n.y, west = dot(normalize(n.xz + 1e-5), sun) * .5 + .5;
        float lift = mix(.75, 1.25, west); // the warm band stands taller in the west
        vec3 c = mix(mix(vec3(.86,.42,.52), vec3(1.0,.64,.44), west), vec3(.77,.35,.58), smoothstep(-.01, .09 * lift, h));
        c = mix(c, vec3(.37,.21,.50), smoothstep(.05 * lift, .24 * lift, h));
        c = mix(c, vec3(.17,.13,.38), smoothstep(.18, .46, h));
        c = mix(c, vec3(.09,.08,.26), smoothstep(.4, .85, h));
        // Soft streaks of cloud, stretched flat towards the horizon.
        vec2 q = n.xz / (max(h, 0.0) + .22) * vec2(1.3, 2.6) + t * .004;
        float cloud = noise(q) * .55 + noise(q * 2.1 + 7.0) * .3 + noise(q * 4.3 + 3.0) * .15;
        c += vec3(.13, .07, .15) * smoothstep(.45, .8, cloud) * smoothstep(.02, .2, h) * (1.0 - .5 * h);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  scene.add(new THREE.HemisphereLight(0x9ba0ee, 0x8a6496, 2.1));
  const sun = new THREE.DirectionalLight(0xffa39a, 1.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 90 }); scene.add(sun, sun.target);

  // One flake in eight is a four-point sparkle, the rest are little squares.
  const N = 1700; const pos = Float32Array.from({ length: N * 3 }, () => Math.random() * 60);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() }, px: { value: 1 } },
    vertexShader: `uniform float t, px; uniform vec3 eye; varying float star, a;
      void main(){
        vec3 p = position + vec3(sin(t*.7 + position.y)*.6, -t*2.2, t*.5);
        p = mod(p - eye + 30.0, 60.0) - 30.0 + eye;
        vec4 mv = viewMatrix * vec4(p, 1.0); float seed = fract(position.x * 7.31);
        star = step(.875, seed); a = mix(.8, .35 + .65 * abs(sin(t * 3.0 + position.z * 9.0)), star);
        gl_PointSize = clamp(px * mix(38.0, 110.0, star) / -mv.z, mix(1.5, 5.0, star) * px, mix(4.0, 11.0, star) * px); gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float star, a; void main(){ vec2 p = abs(gl_PointCoord - .5) * 2.0;
      if (star > .5 && p.x * p.y > .035) discard; gl_FragColor = vec4(1.0, .96, 1.0, a); }`,
  });
  const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), mat); snow.frustumCulled = false; scene.add(snow);
  // Under everything, so the edge of the map fades into fog instead of ending.
  const under = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2).translate(0, -0.08, 0), new THREE.MeshLambertMaterial({ color: new THREE.Color(0.6, 0.58, 0.8), polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 8 }));
  scene.add(under);
  /** see: metres until the haze is closed. */
  const setView = (see, camera) => {
    if (SEE.value === see) return;
    SEE.value = see; scene.fog.near = see * 0.104; scene.fog.far = see; camera.far = Math.max(1200, see + 250); camera.updateProjectionMatrix();
  };
  const update = (time, camera, car, ratio) => {
    sky.position.copy(camera.position); sky.material.uniforms.t.value = time; mat.uniforms.t.value = time; mat.uniforms.eye.value.copy(camera.position); mat.uniforms.px.value = ratio;
    sun.target.position.set(car.x, car.elevation ?? 0, car.z); sun.position.set(car.x, car.elevation ?? 0, car.z).addScaledVector(SUN, 48);
  };
  return { update, setView };
}
