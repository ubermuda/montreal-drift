import { t } from '../i18n.js';
import { RotateCcw, RotateCw, Volume2 } from 'lucide';
import { iconMarkup } from '../icons.js';
import * as THREE from 'three';
import { createCar3D } from './car.js';
import { createTrafficModel } from './npc.js';
import { HORNS, startHorn } from './horn-sound.js';
import { PARAMS } from '../params.js';

export function createVehicleStudio(kind) {
  const scene = new THREE.Scene();
  const player = kind === 'player' ? createCar3D() : null;
  const body = player?.group ?? createTrafficModel(kind);
  if (player) {
    // Exclude the light pools and brake haze from the framing bounds.
    body.rotation.y = -Math.PI / 2;
    body.traverse(o => { if (o.material?.isShaderMaterial) o.visible = false; });
  }
  body.updateMatrixWorld();
  const bounds = new THREE.Box3();
  body.traverseVisible(o => {
    if (!o.geometry) return;
    o.geometry.computeBoundingBox();
    bounds.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
    o.castShadow = true;
  });
  const size = bounds.getSize(new THREE.Vector3());
  body.position.sub(bounds.getCenter(new THREE.Vector3()));
  const light = new THREE.DirectionalLight(0xffe2bc, 2.1);
  light.position.set(5, 10, 4);
  light.castShadow = true;
  Object.assign(light.shadow.camera, { left:-9, right:9, top:9, bottom:-9 });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.mapSize.set(1024, 1024);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity:.4 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -size.y / 2 - .01;
  floor.receiveShadow = true;
  scene.add(body, floor, light, new THREE.HemisphereLight(0xeeeaff, 0xb59ecb, 2));
  return { scene, size, dispose: () => dispose(scene) };
}

function dispose(scene) {
  const assets = new Set();
  scene.traverse(o => {
    for (const asset of [o.geometry, o.material, o.shadow, o]) {
      if (asset?.dispose) assets.add(asset);
    }
  });
  for (const asset of assets) asset.dispose();
}

export function mountVehiclePreview(container, kind) {
  if (!Object.hasOwn(HORNS, kind)) throw new RangeError(`Unknown vehicle: ${kind}`);
  const root = document.createElement('div');
  root.className = 'vehicle-preview';
  root.innerHTML = `
    <style>
      .vehicle-preview { background:radial-gradient(ellipse at 50% 65%,#52446a,#211b36 80%); border:1px solid #59486f; border-radius:14px; overflow:hidden }
      .vehicle-preview canvas { display:block; width:100%; height:clamp(180px,32vh,310px); touch-action:pan-y; cursor:grab }
      .vehicle-preview canvas:active { cursor:grabbing }
      .vehicle-preview canvas:focus-visible { outline-offset:-4px }
      .vehicle-preview .vehicle-tools { display:flex; flex-wrap:wrap; gap:6px; padding:10px; align-items:center }
      .vehicle-preview button { min-width:44px; min-height:44px; background:#352c4c; border:1px solid #74608c; border-radius:10px; font:600 20px system-ui; color:#fff2dc }
      .vehicle-preview button:last-child { margin-left:auto; background:#ffb572; color:#251736; font-size:14px; padding:0 14px }
      .vehicle-preview button:hover:not(:disabled) { background:#fff2dc; color:#251736 }
    </style>
    <canvas tabindex="0" role="img" aria-label="${t('3D vehicle. Drag or use left and right arrows to rotate.', 'Véhicule 3D. Fais glisser le véhicule ou utilise les flèches gauche et droite pour le tourner.')}"></canvas>
    <div class="vehicle-tools">
      <button type="button" aria-label="${t('Rotate left', 'Tourner à gauche')}">${iconMarkup(RotateCcw, 18)}</button>
      <button type="button" aria-label="${t('Rotate right', 'Tourner à droite')}">${iconMarkup(RotateCw, 18)}</button>
      <button type="button">${iconMarkup(Volume2)}${t('Play horn', 'Klaxonner')}</button>
    </div>`;
  const canvas = root.querySelector('canvas');
  const [left, right, horn] = root.querySelectorAll('button');
  container.append(root);
  let audio, timer, closed = false;
  horn.onclick = async () => {
    horn.disabled = true;
    try {
      audio ??= new AudioContext();
      await audio.resume();
      if (closed) return;
      const volume = PARAMS.hornVolume[2];
      const duration = HORNS[kind].duration;
      const voice = startHorn(audio, kind, volume);
      voice.sustain(volume, { level:1, pan:0 }, audio.currentTime + duration);
      timer = setTimeout(() => { horn.disabled = false; }, duration * 1000 + 190);
    } catch {
      horn.textContent = t('Audio unavailable', 'Son indisponible');
    }
  };

  let renderer, observer, studioView;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    studioView = createVehicleStudio(kind);
    const { scene } = studioView;
    const { x, y, z } = studioView.size;
    const span = Math.hypot(x, z);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60);
    let angle = .64;
    function render(delta = 0) {
      angle += delta;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h || closed) return;
      const half = .59 * Math.max(y + span * .32, span * h / w);
      camera.top = half;
      camera.bottom = -half;
      camera.right = half * w / h;
      camera.left = -camera.right;
      camera.position.set(18 * Math.sin(angle), 6, 18 * Math.cos(angle));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
    observer = new ResizeObserver(() => {
      if (closed) return;
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      render();
    });
    observer.observe(canvas);
    left.onclick = () => render(Math.PI / 6);
    right.onclick = () => render(-Math.PI / 6);
    canvas.onkeydown = e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      render(e.key === 'ArrowLeft' ? Math.PI / 6 : -Math.PI / 6);
    };
    let lastX;
    canvas.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      lastX = e.clientX;
    };
    canvas.onpointermove = e => {
      if (!canvas.hasPointerCapture(e.pointerId) || !e.isPrimary) return;
      render((lastX - e.clientX) * Math.PI * 2 / canvas.clientWidth);
      lastX = e.clientX;
    };
  } catch {
    canvas.replaceWith('3D preview unavailable');
    left.hidden = right.hidden = true;
  }

  return () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    audio?.close();
    observer?.disconnect();
    studioView?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
    root.remove();
  };
}
