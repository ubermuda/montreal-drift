import { t } from '../i18n.js';
import { ArrowUpRight, CarFront, Footprints, History, Info, X } from 'lucide';
import { browseIcons } from './browse-icons.js';
import { icon } from '../icons.js';
import { previewControls } from './preview-controls.js';
import { choose } from './choose.js';
import { driveURL } from './drive.js';
// One building of buildings/ in its real street: /preview.html?building=its-folder. Saving model.js shows the change at once.
import * as THREE from 'three';
import { loadCity } from './city.js';
import { createSky } from './sky.js';
import { toWorld } from './plain.js';
import { PREVIEWS } from './registry.js';
import { catalog, readLandmarks } from './catalog.js';

for (const link of document.querySelectorAll('.game')) link.href = import.meta.env.DEV ? './city.html' : './';
const BUILDINGS = catalog(await readLandmarks().catch(() => []), PREVIEWS);

const $ = (id) => document.getElementById(id); const query = new URLSearchParams(location.search);
browseIcons();
$('details').prepend(icon(Info));
$('plain').prepend(icon(History));
$('street').prepend(icon(Footprints));
$('drive').prepend(icon(CarFront));
$('about').querySelector('button').append(icon(X, 18));
$('about').querySelector('a').append(icon(ArrowUpRight));

const chosen = BUILDINGS.find((b) => b.slug === query.get('building')) ?? BUILDINGS.find(b => !b.landmark) ?? BUILDINGS[0]; const plain = !chosen?.landmark && !chosen?.steps && chosen?.info.mode !== 'isolated' && query.has('plain'); const SEE = chosen?.landmark ? 800 : 480;
const go = (changes) => { for (const [k, v] of Object.entries(changes)) if (v === null) query.delete(k); else query.set(k, v); location.search = query; };

choose($('pick'), t('Building', 'Bâtiment'), BUILDINGS.map(b => [b.slug,b.info.name]), chosen?.slug,
  building => go({ building, entrance:null }));
$('plain').setAttribute('aria-pressed', String(plain)); $('plain').onclick = () => go({ plain: plain ? null : '' });
if (!chosen) $('facts').textContent = t('There are no buildings yet. Make one with npm run new.', 'Aucun bâtiment pour le moment. Crée un modèle avec npm run new.'); else show(chosen);

async function show({ slug, info, landmark, steps }) {
  $('gallery').hash = slug;
  document.title = info.name + ' · Montréal Drift';
  $('view').setAttribute('aria-label', t('3D model · ', 'Modèle 3D · ') + info.name);
  if (landmark || steps) $('plain').hidden = true;
  const isolated = info.mode === 'isolated';
  if (isolated) {
    $('drive').style.display = 'none';
    $('plain').hidden = true;
  }
  // Navigation stays usable while the city streams, including on a missing outer tile.
  let street = false;
  $('street').onclick = () => { street = !street; $('street').setAttribute('aria-pressed', String(street)); };

  let entrance;
  function chooseEntrance(index) {
    const front = Math.max(...info.outlines[0].map((p) => p[0]));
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
  if (!landmark) chooseEntrance(street ? initial : 0);
  if (info.doors?.length > 1) {
    const picker = $('entrance');
    picker.hidden = false;
    choose(picker, t('Entrance', 'Entrée'), info.doors.map((_,i) => [i,t('Entrance ', 'Entrée') + (i+1)]), street ? initial : 0, index => {
      chooseEntrance(index);
      street = true;
      $('street').setAttribute('aria-pressed','true');
    });
  }

  const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); const { update: sky, setView } = createSky(scene); const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 1200);
  const resize = () => { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
  const city = isolated ? await (await import('./transit/studio.js')).studio(scene, chosen) : await loadCity(scene, { camera, url: `${import.meta.env.BASE_URL}city/`, from: { x: info.x, z: info.z }, plain }); $('credit').textContent = `${t('Map data', 'Données cartographiques')} ${city.map.attribution}`;
  const land = city.land;
  const monument = landmark && scene.getObjectByName(landmark.model);
  if (monument) {
    monument.geometry.computeBoundingBox();
    const { min, max } = monument.geometry.boundingBox;
    info = { ...info, height: Math.round(max.y*10)/10, outlines: [[[min.x,min.z],[max.x,max.z]]] };
  }
  if (landmark) chooseEntrance(street ? initial : 0);
  const size = Math.max(info.height, ...info.outlines.flat(2).map(Math.abs));

  // Where the camera is, kept while the page reloads after a change.
  const start = landmark?.model === 'ring' ? { turn: 0, tilt: 0.1, far: 39 }
    : info.mode === 'inset' ? { turn: 0.26, tilt: 0.17, far: 9 } : { turn: 0.6, tilt: 0.35, far: monument ? 12 + Math.max(info.height*1.32, size*1.8, size/camera.aspect*2.2) : 12 + size * 2.4 }; const key = `preview-${slug}`; let at = start; try { at = { ...start, ...JSON.parse(sessionStorage.getItem(key)) }; } catch { /* a fresh start */ }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keep = () => { try { sessionStorage.setItem(key, JSON.stringify(at)); } catch { /* storage blocked */ } };
  previewControls($('view'), at, start.far, keep, () => street);
  const stairMesh = steps && scene.getObjectByName('stairs-' + steps.way);
  const facts = () => {
    const mesh = monument || stairMesh || city.buildings.mesh(slug);
    const height = monument || steps ? t('model height', 'hauteur du modèle')
      : info.mode ? t('model reference height', 'hauteur de référence du modèle') : t('measured height', 'hauteur mesurée');
    $('facts').textContent = plain ? t(`${info.name} as the plain block the map has now`, `${info.name} en version simplifiée sur la carte`)
      : mesh ? `${mesh.geometry.attributes.position.count / 3} triangles, ${info.height.toLocaleString(t('en-CA','fr-CA'))} m (${height})`
      : t('Loading the model…', 'Chargement du modèle…');
    return plain || mesh;
  };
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
