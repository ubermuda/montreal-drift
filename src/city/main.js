import { createGraphicsDiagnostics } from './graphics-diagnostics.js';
import { bindRecovery } from './recovery.js';
import { createTouchControls } from './touch.js';
import './touch.css';
import { createMobileHud } from './mobile-hud.js';
import './mobile-hud.css';
import { bindDriveMenu } from './drive-menu.js';
import './drive-menu.css';
import { bindFullscreen } from './fullscreen.js';
import './fullscreen.css';
import { t as tr, onLanguageChange } from '../i18n.js';
// The city page. The car, its controls and its numbers come straight from the handling prototype.
// Drawn at one dot per CSS pixel and enlarged without smoothing: the chunky pixels are part of the look (?dots=2 for sharp).
// Address options: ?scale=1.2 widens the city, ?models shows the model line-up, ?x=&z=&heading= picks a start, ?fire relights the car whenever it goes out.
import { createFeedbackCapture } from './feedback-capture.js';
import { openFeedback } from './feedback.js';
import * as THREE from 'three';
import { contact, driveCar, seatCar } from './contact.js';
import { createCar, copyCar, roadKmh, STEP } from '../physics.js';
import { chaseView } from '../chase.js';
import { sizeCityView } from './view-size.js';
import { createLoop } from '../loop.js';
import { defaults } from '../params.js';
import { createInput } from '../input.js';
import { createRadio } from './radio.js';
import { bindDriveTools, addDriveIcons } from './drive-tools.js';
import { createPanel } from '../panel.js';
import { debrisSurface } from './debris.js';
import { createCar3D, createTracks, createSpray, createChunks } from './car.js';
import { createSeason } from './season.js';
import { createLiveSettings } from './live.js';
import { createSky } from './sky.js';
import { loadCity } from './city.js';
import { streamRoads } from './stream.js';
import { createCityAudio } from './audio.js';
import { createHorns } from './horns.js';
import { createSirens } from './sirens.js';
import { createTraffic, KINDS } from './traffic.js';
import { drawTraffic } from './npc.js';
import { createHeat } from './heat.js';
import { createGeysers } from './geyser.js';
import { createFire } from './fire.js';
import { createMeter } from './meter.js';
import { createMinimap } from './minimap.js';
import { setupWelcome } from './welcome.js';
import { startDrive } from './drive-arrival.js';
import { createTeleport } from './teleport.js';
import { createGps } from './gps.js';
import { createModels, propMaterial, NAMES } from './models.js';
import { BUILDINGS } from './registry.js';

const $ = (id) => document.getElementById(id);
addDriveIcons();

const query = new URLSearchParams(location.search);
// Do not combine unvalidated legacy spawn overrides with a GPS destination.
if (query.has('drive') || query.has('find')) {
  for (const key of ['x','z','heading']) query.delete(key);
}
const num = (k, fallback) => { const v = Number(query.get(k)); return query.has(k) && Number.isFinite(v) ? v : fallback; };
const params = defaults(); const settings = { cap: 0 };
const welcome = setupWelcome(query);
const reduced = query.get('graphics') === 'low';
const diagnostics = createGraphicsDiagnostics($('view'), reduced);
let renderer, recovery;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !reduced, powerPreference: reduced ? 'default' : 'high-performance' });
  renderer.shadowMap.enabled = !reduced; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
} catch (error) {
  console.warn('Could not start WebGL', error);
  welcome.unavailable();
  diagnostics.blocked();
}
const scene = new THREE.Scene(); const { update: updateSky, setView, setConditions } = createSky(scene);
const camera = new THREE.PerspectiveCamera(params.camFov, 1, 0.3, 1200);
const resize = () => {
  if (!document.hidden) sizeCityView(renderer, camera, innerWidth, innerHeight,
    num('dots', 1), query.get('graphics') === 'low', !$('panel').hidden);
};

const render = () => { renderer.info.reset(); renderer.render(scene, camera); };

