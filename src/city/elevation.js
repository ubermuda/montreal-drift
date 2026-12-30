// Map metres, before ?scale. See tools/map/elevation.py for the grid origin and units.
import { carrieresCuts, carrieresDepth, nearCarrieres } from './carrieres.js';
import { nearViau, viauCuts, viauDetails } from './viau-grade.js';
import { nearPanet, panetCuts } from './panet-grade.js';
import { GRAVITY } from './gravity.js';
import { UNIT } from './format.js';

const CELL = 50;
const WIDTH = 811;
const clamp = (x, max) => Math.max(0, Math.min(max, x));
export function terrain(samples) {
  if (samples.length !== WIDTH * 691) throw new Error('Wrong Montreal elevation grid size');
  return (x, z) => {
    const u = clamp((x + 32500) / CELL, WIDTH - 1);
    const v = clamp((z + 23000) / CELL, 690);
    const i = Math.min(Math.floor(u), WIDTH - 2), j = Math.min(Math.floor(v), 689);
    const k = i + j * WIDTH, a = u - i, b = v - j;
    // Two planes per cell, split along the NW-SE diagonal.
    return (samples[k] * (1 - Math.max(a, b)) + samples[k + WIDTH + 1] * Math.min(a, b)
      + samples[k + (a > b ? 1 : WIDTH)] * Math.abs(a - b)) / 4 - carrieresDepth(x, z);
  };
}

// Clip only ground faces. A road can otherwise span a whole valley in one triangle.
// First split along the grid planes, then along any local changes in grade.
const cuts = [(p) => p.x, (p) => p.z, (p) => p.x - p.z];
export function drape(verts, indices, cx, cz, height, finishRoad) {
  const spacing = height.spacing?.(cx, cz) ?? CELL;
  const data = [], faces = [], points = [];
  const panet = height.panet && nearPanet(cx,cz,178);
  const viau = height.viau && nearViau(cx,cz,178);
  const axes = viau ? [...cuts,...viauCuts] : panet ? [...cuts,...panetCuts] : nearCarrieres(cx, cz, 125) ? [...cuts, ...carrieresCuts] : cuts; // 250 m tiles
  function vertex(x, y, z, tag) {
    const id = data.length / 5;
    data.push((x - cx) * UNIT, y + height(x, z) * UNIT, (z - cz) * UNIT, tag, y);
    return { x, z, id };
  }
  for (let i = 0; i < verts.length; i += 4) {
    points.push(vertex(cx + verts[i] / UNIT, verts[i + 1], cz + verts[i + 2] / UNIT, verts[i + 3]));
  }
  function split(poly, tag, axis = 0, planes = axes) {
    for (; axis < planes.length; axis++) {
      // After the grid cuts every point lies within one cell of the first.
      if (axis === cuts.length && !(viau ? nearViau(poly[0].x,poly[0].z,71) : panet ? nearPanet(poly[0].x,poly[0].z,71) : nearCarrieres(poly[0].x, poly[0].z, CELL))) break;
      const at = planes[axis];
      let lo = Infinity, hi = -Infinity;
      for (const p of poly) { const d = at(p); lo = Math.min(lo, d); hi = Math.max(hi, d); }
      const line = axis < cuts.length ? (Math.floor((lo + 1e-7) / spacing) + 1) * spacing : 0;
      if (line <= lo + 1e-7 || line >= hi - 1e-7) continue;
      const left = [], right = [];
      let a = poly.at(-1);
      for (const b of poly) {
        const da = at(a) - line, db = at(b) - line;
        if (da * db < 0) {
          const t = da / (da - db);
          const p = vertex(a.x + t * (b.x - a.x), 0, a.z + t * (b.z - a.z), tag);
          left.push(p); right.push(p);
        }
        if (db <= 0) left.push(b);
        if (db >= 0) right.push(b);
        a = b;
      }
      split(left, tag, axis + 1, planes); split(right, tag, axis, planes);
      return;
    }
    if (viau && planes === axes && axis === axes.length) {
      const extra = viauDetails(poly);
      if (extra.length) return split(poly, tag, axes.length, [...axes, ...extra]);
    }
    for (let i = 2; i < poly.length; i++) {
      const a = poly[0], b = poly[i-1], c = poly[i];
      // Only the last corner supplies the flat tag. Duplicate that corner
      // for a changed road face so adjacent triangles keep their own finish.
      const finish = tag === 0 && finishRoad?.((a.x+b.x+c.x)/3, (a.z+b.z+c.z)/3);
      let last = c.id;
      if (finish) {
        last = data.length / 5;
        const at = c.id * 5;
        data.push(data[at], data[at+1], data[at+2], finish, data[at+4]);
      }
      faces.push(a.id, b.id, last);
    }
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2], tag = verts[4 * a + 3];
    if (tag >> 8 >= 16) faces.push(a, b, c);
    else split([points[a], points[b], points[c]], tag);
  }
  return { data: new Float32Array(data), faces };
}

export function liftGeometry(geometry, height, x = 0, z = 0) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + height(x + p.getX(i), z + p.getZ(i)));
  geometry.computeBoundingSphere();
}

// Slopes in local axes. Keep the heading while tilting both axles onto the road.
export function align(object, height, x, z, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const grade = (dx, dz) => (height(x + dx, z + dz) - height(x - dx, z - dz)) / 2;
  object.rotation.set(-Math.atan(grade(s, c)), yaw, Math.atan(grade(c, -s)), 'YXZ');
}

export function travelGrade(car, height) {
  const dx = Math.sin(car.travel), dz = Math.cos(car.travel);
  return (height(car.x - dx, car.z - dz) - height(car.x + dx, car.z + dz)) / 2;
}

// Project gravity onto the incline and then onto the horizontal direction.
// The speedometer is km/h and worldScale stretches horizontal travel.
export function gradeForce(car, height, dt, worldScale = 1, rolling = false) {
  const grade = travelGrade(car, height);
  const next = car.speed - GRAVITY * grade / (1 + grade * grade) * dt * 3.6 / worldScale;
  car.speed = rolling || next * car.speed > 0 ? next : 0;
}
