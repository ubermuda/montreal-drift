import { t as tr } from './i18n.js';
import * as THREE from 'three';
import { createCar, copyCar, roadKmh, step, keepInside, STEP } from './physics.js';
import { chaseView } from './chase.js';
import { createLoop } from './loop.js';
import { defaults } from './params.js';
import { createInput } from './input.js';
import { createPanel } from './panel.js';
import { createWorld, createCarMesh, createTracks, createSpray, HALF, START } from './world.js';

const $ = (id) => document.getElementById(id);
const params = defaults();
const settings = { cap: 0 };

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const { scene, update: updateWorld } = createWorld(renderer);
const camera = new THREE.PerspectiveCamera(params.camFov, 1, 0.3, 1200);
const mesh = createCarMesh(); scene.add(mesh.group);
const tracks = createTracks(scene); const spray = createSpray(scene);

const resize = () => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // In a narrow window, centre the car in the space the sliders leave free.
  const shift = !$('panel').hidden && innerWidth >= 480 && innerWidth < 1100 ? 151 : 0;
  camera.setViewOffset(innerWidth, innerHeight, shift, 0, innerWidth, innerHeight);
};
addEventListener('resize', resize); resize();

// --- Tuning panel, prompts, keys
const panel = createPanel($('panel'), params, settings);
const togglePanel = () => {
  const open = $('panel').hidden; $('panel').hidden = !open;
  $('toggle').textContent = open ? tr('Hide sliders (T)', 'Masquer les réglages (T)') : tr('Show sliders (T)', 'Afficher les réglages (T)');
  $('toggle').setAttribute('aria-expanded', String(open)); $('toggle').blur(); resize();
};
$('toggle').onclick = togglePanel;
if (innerWidth < 480) togglePanel(); // phones only: half a laptop screen still needs the sliders

const PROMPTS = {
  keyboard: [['W', tr('drive', 'accélérer')], ['S', tr('brake', 'freiner')], ['A D', tr('steer', 'tourner')], [tr('Space', 'Espace'), tr('+ turn: drift', '+ virage pour déraper')], ['R', tr('restart', 'recommencer')], ['T', tr('sliders', 'réglages')]],
  gamepad: [['RT', tr('drive', 'accélérer')], ['LT', tr('brake', 'freiner')], [tr('Left stick', 'Manche gauche'), tr('steer', 'tourner')], ['A', tr('drift', 'déraper')], ['Y', tr('restart', 'recommencer')]],
};
const showPrompts = (device) => {
  $('keys').replaceChildren(...PROMPTS[device].map(([k, t]) => {
    const s = document.createElement('span'); const b = document.createElement('kbd'); b.textContent = k; s.append(b, t); return s;
  }));
};
showPrompts('keyboard');

const restart = () => {
  for (const s of [car, prev]) copyCar(s, { ...createCar(), ...START, camYaw: 0 });
  tracks.lift(); loop.reset();
};
const input = createInput({
  onDevice: showPrompts,
  onPress: (code) => { if (code === 'KeyR') restart(); if (code === 'KeyT') togglePanel(); },
});
$('view').addEventListener('wheel', (e) => {
  e.preventDefault();
  params.camDist = Math.min(20, Math.max(4, params.camDist + e.deltaY * 0.01)); panel.refresh('camDist');
}, { passive: false });

// --- Simulation: the camera turns inside the fixed step too, so its lag is the same at any fps
const car = createCar(); const prev = createCar(); const loop = createLoop(STEP);
restart();

let controls = input.read();
const tick = () => {
  copyCar(prev, car);
  step(car, controls, params);
  keepInside(car, HALF - 4);
  const aim = car.heading + car.slide * params.camSlide;
  car.camYaw = params.camLag > 0 ? aim + (car.camYaw - aim) * Math.exp(-STEP / params.camLag) : aim;
};

