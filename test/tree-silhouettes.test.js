import test from 'node:test';
import assert from 'node:assert/strict';
import { InstancedMesh, Matrix4, Triangle, Vector3 } from 'three';
import { propMaterial } from '../src/city/models.js';
import { TREE_PROFILES, TREE_RADII, treeSilhouette } from '../src/city/tree-silhouettes.js';

const expected = ['maple','silverMaple','locust','ash','hackberry','oak','coffeetree',
  'linden','ginkgo','elm','columnar','poplar','crabapple','lilac','spruce','pine','birch','generic'];

test('tree profile contract, independent geometry, deterministic variants and fallback', () => {
  assert.deepEqual(TREE_PROFILES,expected);
  assert.deepEqual(Object.keys(TREE_RADII),expected);
  for (const name of expected) {
    const a=treeSilhouette(name), b=treeSilhouette(name,0), c=treeSilhouette(name,1);
    assert.deepEqual(a.attributes.position.array,b.attributes.position.array);
    assert.notDeepEqual(a.attributes.position.array,c.attributes.position.array);
    a.attributes.color.setX(0,1);
    assert.notEqual(a.attributes.color.getX(0),b.attributes.color.getX(0));
  }
  assert.deepEqual(treeSilhouette('toString').attributes.position.array,
    treeSilhouette('generic').attributes.position.array);
});

test('intact crowns fit their declared envelope and the existing instanced prop material', () => {
  const mat=propMaterial();
  for (const name of expected) for (const variant of [0,1]) {
    const g=treeSilhouette(name,variant);
    assert.equal(g.index,null);
    assert.equal(g.groups.length,0);
    assert.deepEqual(Object.keys(g.attributes).sort(),['color','glow','position']);
    const {position:p, color, glow}=g.attributes;
    assert.deepEqual([p.itemSize,color.itemSize,glow.itemSize],[3,3,1]);
    assert.equal(p.count,color.count);
    assert.equal(p.count,glow.count);
    assert.ok(p.count/3<=400 && p.count%3===0);
    assert.ok(color.array.every(n=>n>=0 && n<=1));
    assert.ok(glow.array.every(n=>n===0));
    const triangle = new Triangle();
    let radius=0;
    for (let i=0;i<p.count;i+=3) {
      triangle.a.fromBufferAttribute(p,i);
      triangle.b.fromBufferAttribute(p,i+1);
      triangle.c.fromBufferAttribute(p,i+2);
      assert.ok(triangle.getArea()>1e-7,name);
      for (const v of [triangle.a,triangle.b,triangle.c]) radius=Math.max(radius,Math.hypot(v.x,v.z));
    }
    g.computeBoundingBox();
    assert.equal(g.boundingBox.min.y,0,name);
    assert.equal(g.boundingBox.max.y,6,name);
    assert.ok(Math.abs(radius-TREE_RADII[name])<1e-5,name);
    const instances=new InstancedMesh(g,mat,2);
    instances.setMatrixAt(1,new Matrix4().makeTranslation(10,0,0));
    instances.computeBoundingBox();
    assert.ok(instances.boundingBox.containsPoint(new Vector3(10,0,0)));
    instances.dispose(); g.dispose();
  }
  mat.dispose();
});

test('colour mask changes only snow, damage preserves forks and the bumper-height trunk', () => {
  const skeletons=new Set();
  for (const name of expected) for (const variant of [0,1]) {
    const intact=treeSilhouette(name,variant).attributes;
    const worn=treeSilhouette(name,variant,{snowy:false}).attributes;
    const evergreen=name==='pine'||name==='spruce';
    const seasonal=(c,i)=>c.getZ(i)>=.5 && c.getZ(i)>=c.getX(i);
    const wood=[];
    let snow=0;
    for (let i=0;i<intact.position.count;i++) {
      if (seasonal(intact.color,i)) snow++;
      else if (!evergreen) wood.push(...intact.position.array.subarray(i*3,i*3+3));
    }
    assert.ok(snow>0);
    assert.deepEqual(worn.position.array, evergreen ? intact.position.array : new Float32Array(wood));
    const branchHeights=new Set();
    for (let i=0;i<worn.position.count;i++) {
      assert.ok(!seasonal(worn.color,i));
      const p=worn.position, y=p.getY(i);
      if (y>1) branchHeights.add(y.toFixed(3));
      if (i<36) {
        assert.ok(y===0 || y===1);
        assert.ok(Math.abs(Math.hypot(p.getX(i),p.getZ(i))-(y===0 ? .18 : .16))<1e-6);
      }
    }
    // Differences in attachment levels survive rotation and horizontal scaling.
    if (!variant) skeletons.add([...branchHeights].sort().join(','));
  }
  assert.equal(skeletons.size,expected.length);
});
