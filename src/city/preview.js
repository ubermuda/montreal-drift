import { choose } from './choose.js';
import { driveURL } from './drive.js';
// One building of buildings/ in its real street: /preview.html?building=its-folder. Saving model.js shows the change at once.
import * as THREE from 'three';
import { loadCity } from './city.js';
import { createSky } from './sky.js';
import { toWorld } from './plain.js';
import { PREVIEWS } from './registry.js';
import { catalog, readLandmarks } from './catalog.js';

const BUILDINGS = catalog(await readLandmarks().catch(() => []), PREVIEWS);

const $ = (id) => document.getElementById(id); const query = new URLSearchParams(location.search);
const chosen = BUILDINGS.find((b) => b.slug === query.get('building')) ?? BUILDINGS.find(b => !b.landmark) ?? BUILDINGS[0]; const plain = !chosen?.landmark && !chosen?.steps && chosen?.info.mode !== 'isolated' && query.has('plain'); const SEE = chosen?.landmark ? 800 : 480;
const go = (changes) => { for (const [k, v] of Object.entries(changes)) if (v === null) query.delete(k); else query.set(k, v); location.search = query; };

choose($('pick'), 'Building', BUILDINGS.map(b => [b.slug,b.info.name]), chosen?.slug,
  building => go({ building, entrance:null }));
$('plain').setAttribute('aria-pressed', String(plain)); $('plain').onclick = () => go({ plain: plain ? null : '' });
if (!chosen) $('facts').textContent = 'There are no buildings yet. Make one with npm run new.'; else show(chosen);

async function show({ slug, info, landmark, steps }) {
  if (landmark || steps) $('plain').hidden = true;
  const isolated = info.mode === 'isolated';
  if (isolated) {
    $('drive').style.display = 'none';
    $('plain').hidden = true;
  }
  const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); const { update: sky, setView } = createSky(scene); const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 1200);
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
  const city = isolated ? await (await import('./transit/studio.js')).studio(scene, chosen) : await loadCity(scene, { camera, url: `${import.meta.env.BASE_URL}city/`, from: { x: info.x, z: info.z }, plain }); $('credit').textContent = `Map data ${city.map.attribution}`;
  const land = city.land;
  const monument = landmark && scene.getObjectByName(landmark.model);
  if (monument) {
    monument.geometry.computeBoundingBox();
    const { min, max } = monument.geometry.boundingBox;
    info = { ...info, height: Math.round(max.y*10)/10, outlines: [[[min.x,min.z],[max.x,max.z]]] };
  }
  const size = Math.max(info.height, ...info.outlines.flat(2).map(Math.abs)); const front = Math.max(...info.outlines[0].map((p) => p[0]));

  // Where the camera is, kept while the page reloads after a change.
  const start = landmark?.model === 'ring' ? { turn: 0, tilt: 0.1, far: 39 }
    : info.mode === 'inset' ? { turn: 0.26, tilt: 0.17, far: 9 } : { turn: 0.6, tilt: 0.35, far: monument ? 12 + Math.max(info.height*1.32, size*1.8, size/camera.aspect*2.2) : 12 + size * 2.4 }; const key = `preview-${slug}`; let at = start; try { at = { ...start, ...JSON.parse(sessionStorage.getItem(key)) }; } catch { /* a fresh start */ }
  let street = false; let held = null; const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keep = () => { try { sessionStorage.setItem(key, JSON.stringify(at)); } catch { /* storage blocked */ } };
  $('view').onpointerdown = (e) => { held = [e.clientX, e.clientY]; $('view').setPointerCapture(e.pointerId); }; $('view').onpointerup = $('view').onpointercancel = () => { held = null; keep(); };
  $('view').onpointermove = (e) => { if (!held) return; at.turn += (e.clientX - held[0]) * 0.006; at.tilt = Math.min(1.45, Math.max(0.02, at.tilt + (e.clientY - held[1]) * 0.005)); held = [e.clientX, e.clientY]; };
  $('view').addEventListener('wheel', (e) => { e.preventDefault(); at.far = Math.min(Math.max(260,start.far*1.4), Math.max(6, at.far * Math.exp(e.deltaY * 0.001))); keep(); }, { passive: false });
  $('street').onclick = () => { street = !street; $('street').setAttribute('aria-pressed', String(street)); };

  let entrance;
  function chooseEntrance(index) {
    const [a,b,nx,nz] = info.doors?.[index] ?? [front,0,1,0];
    entrance = { a,b,nx,nz };
    if (isolated) return;
    $('drive').href = driveURL(chosen.info, index);
  }
  const initial = Number(query.get('entrance')) - 1;
  if (info.doors?.[initial] || (initial === 0 && !info.mode)) {
    street = true;
    $('street').setAttribute('aria-pressed','true');
  }
  chooseEntrance(street ? initial : 0);
  const stairMesh = steps && scene.getObjectByName('stairs-' + steps.way);
  const facts = () => { const mesh = monument || stairMesh || city.buildings.mesh(slug); $('facts').textContent = plain ? `${info.name} as the plain block the map has now` : mesh ? `${mesh.geometry.attributes.position.count / 3} triangles, ${info.height} m ${monument || steps ? "model height" : info.mode ? "model reference height" : "measured height"}` : 'Loading the model…'; return plain || mesh; };
  if (info.doors?.length > 1) {
    const picker = document.createElement('div');
    picker.style.marginTop = '10px';
    $('row').after(picker);
    choose(picker, 'Entrance', info.doors.map((_,i) => [i,'Entrance ' + (i+1)]), street ? initial : 0, index => {
      chooseEntrance(index);
      street = true;
      $('street').setAttribute('aria-pressed','true');
    });
  }
  const known = setInterval(() => { if (facts()) clearInterval(known); }, 200);

  renderer.setAnimationLoop((t) => {
    if (street) {
      const {a,b,nx,nz} = entrance;
      const distance = info.doors?.length ? 7 : 14;
      const offset = (info.doors?.length ? 5 : 4) * Math.sin(at.turn);
      const [x,z] = toWorld(info, [a+nx*distance-nz*offset,b+nz*distance+nx*offset]);
      const target = info.doors?.length ? toWorld(info, [a,b]) : [info.x,info.z];
      camera.position.set(x,land(x,z)+2.4,z);
      camera.lookAt(target[0],land(...target)+Math.min(info.height*0.5,info.mode ? 2.3 : 9),target[1]);
    } else {
      const a = info.turn + at.turn; camera.position.set(info.x + Math.cos(a) * Math.cos(at.tilt) * at.far, land(info.x, info.z) + (monument ? info.height*0.42 : 2) + Math.sin(at.tilt) * at.far, info.z - Math.sin(a) * Math.cos(at.tilt) * at.far); camera.lookAt(info.x, land(info.x, info.z) + info.height * 0.42, info.z);
    }
    setView(SEE, camera); city.update(camera.position.x, camera.position.z, SEE, info.x, info.z); sky(still ? 0 : t / 1000, camera, { x: info.x, elevation: land(info.x, info.z), z: info.z }, 1); renderer.render(scene, camera);
  });
  if (query.has('measure')) window.__preview = { city, renderer, at };
}