// --- Drawing
const mix = (a, b, t) => a + (b - a) * t;
const now = {}; let spin = 0; let lastSpeed = 0; let pitch = 0; let puff = 0; let puffs = 0;
function draw(alpha, dt, time) {
  for (const k in car) now[k] = mix(prev[k], car[k], alpha);
  const yaw = now.heading + now.slide; const ms = (now.speed / 3.6) * params.worldScale;

  mesh.group.position.set(now.x, 0, now.z); mesh.group.rotation.y = yaw;
  const gain = dt > 0 ? (now.speed - lastSpeed) / dt : 0; lastSpeed = now.speed;
  pitch += (Math.max(-0.05, Math.min(0.03, gain * 0.0006)) - pitch) * (1 - Math.exp(-dt / 0.12));
  mesh.lean.rotation.set(pitch, 0, -now.steer * Math.min(1, Math.abs(now.speed) / 60) * 0.045);
  spin -= (ms / 0.31) * dt;
  mesh.wheels.forEach((w, i) => {
    w.rotation.x = spin;
    // Front wheels point where the car is going, like opposite lock.
    w.rotation.y = i < 2 ? Math.max(-0.6, Math.min(0.6, now.steer * 0.4 * (1 - now.engage) - now.slide)) : 0;
  });
  mesh.tail.color.setHex((controls.brake && car.speed > 0) || controls.drift ? 0xff7060 : 0xd02838);

  // Rear wheels, tracks and snow spray.
  const fx = -Math.sin(yaw); const fz = -Math.cos(yaw); const rx = Math.cos(yaw); const rz = -Math.sin(yaw);
  const tx = -Math.sin(now.travel); const tz = -Math.cos(now.travel);
  const work = Math.min(1, Math.abs(now.slide) * 1.4 + (controls.throttle && now.speed < 60 ? 0.35 : 0));
  puff += dt * params.snowSpray * Math.min(1, Math.abs(ms) / 6) * (18 + work * 150);
  const count = Math.min(12, Math.floor(puff)); puff -= Math.floor(puff);
  if (!params.trackInk) tracks.lift();
  [-0.8, 0.8].forEach((side, i) => {
    const x = now.x - fx * 1.3 + rx * side; const z = now.z - fz * 1.3 + rz * side;
    if (params.trackInk && Math.abs(ms) > 0.3) tracks.add(i, x, z, -tz, tx, (0.28 + work * 0.35) * params.trackInk);
    for (let n = 0; n < count; n++) if ((puffs + n) % 2 === i) spray.emit(x, z, tx * ms * 0.35, tz * ms * 0.35, 0.5 + work * 0.8);
  });
  puffs += count;
  spray.update(dt); spray.mat.uniforms.h.value = (renderer.domElement.height * 0.5) / Math.tan((params.camFov * Math.PI) / 360);

  // Chase camera.
  const kmh = roadKmh(now, params.worldScale);
  const { dist, height: eyeHeight } = chaseView(params, now.speed, kmh);
  camera.position.set(now.x + Math.sin(now.camYaw) * dist, eyeHeight, now.z + Math.cos(now.camYaw) * dist);
  camera.rotation.set(-0.06, now.camYaw, 0, 'YXZ');
  if (camera.fov !== params.camFov) { camera.fov = params.camFov; camera.updateProjectionMatrix(); }
  updateWorld(time, camera, now, renderer.getPixelRatio());
  renderer.render(scene, camera);

  $('speed').textContent = Math.round(kmh);
  $('slide').textContent = `${Math.round(Math.abs(((yaw - now.travel) * 180) / Math.PI))}°`;
  $('turn').textContent = `${Math.round(Math.abs((now.yawRate * 180) / Math.PI))}°/s`;
}

// --- Frame loop with optional cap and an honest fps readout
let last = performance.now(); let due = last; let times = []; let shown = last;
renderer.setAnimationLoop((t) => {
  if (settings.cap) {
    const gap = 1000 / settings.cap;
    if (t < due - 2) return; // 2 ms of slack for display timing
    due = Math.max(due + gap, t - gap);
  } else due = t;
  const dt = Math.max(0, (t - last) / 1000); last = t;
  if (dt > 0) times.push(dt * 1000);

  controls = input.read();
  const alpha = loop.advance(dt, tick);
  draw(alpha, Math.min(dt, 0.1), t / 1000);

  if (t - shown > 500 && times.length) {
    const sum = times.reduce((a, b) => a + b, 0);
    const { calls, triangles } = renderer.info.render;
    $('perf').textContent = `${Math.round((times.length * 1000) / sum)} ${tr('fps  worst frame','ips  image la plus lente')} ${Math.max(...times).toFixed(0)} ms\n${calls} ${tr('draws','appels de rendu')}  ${(triangles / 1000).toFixed(0)}k triangles`;
    times = []; shown = t;
  }
});

if (import.meta.env.DEV) window.__drift = { car, params, settings };
