import { stairs, studioSteps } from './stairs.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, Shape } from './shape.js';
import { createLandmarks } from './landmarks.js';
import { createSky } from './sky.js';
import { propMaterial } from './models.js';
import { drawBuilding } from './kit.js';
import { packTextures, paperMaterial } from './papers.js';
import { LAYERS, TEXTURES } from './registry.js';

// Fit the actual silhouette, including off-centre spires and overhangs. A single
// radius leaves long stations tiny and can cut off the base of tall buildings.
function frame(camera, geometry, inset) {
  geometry.computeBoundingBox();
  const target = geometry.boundingBox.getCenter(new THREE.Vector3());
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const direction = new THREE.Vector3(1, 0.49, -0.6);
  if (size.x > size.z*1.6 && size.x > size.y*2) direction.set(0.46, 0.41, -1);
  if (inset) direction.set(1, 0.19, -0.34);
  direction.normalize();
  const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
  const up = new THREE.Vector3().crossVectors(direction, right);
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  const point = new THREE.Vector3();
  const vertices = geometry.attributes.position;
  let distance = 1;
  for (let i = 0; i < vertices.count; i++) {
    point.fromBufferAttribute(vertices, i).sub(target);
    const extent = Math.max(Math.abs(point.dot(right))/camera.aspect, Math.abs(point.dot(up)));
    distance = Math.max(distance, point.dot(direction) + extent * 1.18 / tan);
  }
  camera.position.copy(target).addScaledVector(direction, distance);
  camera.lookAt(target);
}

// One WebGL context for the whole grid. Cards keep compressed pictures only.
export function createGalleryRenderer(landmarks) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(640, 360);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 16/9, 0.1, 1500);
  const sky = createSky(scene);
  const snow = new THREE.Mesh(new THREE.PlaneGeometry(1600,1600), new THREE.MeshLambertMaterial({color:0x948ab0}));
  snow.rotation.x = -Math.PI/2;
  snow.position.y = -0.02;
  scene.add(snow);
  sky.setView(1100, camera);
  const material = propMaterial();
  let papers;
  // The game keeps Place Ville Marie's shaft in the map tiles. Its landmark
  // supplies just the rim and beacon. Supply the supporting tower in the studio.
  const shaft = new Shape();
  const a = 12.2, b = 45;
  const cross = [[a,-b],[a,-a],[b,-a],[b,a],[a,a],[a,b],[-a,b],[-a,a],[-b,a],[-b,-a],[-a,-a],[-a,-b]];
  shaft.prism(cross, 0, 175, C.trim, C.slate);
  shaft.windows(cross, Array.from({length:43}, (_,i) => [3+i*3.96,2.75,'flat']), {every:3.1,lit:0.25});
  shaft.box(-10,10,175,187,-10,10,C.slate,C.snow);
  const support = new THREE.Mesh(shaft.build(), material);
  scene.add(support);
  const group = new THREE.Group();
  createLandmarks(group, landmarks);
  const models = new Map(group.children.map(mesh => [mesh.name, mesh]));
  const ring = landmarks.find(l => l.model === 'ring');
  if (ring) {
    const geometry = studioSteps(stairs.find(s => s.site === 'ring'), ring);
    const mesh = models.get('ring');
    const original = mesh.geometry;
    mesh.geometry = mergeGeometries([original,geometry]);
    original.dispose();
    geometry.dispose();
  }
  // Local +x faces the viewer. The wall extends along z, behind the doorway.
  const wall = new THREE.Mesh(new THREE.BoxGeometry(2, 18, 38), new THREE.MeshLambertMaterial({color: 0x76627b}));
  wall.position.set(-1.03, 9, 0);
  scene.add(wall);

  return async function render({ info, landmark, steps, load }, view) {
    let mesh;
    if (landmark) {
      mesh = models.get(landmark.model);
      mesh.position.set(0, 0, 0);
      mesh.rotation.set(0, 0, 0);
      mesh.updateMatrix();
    } else if (steps) {
      mesh = new THREE.Mesh(studioSteps(steps,info),material);
    } else {
      const geometry = drawBuilding(await load(), info, LAYERS).build();
      if (geometry.attributes.wall) papers ??= packTextures(TEXTURES).then(paperMaterial);
      mesh = new THREE.Mesh(geometry, geometry.attributes.wall ? await papers : material);
    }
    scene.add(mesh);
    support.visible = landmark?.model === 'villemarie';
    const geometry = support.visible ? support.geometry : mesh.geometry;
    wall.visible = info.mode === 'inset';
    try {
      if (!view) frame(camera, geometry, wall.visible);
      else {
        const door = info.doors?.[view-1];
        if (door) {
          const [x,z,u,v,w] = door;
          const distance = Math.max(5.5, w*0.94);
          camera.position.set(x+distance*u, 2.35, z+distance*v);
          camera.lookAt(x, 2.05, z);
        } else {
          geometry.computeBoundingBox();
          const box = geometry.boundingBox;
          const centre = box.getCenter(new THREE.Vector3());
          const d = Math.max(12, (box.max.z-box.min.z)*0.48, box.max.y*0.45);
          camera.position.set(box.max.x+d, 2.4, centre.z);
          camera.lookAt(box.max.x, Math.min(box.max.y*0.4, d*0.34), centre.z);
        }
      }
      sky.update(0, camera, { x:0, z:0 }, 1);
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/jpeg', 0.92);
    } finally {
      scene.remove(mesh);
      if (!landmark) mesh.geometry.dispose();
    }
  };
}
