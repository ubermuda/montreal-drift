// One building of buildings/ in its real street: /preview.html?building=its-folder. Saving model.js shows the change at once.
import * as THREE from 'three';
import { loadCity } from './city.js';
import { createSky } from './sky.js';
import { toWorld } from './plain.js';
import { BUILDINGS } from './registry.js';

const $ = (id) => document.getElementById(id); const query = new URLSearchParams(location.search);
const chosen = BUILDINGS.find((b) => b.slug === query.get('building')) ?? BUILDINGS[0]; const plain = query.has('plain'); const SEE = 480;
const go = (changes) => { for (const [k, v] of Object.entries(changes)) if (v === null) query.delete(k); else query.set(k, v); location.search = query; };

for (const b of BUILDINGS) $('pick').append(new Option(b.info.name, b.slug, false, b === chosen));
$('pick').onchange = (e) => go({ building: e.target.value });
$('plain').setAttribute('aria-pressed', String(plain)); $('plain').onclick = () => go({ plain: plain ? null : '' });
if (!chosen) $('facts').textContent = 'There are no buildings yet. Make one with npm run new.'; else show(chosen);

async function show({ slug, info }) {
  const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); const { update: sky, setView } = createSky(scene); const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 1200);
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
  const size = Math.max(info.height, ...info.outlines.flat(2).map(Math.abs)); const front = Math.max(...info.outlines[0].map((p) => p[0]));

  // Where the camera is, kept while the page reloads after a change.
  const start = { turn: 0.6, tilt: 0.35, far: 12 + size * 2.4 }; const key = `preview-${slug}`; let at = start; try { at = { ...start, ...JSON.parse(sessionStorage.getItem(key)) }; } catch { /* a fresh start */ }
  let street = false; let held = null; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keep = () => { try { sessionStorage.setItem(key, JSON.stringify(at)); } catch { /* storage blocked */ } };
  $('view').onpointerdown = (e) => { held = [e.clientX, e.clientY]; $('view').setPointerCapture(e.pointerId); }; $('view').onpointerup = $('view').onpointercancel = () => { held = null; keep(); };
  $('view').onpointermove = (e) => { if (!held) return; at.turn += (e.clientX - held[0]) * 0.006; at.tilt = Math.min(1.45, Math.max(0.02, at.tilt + (e.clientY - held[1]) * 0.005)); held = [e.clientX, e.clientY]; };
  $('view').addEventListener('wheel', (e) => { e.preventDefault(); at.far = Math.min(260, Math.max(6, at.far * Math.exp(e.deltaY * 0.001))); keep(); }, { passive: false });
  $('street').onclick = () => { street = !street; $('street').setAttribute('aria-pressed', String(street)); };

  const [sx, sz] = toWorld(info, [front + 14, 0]); // in front of it, looking at it
  // Online, the city is the front page (tools/site.sh).
  $('drive').href = `${import.meta.env.BASE_URL}${import.meta.env.DEV ? 'city.html' : ''}?x=${sx.toFixed(1)}&z=${sz.toFixed(1)}&heading=${(info.turn + Math.PI / 2).toFixed(3)}`;
  const city = await loadCity(scene, { url: `${import.meta.env.BASE_URL}city/`, from: { x: info.x, z: info.z }, plain }); $('credit').textContent = `Map data ${city.map.attribution}`;
  const facts = () => { const mesh = city.buildings.mesh(slug); $('facts').textContent = plain ? `${info.name} as the plain block the map has now` : mesh ? `${mesh.geometry.attributes.position.count / 3} triangles, ${info.height} m measured height` : 'Loading the model…'; return plain || mesh; };
  const known = setInterval(() => { if (facts()) clearInterval(known); }, 200);

  renderer.setAnimationLoop((t) => {
    if (street) { const [x, z] = toWorld(info, [front + 14, 4 * Math.sin(at.turn)]); camera.position.set(x, city.land(x, z) + 2.4, z); camera.lookAt(info.x, city.land(info.x, info.z) + Math.min(info.height * 0.5, 9), info.z); } else {
      const a = info.turn + at.turn; camera.position.set(info.x + Math.cos(a) * Math.cos(at.tilt) * at.far, city.land(info.x, info.z) + 2 + Math.sin(at.tilt) * at.far, info.z - Math.sin(a) * Math.cos(at.tilt) * at.far); camera.lookAt(info.x, city.land(info.x, info.z) + info.height * 0.42, info.z);
    }
    setView(SEE, camera); city.update(camera.position.x, camera.position.z, SEE, info.x, info.z); sky(still ? 0 : t / 1000, camera, { x: info.x, elevation: city.land(info.x, info.z), z: info.z }, 1); renderer.render(scene, camera);
  });
  if (query.has('measure')) window.__preview = { city, renderer, at };
}
