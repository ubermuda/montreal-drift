import * as THREE from 'three';
import { drawBuilding } from '../kit.js';
import { propMaterial } from '../models.js';

// Off-island stations can be inspected without loading fictional driveable tiles.
export async function studio(scene, { info, load }) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1700,1700), new THREE.MeshLambertMaterial({ color: 0xcfc5ea }));
  ground.rotation.x = -Math.PI/2;
  ground.position.set(info.x,-0.02,info.z);
  ground.receiveShadow = true;
  const drawing = drawBuilding(await load(),info,{});
  const mesh = new THREE.Mesh(drawing.build(),propMaterial());
  mesh.rotation.y = info.turn;
  mesh.position.set(info.x,0,info.z);
  mesh.castShadow = true;
  scene.add(ground,mesh);
  return { buildings: { mesh: () => mesh }, land: () => 0, update() {},
    map: { attribution: '© OpenStreetMap contributors (ODbL) · Station model · Outside driving map' } };
}