if (renderer) {
  recovery = bindRecovery(renderer, resize, query, diagnostics.restored);
  diagnostics.ready(renderer);
  resize();
  if (query.has('models')) showModels(); else drive();
}

/** Every model in a row, for checking shapes. */
function showModels() {
  for (const id of ['hud', 'map', 'drive-nav', 'sources', 'panel']) $(id).hidden = true;
  resize();
  const material = propMaterial(); let x = -15;
  createModels().forEach((g, i) => { const m = new THREE.Mesh(g, material); m.position.x = x; m.rotation.y = -0.9; scene.add(m); x += 3.9; console.info(NAMES[i], g.attributes.position.count / 3, 'triangles'); });
  camera.position.set(0, 4, 19); camera.lookAt(0, 2.6, 0);
  const frame = t => { updateSky(t / 1000, camera, { x: 0, z: 0 }, renderer.getPixelRatio()); render(); };
  recovery.start({ frame, redraw: () => frame(performance.now()), pause() {} });
}

async function drive() {
  const began = performance.now();
  const scale = Math.min(3, Math.max(0.5, num('scale', 1))); let minimap;
  // Once: camera values saved for the old narrow view would spoil the new wide one. Set them aside, keep all other tuning.
  try {
    const saved = JSON.parse(localStorage.getItem('drift-tuning-v1')); const old = {};
    if (!localStorage.getItem('drift-wide-camera')) {
      for (const k of ['camDist', 'camHeight', 'camPull', 'camFov']) if (saved && k in saved) { old[k] = saved[k]; delete saved[k]; }
      if (Object.keys(old).length) { localStorage.setItem('drift-old-camera', JSON.stringify(old)); localStorage.setItem('drift-tuning-v1', JSON.stringify(saved)); }
      localStorage.setItem('drift-wide-camera', '1');
    }
  } catch { /* storage blocked */ }
  const panel = createPanel($('panel'), params, settings, true);
  const radio = createRadio(params, panel);
  $('toggle').before($('radio-open'));
  const city = await loadCity(scene, { camera, params, parkedDensity: params.parkedDensity, url: `${import.meta.env.BASE_URL}city/`, scale, from: Object.fromEntries(['x', 'z'].filter((k) => query.has(k)).map((k) => [k, num(k, 0)])), onMap: (bounds, map) => { minimap = createMinimap($('map'), { bounds, scale, labels: map.labels }); return minimap; } });
  const ready = performance.now() - began;
  const traffic = createTraffic(null, city.solids, { scale, sidewalks: city.sidewalks, bridge: city.bridge, params }); const roads = streamRoads(traffic, `${import.meta.env.BASE_URL}city/`, city.map.roads, scale);
  const context = { scene, city, traffic, params, scale, camera };
  const season = createSeason(context);
  const updateLive = createLiveSettings({ ...context, season }, panel, setConditions);
  const showTraffic = drawTraffic(scene, traffic, city, scale, params);
  const audio = createCityAudio(params);
  const sirens = createSirens(params, audio);
  const horns = createHorns(params, audio, KINDS);
  const stopHorns = () => { input.cancelHorn(); horns.reset(); };
  const body = createCar3D(); scene.add(body.group);
  const car = createCar(); const prev = createCar();
  const height = (x, z) => city.bridge.height(car.deck)(x, z);
  const tracks = createTracks(scene, height);
  const surfaces = new Map();
  const launchSurface = () => {
    if (!surfaces.has(car.deck)) surfaces.set(car.deck, debrisSurface(city.bridge,scale,car.deck));
    return surfaces.get(car.deck);
  };
  const spray = createSpray(scene,height,undefined,launchSurface);
  const chunks = createChunks(scene,height,undefined,launchSurface);
  const geysers = createGeysers(scene, city.street); const heat = createHeat(city.bridge); heat.always = query.has('fire'); const fire = createFire(scene, body, (x, z) => car.airborne ? car.elevation : height(x, z)); const meter = createMeter($('heat'));
  const speed = $('speed'), street = $('street');
  let shownSpeed = 0;
  const credit = document.createTextNode('');
  $('credit').append(credit);
  function updateCredit() {
    const attribution = city.map.attribution;
    credit.data = tr(' · Map data ' + attribution, ' · Données cartographiques ' + attribution
      .replace('OpenStreetMap contributors', 'les contributeurs d’OpenStreetMap')
      .replace('Building heights:', 'Hauteur des bâtiments :')
      .replace('Natural Resources Canada', 'Ressources naturelles Canada'));
  }
  updateCredit();
  onLanguageChange(updateCredit);

  let arriving = true; // put down somewhere new: traffic appears once its streets are here
  let jolt = 0; let joltX = 0; let joltZ = 0;
  const loop = createLoop(STEP);
  const home = { x: num('x', city.spawn.x), z: num('z', city.spawn.z), heading: num('heading', city.spawn.heading) };
  const now = {}; let spin = 0; let puff = 0; let puffs = 0; let named = 0;
  const capture = createFeedbackCapture({ canvas: renderer.domElement, render, car, scale, city });
  function place({ x, z, heading, deck }, reason = 'teleport') {
    capture.event(reason);
    stopHorns();
    const fresh = { ...createCar(), x, z, heading, deck, travel: heading, camYaw: heading };
    seatCar(fresh, city.bridge.height(deck), params.worldScale);
    copyCar(car, fresh); copyCar(prev, fresh);
    city.solids.reset(); traffic.reset(car, params.traffic); heat.reset(); fire.clear(); meter.clear();
    tracks.clear(); spray.clear(); chunks.clear(); loop.reset();
    spin = puff = puffs = jolt = joltX = joltZ = 0; named = -Infinity; arriving = false;
  }
  const jump = createTeleport({ city, roads, traffic, scale, place });
  const { resolveTeleport, teleport } = jump;
  const restart = () => {
    jump.cancel();
    place({ ...home, deck: city.bridge.spawn(home.x, home.z, home.heading) }, 'restart');
    arriving = true;
  };
  const tools = bindDriveTools($, minimap, resize);
  let feedback;
  const input = createInput({ onDevice() {}, onPress(code) {
    if (recovery.paused || diagnostics.open || radio.open || feedback?.open) return;
    if (code === 'KeyR') restart();
    tools(code);
  } });
  $('request-place').disabled = false;
  $('request-place').onclick = $('report').onclick = $('hud-report').onclick = event => {
    const shortcut = event.currentTarget === $('hud-report');
    const request = event.currentTarget === $('request-place');
    welcome.dismiss();
    $('guide').hidePopover();
    $('attribution').hidePopover();
    if (!shortcut) $('controls').focus();
    input.clear();
    horns.reset();
    feedback = openFeedback({ page: 'city', initialType: request ? 'model' : shortcut ? 'bug' : undefined, ...capture.snapshot() });
    feedback.addEventListener('close', () => { input.clear(); feedback = null; }, { once: true });
  };
  $('view').addEventListener('wheel', (e) => { e.preventDefault(); params.camDist = Math.min(20, Math.max(4, params.camDist + e.deltaY * 0.01)); panel.refresh('camDist'); }, { passive: false });
  restart();
  city.rest.then(async () => { const r = await fetch(`${import.meta.env.BASE_URL}city/overview.json`); if (r.ok) minimap.setOverview(await r.json()); }).catch((e) => console.warn('No map of the whole island', e)); // M still shows the streets nearby
  const gps = createGps({ resolveTeleport, teleport, cancelTeleport: jump.cancel, scene, scale, height: city.street, minimap, after: city.rest, credit: $('credit'), more: BUILDINGS.map(({ info }) => [info.name, 'landmark', info.x, info.z]) });

  const overlayOpen = () => recovery.paused || diagnostics.open || feedback?.open || radio.open || gps.typing || jump.moving || minimap.open ||
    !$('panel').hidden || $('guide').matches(':popover-open') || $('attribution').matches(':popover-open') ||
    $('fullscreen-help').matches(':popover-open');
  const touch = navigator.maxTouchPoints > 0 && matchMedia('(any-pointer: coarse)').matches
    ? createTouchControls({ dismiss: welcome.dismiss, blocked: overlayOpen }) : null;
  if (touch) {
    bindFullscreen($('fullscreen'), $('fullscreen-help'));
    bindDriveMenu($('drive-menu'), $('drive-nav'));
  }
  const mobileHud = touch && createMobileHud($('view'), overlayOpen);
  startDrive(query, jump, gps);
  let controls = input.read();
  const tick = () => {
    copyCar(prev, car);
    if (!car.airborne) heat.boost(car, controls, STEP, params);
    else heat.nitro = false;
    driveCar(car, controls, season.drivingParams(), height, STEP);
    traffic.step(car, STEP, params.traffic, params.worldScale, params, season.gripMultiplier);
    city.solids.move(car, prev, STEP, params.worldScale, heat.burning); heat.step(car, traffic.cars, city.solids.blow(), STEP, params);
    city.bridge.follow(car, prev);
    const [x, z] = city.keep(car.x, car.z, prev.x, prev.z);
    if (x !== car.x || z !== car.z) { car.x = x; car.z = z; car.speed *= 0.97; }
    contact(car, prev, height, STEP, params.worldScale);
    if (!!car.airborne !== !!prev.airborne) capture.event(car.airborne ? 'launch' : 'land');
    const aim = car.heading + car.slide * params.camSlide;
    // Knocked round by a crash, the view follows more slowly so it does not whip about.
    const lag = params.camLag + Math.min(1, Math.abs(car.spin) / 2) * 0.3;
    car.camYaw = lag > 0 ? aim + (car.camYaw - aim) * Math.exp(-STEP / lag) : aim;
  };

  /** Snow thrown up where the car hit something, a shake through the body, and the load off a tree. */
  function crash(hit) {
    if (hit.power > 1.5) capture.event('collision');
    const hard = Math.min(1, hit.power / 18); const yaw = car.heading + car.slide;
    for (let n = Math.round((2 + hard * 16) * params.impactSnow * season.snowCover); n > 0; n--) chunks.emit(hit.x, hit.z, hit.nx * (1 + hard * 4), hit.nz * (1 + hard * 4), 0.5);
    for (let n = Math.round((2 + hard * 14) * params.impactSnow * season.snowCover); n > 0; n--) spray.emit(hit.x, hit.z, hit.nx * (1 + hard * 3), hit.nz * (1 + hard * 3), 0.5 + hard * 0.9);
    if (hit.kind === 'tree' && hit.power > 3) for (let n = 0; n < (8 + hard * (hit.snapped ? 44 : 24)) * params.impactSnow * season.snowCover; n++) { const a = Math.random() * 7; const r = Math.random() * 1.8; chunks.emit(hit.x + Math.cos(a) * r, hit.z + Math.sin(a) * r, 0, 0, 2.6 + Math.random() * 1.6); }
    if (hit.power > 1.5 && hard * (hit.burnt ? 0.45 : 1) > jolt) { jolt = hard * (hit.burnt ? 0.45 : 1); joltX = hit.nx * Math.sin(yaw) + hit.nz * Math.cos(yaw); joltZ = hit.nx * Math.cos(yaw) - hit.nz * Math.sin(yaw); }
  }

  /** A lamp or tree lands: snow jumps up all along it. */
  function thud(f) {
    for (let n = 0; n < 26 * params.impactSnow * season.snowCover; n++) {
      const d = (0.2 + 0.8 * Math.random()) * f.tall; const x = f.x + f.dirX * d; const z = f.z + f.dirZ * d; const side = (n % 2 ? 1 : -1) * (0.6 + Math.random() * 1.6);
      spray.emit(x, z, -f.dirZ * side, f.dirX * side, 0.9 + Math.random() * 0.7); if (n % 2) chunks.emit(x, z, -f.dirZ * side, f.dirX * side, 0.3);
    }
  }

  function draw(alpha, dt, time) {
    const hit = city.solids.takeHit(); if (hit) crash(hit); for (const f of city.solids.takeFalls()) thud(f); for (const e of heat.takeEvents()) meter.tell(e); tracks.tick(time); city.moveLoose(alpha, time); showTraffic(alpha, time, car.x, car.z); jolt *= Math.exp(-dt * 7);
    for (const k in car) now[k] = prev[k] + (car[k] - prev[k]) * alpha;
    const yaw = now.heading + now.slide; const ms = (now.speed / 3.6) * params.worldScale;
    body.group.position.set(now.x, now.elevation, now.z); body.group.rotation.set(now.pitch, yaw, now.bank, 'YXZ');
    body.groundLights(!car.airborne);
    body.lean.position.y = -now.compression;
    spin -= (ms / 0.31) * dt;
    body.lean.rotation.z = -now.steer * Math.min(1, Math.abs(now.speed) / 60) * 0.045 + joltZ * jolt * 0.16 * params.impactJolt; body.lean.rotation.x = -joltX * jolt * 0.13 * params.impactJolt;
    body.wheels.forEach((w, i) => { w.rotation.x = spin; w.rotation.y = i < 2 ? Math.max(-0.6, Math.min(0.6, now.steer * 0.4 * (1 - now.engage) - now.slide)) : 0; });
    body.brake((controls.brake && car.speed > 0) || controls.drift);
    const fx = -Math.sin(yaw); const fz = -Math.cos(yaw); const tx = -Math.sin(now.travel); const tz = -Math.cos(now.travel);
    const work = Math.min(1, Math.abs(now.slide) * 1.4 + (controls.throttle && now.speed < 60 ? 0.35 : 0));
    const snow = car.airborne ? 0 : season.snowCover;
    puff += dt * params.snowSpray * snow * Math.min(1, Math.abs(ms) / 6) * (36 + work * 130); const count = Math.min(12, Math.floor(puff)); puff -= Math.floor(puff);
    const trackInk = params.trackInk * snow;
    if (!trackInk) tracks.lift();
    [-0.8, 0.8].forEach((side, i) => {
      const x = now.x - fx * 1.3 + Math.cos(yaw) * side; const z = now.z - fz * 1.3 - Math.sin(yaw) * side;
      if (trackInk && Math.abs(ms) > 0.3) tracks.add(i, x, z, -tz, tx, (0.42 + work * 0.35) * trackInk, heat.burning);
      for (let n = 0; n < count; n++) if ((puffs + n) % 2 === i) spray.emit(x, z, tx * ms * 0.35, tz * ms * 0.35, 0.4 + work * 0.9);
      if (Math.random() < dt * Math.min(1, Math.abs(ms) / 12) * (5 + work * 45) * params.snowSpray * snow) chunks.emit(x, z, tx * ms * 0.45, tz * ms * 0.45);
    });
    fire.update(dt, time, heat.burning, heat.level, now.x, now.z, yaw, tx * ms, tz * ms, heat.nitro); meter.update(heat.shown(params), heat.burning, time, heat.nitro);
    geysers.update(dt, time, city.solids.hurt, now.x, now.z, spray.emit);
    puffs += count; spray.update(dt); chunks.update(dt); spray.mat.uniforms.h.value = (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    const kmh = roadKmh(now, params.worldScale, scale);
    const { dist, height: eyeHeight } = chaseView(params, now.speed, kmh);
    const eyeX = now.x + Math.sin(now.camYaw) * dist, eyeZ = now.z + Math.cos(now.camYaw) * dist;
    const rise = Math.max(height(eyeX, eyeZ), now.elevation - 1.5) - now.elevation;
    camera.position.set(eyeX, now.elevation + rise + eyeHeight, eyeZ);
    camera.rotation.set(-0.06 - Math.atan2(rise, dist), now.camYaw, 0, 'YXZ');
    const wide = params.camFov + 9 * fire.jet; if (camera.fov !== wide) { camera.fov = wide; camera.updateProjectionMatrix(); }
    setView(params.view, camera); city.update(camera.position.x, camera.position.z, params.view, car.x, car.z); updateSky(time, camera, now, renderer.getPixelRatio()); render();
    gps.update(now.x, now.z, yaw, dt, time);
    minimap.update(now.x, now.z, yaw);
    mobileHud?.update(kmh, time);
    const rounded = Math.round(kmh);
    if (rounded !== shownSpeed) { shownSpeed = rounded; speed.textContent = rounded; }
    if (time - named > 0.25) {
      named = time;
      const name = city.solids.street(now.x, now.z);
      if (street.textContent !== (name ?? '')) {
        street.textContent = name ?? '';
        street.setAttribute('aria-label', name ?? '');
      }
      minimap.street(name);
    }
  }

  let last = performance.now(); let due = last; let times = []; let shown = last;
  const frame = (t) => {
    if (settings.cap) {
      const gap = 1000 / settings.cap; if (t < due - 2) return; // 2 ms of slack for display timing
      due = Math.max(due + gap, t - gap);
    } else due = t;
    const dt = Math.max(0, (t - last) / 1000); last = t; if (dt > 0) times.push(dt * 1000);
    roads.update(car.x, car.z); const here = city.ready(car.x, car.z); if (arriving && here && roads.ready(car.x, car.z, 400)) { arriving = false; traffic.reset(car, params.traffic); }
    radio.syncVolume();
    const run = diagnostics.open || feedback?.open || radio.open || gps.typing || jump.moving || !here ? 0 : dt; // Pause for modal controls, teleport and map loading.
    updateLive(car, Math.min(run, 0.1));
    controls = input.read();
    touch?.apply(controls, dt);
    if (controls.throttle || controls.brake || controls.steer || controls.drift) welcome.dismiss();
    draw(loop.advance(run, tick), Math.min(run, 0.1), t / 1000);
    diagnostics.sample(dt, city.stats.loaded, params.view, gps.typing, radio.open);
    if (run > 0 && dt < .5 && !document.hidden && document.hasFocus()) {
      capture.sample(car, controls, scale, heat.burning);
      horns.update(controls.horn, car, traffic, Math.min(run, .1));
    } else stopHorns();
    const unit = traffic.responding;
    sirens(unit, unit && KINDS[unit.kind].name, car, run > 0);
    if (t - shown > 500 && times.length) {
      const { calls, triangles } = renderer.info.render;
      $('perf').textContent = `${Math.round((times.length * 1000) / times.reduce((a, b) => a + b, 0))} ${tr('fps  worst frame','ips  image la plus lente')} ${Math.max(...times).toFixed(0)} ms\n${calls} ${tr('draws','appels de rendu')}  ${(triangles / 1000).toFixed(0)}k triangles  ${city.stats.loaded}/${city.stats.total} ${tr('tiles','tuiles')}`;
      times = []; shown = t;
    }
  };
  recovery.start({
    frame,
    pause(lost) {
      input.clear();
      touch?.clear();
      horns.reset();
      sirens(null, null, car, false);
      if (lost) radio.pause();
    },
    resetClock() {
      input.clear();
      touch?.clear();
      loop.reset();
      copyCar(prev, car);
      last = due = shown = performance.now();
      times = [];
    },
    redraw() { draw(1, 0, performance.now() / 1000); },
  });
  if (query.has('measure')) window.__city = { touch, resolveTeleport, teleport, season, fire, heat, traffic, params, car, prev, city, renderer, scene, camera, render, frame, ready, draw: (time) => draw(1, 0, time), stop: () => renderer.setAnimationLoop(null) };
}
