import { DynamicDrawUsage, Frustum, InstancedMesh, Matrix4, Sphere } from 'three';
import { treeSilhouette } from './tree-silhouettes.js';
import { treeProfile } from './tree-profile.js';

// Share shapes across visible tiles. Keep stable poses for damage even when
// the renderer packs a different set of visible trees into each batch.
export function createTreeModels(models, root, material, patches) {
  const colors = [], capacities = new Map(), batches = new Map(), tiles = new Map();
  const frustum = new Frustum(), view = new Matrix4();
  let season;
  for (const patch of Object.values(patches ?? {})) {
    const add = patch?.add;
    if (!Array.isArray(add)) continue;
    for (const row of add) {
      if (typeof row?.[4] !== 'string') continue;
      const profile = treeProfile(row[4]);
      capacities.set(profile, (capacities.get(profile) ?? 0)+1);
    }
  }

  function tint({ color, original, evergreen }) {
    const shade = evergreen ? [.07,.28,.21] : season.foliage ? [.77,.23,.09] : [.19,.46,.21];
    for (let i = 0; i < original.length; i += 3) {
      if (original[i+2] < .5 || original[i+2] < original[i]) continue;
      for (let k = 0; k < 3; k++) color.array[i+k] = original[i+k] * (season.snowCover + (1-season.snowCover)*shade[k]);
    }
    color.needsUpdate = true;
  }
  function remember(geometry, evergreen) {
    const { color } = geometry.attributes;
    const entry = { color, original:color.array.slice(), evergreen };
    if (season) tint(entry);
    colors.push(entry);
  }
  models.slice(0,3).forEach((model,type) => remember(model,type === 0));
  function batch({ profile, variant }) {
    const key = profile+variant;
    if (!batches.has(key)) {
      const geometry = treeSilhouette(profile, variant);
      remember(geometry, profile === 'spruce' || profile === 'pine');
      const mesh = new InstancedMesh(geometry, material, capacities.get(profile));
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false; // culled individually below
      mesh.visible = false;
      root.add(mesh);
      batches.set(key,mesh);
    }
    return batches.get(key);
  }

  return {
    setSeason(state) { season = state; colors.forEach(tint); },
    add(group, info, props, posts, drawn, road) {
      const items = [];
      for (const p of props) {
        if (!p.tree) continue;
        const x = info.x+p.x, z = info.z+p.z, y = road(x,z);
        const { height, width } = p.tree;
        const matrix = new Matrix4().makeRotationY(p.turn).scale({ x:width, y:p.scale, z:width }).setPosition(x,y,z);
        const bounds = new Sphere();
        bounds.center.set(x,y+height/2,z).multiply(root.scale);
        bounds.radius = height*root.scale.x; // includes a leaning crown
        items.push({ mesh:batch(p.tree), matrix, bounds });
        drawn.set(posts.get(p), { where:{ matrix, x:0, z:0 } });
      }
      if (items.length) tiles.set(group,items);
    },
    drop(group) {
      if (tiles.delete(group) && !tiles.size) {
        for (const mesh of batches.values()) {
          mesh.count = 0;
          mesh.visible = false;
        }
      }
    },
    update(camera) {
      if (!tiles.size) return;
      if (camera) {
        camera.updateMatrixWorld();
        frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      }
      for (const mesh of batches.values()) mesh.count = 0;
      for (const [group,items] of tiles) {
        if (!group.visible) continue;
        for (const { mesh, matrix, bounds } of items) {
          if (!camera || frustum.intersectsSphere(bounds)) mesh.setMatrixAt(mesh.count++,matrix);
        }
      }
      for (const mesh of batches.values()) {
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
