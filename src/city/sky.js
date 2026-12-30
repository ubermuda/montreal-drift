// Winter dusk: sky, clouds, lights, fog and falling snow for the city page.
import * as THREE from 'three';
import { ROAD_GLOW, SEE } from './glow.js';

const SUN = new THREE.Vector3(-0.74, 0.62, 0.42).normalize(); // the glow is in the west-south-west

export function createSky(scene) {
  const direction = SUN.clone();
  scene.fog = new THREE.Fog(0x7d4a8e, 50, 480);
  const horizon = new THREE.Color().copyLinearToSRGB(scene.fog.color);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: 0 }, sun: { value: new THREE.Vector2(SUN.x, SUN.z).normalize() },
      horizon: { value: horizon }, day: { value: 0 }, night: { value: 0 }, cover: { value: 0 }, altitude: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform float t, day, night, cover, altitude; uniform vec2 sun; uniform vec3 horizon;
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
        c = mix(c, mix(vec3(.91,.89,.88), vec3(.23,.53,.88), smoothstep(.0,.72,h)), day);
        c = mix(c, mix(vec3(.26,.19,.37), vec3(.035,.04,.14), smoothstep(.0,.45,h)), night);
        float disk = dot(n, vec3(sun.x,0.,sun.y)*sqrt(max(0.,1.-altitude*altitude)) + vec3(0.,altitude,0.));
        c += vec3(1.,.8,.52) * day * (smoothstep(.9996,.99995,disk) + .26*pow(max(0.,disk),48.));
        // Soft streaks of cloud, stretched flat towards the horizon.
        vec2 q = n.xz / (max(h, 0.0) + .22) * vec2(1.3, 2.6) + t * .004;
        float cloud = noise(q) * .55 + noise(q * 2.1 + 7.0) * .3 + noise(q * 4.3 + 3.0) * .15;
        c += vec3(.13, .07, .15) * smoothstep(.45, .8, cloud) * smoothstep(.02, .2, h) * (1.0 - .5 * h);
        vec3 grey = mix(vec3(.53,.44,.6), vec3(.73,.77,.83), day);
        c = mix(c, mix(grey,vec3(.19,.17,.29),night) * (.7 + .45*cloud), .83*cover);
        // Carry the weather tint up from the distant terrain, even offshore.
        gl_FragColor = vec4(mix(horizon, c, smoothstep(-.015, .075, h)), 1.0);
      }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  const ambient = new THREE.HemisphereLight(0x9ba0ee, 0x8a6496, 2.1); scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffa39a, 1.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 90 }); scene.add(sun, sun.target);

  // One flake in eight is a four-point sparkle, the rest are little squares.
  const N = 1700; const pos = Float32Array.from({ length: N * 3 }, () => Math.random() * 60);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() }, px: { value: 1 }, rain: { value: 0 } },
    vertexShader: `uniform float t, px, rain; uniform vec3 eye; varying float star, a;
      void main(){
        // Atmospheric particles arrive at terminal velocity, in metres per second.
        float seed = fract(position.x * 7.31);
        float fall = mix(mix(.5,1.5,seed),mix(4.,9.,seed),rain);
        vec3 p = position + vec3(sin(t*.7 + position.y)*.6, -t*fall, t*.5);
        p = mod(p - eye + 30.0, 60.0) - 30.0 + eye;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        star = step(.875, seed); a = mix(.8, .35 + .65 * abs(sin(t * 3.0 + position.z * 9.0)), star);
        gl_PointSize = clamp(px * mix(38.0, 110.0, star) / -mv.z, mix(1.5, 5.0, star) * px, mix(4.0, 11.0, star) * px);
        if (rain > .5) gl_PointSize = clamp(px * 120. / -mv.z, 4.*px, 12.*px);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float rain; varying float star, a; void main(){ vec2 p = abs(gl_PointCoord - .5) * 2.0;
      if (rain > .5) {
        if (p.x > .22) discard;
        gl_FragColor = vec4(.7,.82,1.,.45); return;
      }
      if (star > .5 && p.x * p.y > .035) discard; gl_FragColor = vec4(1.0, .96, 1.0, a); }`,
  });
  const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), mat); snow.frustumCulled = false; scene.add(snow);
  // Under everything, so the edge of the map fades into fog instead of ending.
  const under = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2).translate(0, -0.08, 0), new THREE.MeshLambertMaterial({ color: new THREE.Color(0.6, 0.58, 0.8), polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 8 }));
  scene.add(under);
  let visibility = 1;
  function setConditions(position, weather) {
    const { cloud = 0, rain = false, density = 1, fog = false } = weather ?? {};
    const u = sky.material.uniforms;
    const day = position ? THREE.MathUtils.smoothstep(position.y, -0.02, 0.22) : 0;
    const night = position ? 1 - THREE.MathUtils.smoothstep(position.y, -0.18, -0.01) : 0;
    ROAD_GLOW.value = 1 - day * (.94 - .36 * cloud);
    direction.copy(position ?? SUN);
    u.sun.value.set(direction.x, direction.z).normalize();
    u.altitude.value = direction.y; u.day.value = day; u.night.value = night; u.cover.value = cloud;
    // Keep a little cool fill on the streets at night, with shadows cast from above ground.
    direction.y = Math.max(.14, direction.y); direction.normalize();
    sun.color.setHex(0xffa39a).lerp(new THREE.Color(0xfff3df), day).lerp(new THREE.Color(0x9aafff), night);
    sun.intensity = (1.5 + day - 1.22 * night) * (1 - .84 * cloud);
    ambient.color.setHex(0x9ba0ee).lerp(new THREE.Color(0xd9eaff), day).lerp(new THREE.Color(0x8388ce), night);
    ambient.intensity = 2.1 + .36 * day - .86 * night;
    scene.fog.color.setHex(0x7d4a8e).lerp(new THREE.Color(0xc4d7e7), day).lerp(new THREE.Color(0x241e49), night);
    horizon.copyLinearToSRGB(scene.fog.color);
    visibility = fog ? .38 : 1;
    scene.fog.far = SEE.value * visibility;
    snow.visible = density > 0; snow.geometry.setDrawRange(0, Math.round(N * density));
    mat.uniforms.rain.value = Number(rain);
  }
  /** see: metres until the haze is closed. */
  const setView = (see, camera) => {
    if (SEE.value === see) return;
    SEE.value = see; scene.fog.near = see * 0.104; scene.fog.far = see * visibility; camera.far = Math.max(1200, see + 250); camera.updateProjectionMatrix();
  };
  const update = (time, camera, car, ratio) => {
    sky.position.copy(camera.position); sky.material.uniforms.t.value = time; mat.uniforms.t.value = time; mat.uniforms.eye.value.copy(camera.position); mat.uniforms.px.value = ratio;
    sun.target.position.set(car.x, car.elevation ?? 0, car.z); sun.position.set(car.x, car.elevation ?? 0, car.z).addScaledVector(direction, 48);
  };
  return { update, setView, setConditions };
}
