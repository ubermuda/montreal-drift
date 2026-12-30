import { panetCollision } from './panet-portals.js';
// Turns the map tiles around the car into a few meshes each, and forgets those far behind (stream.js decides which).
import * as THREE from 'three';
import { dressWalls, readFacades } from './facade.js';
import facadeUrl from './facades.bin?url';
import { blendScenery, createHorizon, setHorizon } from './horizon.js';
import skylineUrl from './skyline.bin?url';
import gridUrl from './montreal.bin?url';
import { terrain, drape, liftGeometry, align } from './elevation.js';
import { createCrossings, drawCrossings } from './crossings.js';
import bridgesUrl from './bridges.json?url';
import { PARAMS } from '../params.js';
import { readTile, isTile, UNIT, PROP } from './format.js';
import { createModels, propMaterial, LAMP, LAMP_HEAD, CAR, PAINTS, setParkedShape } from './models.js';
import { splitBanks, bankMaterial } from './banks.js';
import { createHalos, haloMaterial, poolMaterial } from './glow.js';
import { loadRoadSurfaces, roadFinishes } from './road-surfaces.js';
import { createSurface } from './surface.js';
import { sidewalkRuns } from './sidewalks.js';
import { createRailway } from './railway.js';
import { loadRailTracks } from './rail-tracks.js';
import { createSports } from './sports.js';
import { createTreeModels } from './tree-models.js';
import { applyFurniture, loadFurniture } from './furniture-tiles.js';
import { courtParking } from './viau-yards.js';
import { viauGround } from './viau-grade.js';
import { panetGround } from './panet-grade.js';
import { populateCourt } from './panet-court.js';
import { reservePanet, addPanet } from './panet.js';
import { createPark, loadPark } from './park.js';
import { addParkAmenities } from './park-amenities-hook.js';
import { createParking } from './parking.js';
import parkingUrl from './parking.json?url';
import { createSolids } from './solid.js';
import { buildRadius, createStream } from './stream.js';
import { dryGround } from './teleport.js';
import { createWreckage } from './wrecks.js';
import { tumble } from './npc.js';
import { addPlexApproach } from './plex-approaches.js';
import { createStairs } from './stairs.js';
import { createLandmarks } from './landmarks.js';
import { createCycleTracks } from './cycle-tracks.js';
import { loadCycleNetwork } from './cycle-network.js';
import { createBixi } from './bixi.js';
import { createFuel } from './fuel.js';
import { reserveViau, addViau } from './viau-site.js';
import { reserveHospitalAccess } from './hospital-entrances.js';
import { createSigns } from './pilot-sign-mesh.js';
import { buildTileStores, createStores, reserveBankAccess } from './stores.js';
import { addStationWalls } from './transit/network.js';
import { createBuildings } from './buildings.js';
import { nearPanetDoor, panetPlans, addPanetBlock } from './panet-block.js';
import { viauPlans, addViauBlock } from './viau-block.js';
import { hidePlain } from './plain.js';

const FARTHEST = PARAMS.view[4]; // metres: the most the slider allows
const ONLINE = import.meta.env.VITE_TILES; // a copy of the map to take tiles from that are not here: see .env.development
const ICE = 6; // surface kind, see surface.js

/** Red warning lights on the roofs of tall buildings: a few corners each, well apart. */
function beacons(verts) {
  const tops = new Map();
  for (let i = 0; i < verts.length; i += 4) {
    const y = verts[i + 1] / UNIT; const tag = verts[i + 3]; if (tag >> 8 < 16 || y < 62) continue;
    const v = { x: verts[i] / UNIT, y, z: verts[i + 2] / UNIT }; const seen = tops.get(tag); if (!seen || y > seen[0].y + 1) tops.set(tag, [v]);
    else if (y > seen[0].y - 1 && seen.length < 4 && seen.every((o) => Math.hypot(o.x - v.x, o.z - v.z) > 14)) seen.push(v);
  }
  return [...tops.values()].flat().map((v) => ({ ...v, y: v.y + 0.6, size: 2.2, hex: 0xff2a3c }));
}

/** Frozen river past the last tiles, as far as you can ever see. The car stops where the tiles do. One draw call. */
function createShore(cells, tile, material) {
  const past = new Set(); let edge = [...cells.keys()];
  for (let n = Math.ceil(FARTHEST / tile); n > 0; n--) { // one ring of squares at a time
    const next = [];
    for (const key of edge) { const [i, j] = key.split('_').map(Number); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = `${i + a}_${j + b}`; if (!cells.has(k) && !past.has(k)) { past.add(k); next.push(k); } } }
    edge = next;
  }
  const at = []; const s = tile * UNIT;
  for (const key of past) { const [i, j] = key.split('_').map(Number); const [x, z] = [i * s, -j * s]; at.push(x, 0, z, x + s, 0, z, x + s, 0, z - s, x, 0, z, x + s, 0, z - s, x, 0, z - s); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setAttribute('tag', new THREE.Float32BufferAttribute(new Float32Array(at.length / 3).fill(ICE << 8), 1));
  geo.setAttribute('wall', new THREE.BufferAttribute(new Uint16Array(at.length / 3 * 2), 2));
  geo.setAttribute('localHeight', new THREE.BufferAttribute(new Uint16Array(at.length / 3), 1));
  const mesh = new THREE.Mesh(geo, material); mesh.scale.setScalar(1 / UNIT); mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}

/** scale stretches the whole city, streets and buildings alike, around a car that keeps its size. */
export async function loadCity(scene, { camera, url = '/city/', scale = 1, from = {}, onMap, params, plain = false, parkedDensity = 1 } = {}) {
  const [map, grid, clearances, profiles, finishes, network, furniture, parkData, fields, roads, railTracks, skyline] = await Promise.all([
    fetch(`${url}map.json`).then((r) => r.json()),
    fetch(gridUrl).then((r) => r.arrayBuffer()),
    fetch(parkingUrl).then((r) => r.json()),
    fetch(bridgesUrl).then((r) => r.json()),
    fetch(facadeUrl).then((r) => r.arrayBuffer()).then(readFacades).catch(() => () => undefined),
    loadCycleNetwork().catch(() => []),
    loadFurniture(), loadPark(),
    fetch(new URL('./sports.json', import.meta.url)).then(r => r.json()).catch(() => ({})),
    loadRoadSurfaces().catch(() => ({ ways:[] })),
    loadRailTracks().catch(() => []),
    fetch(skylineUrl).then(r => r.ok ? r.arrayBuffer() : new ArrayBuffer(0)).catch(() => new ArrayBuffer(0)),
  ]);
  const finishRoad = roadFinishes(roads.ways, map.tileSize);
  map.attribution += ' · Terrain © Mapzen, Natural Resources Canada (Open Government Licence – Canada)';
  map.attribution += ' · Bus stop clearances derived from STM (CC BY 4.0)';
  map.attribution += ' · Property roll: Ville de Montréal (CC BY 4.0)';
  if (furniture) map.attribution += ' · Public trees: Ville de Montréal (CC BY 4.0)';
  const parking = createParking(clearances, parkedDensity);
  const park = createPark(terrain(new Uint16Array(grid)), parkData);
  const ground = viauGround(panetGround(park.ground));
  const root = new THREE.Group(); root.scale.setScalar(scale); scene.add(root);
  const walkable = createStairs(root, ground);
  const bridge = createCrossings(walkable, scale, profiles);
  const { road, terrain: land, street } = bridge;
  const spawn = { x: map.spawn.x * scale, z: map.spawn.z * scale, heading: map.spawn.heading };
  const start = { ...spawn, ...from };
  const span = (k, side) => Math[side < 0 ? 'min' : 'max'](...map.tiles.map((t) => t[k] + (side * map.tileSize) / 2));
  const bounds = { x0: span('x', -1), z0: span('z', -1), x1: span('x', 1), z1: span('z', 1) }; // metres, before any stretching
  const drawnMap = onMap?.(bounds, map); // draws each tile on the minimap as it arrives
  const background = createHorizon(root, skyline, terrain(new Uint16Array(grid)), scale);
  const showLandmarks = createLandmarks(root, map.landmarks, scale, ground); createStores(root, url, ground); const buildings = createBuildings(root, scale, plain, ground);
  const models = createModels(); const surface = blendScenery(createSurface(), background.uniforms, true);
  const props = blendScenery(propMaterial(), background.uniforms);
  const pools = poolMaterial(); const halos = haloMaterial(); const snowbank = bankMaterial();
  drawCrossings(root, bridge, surface.deckMaterial);
  const pool = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const solids = createSolids(scale, bridge, params);
  const sidewalks = new Set();
  const railway = createRailway(railTracks, map.tileSize);
  const sports = createSports(ground, fields);
  const bixi = createBixi(props, ground, scale, solids, sidewalks);
  const fuel = createFuel();
  const hospital = map.landmarks.find(l => l.model === 'chum');
  const addSigns = await createSigns(map.tileSize).catch(() => null);
  const cycles = createCycleTracks(network, ground, (x,z) => bridge.onDeck(x,z,2) || solids.indoors(x*scale,z*scale));
  bridge.addPiers(solids);
  if (!plain) addStationWalls(solids, UNIT);
  const stats = { loaded: 0, total: 0, slowest: 0 };

  const trees = createTreeModels(models, root, props, furniture);
  const ivySeason = new THREE.Vector2(1,0);
  function setSeason(state) {
    ivySeason.set(state.snowCover,state.foliage);
    background.uniforms.distantSnow.value = state.snowCover;
    surface.setSeason(state);
    railway.setSeason(state);
    sports.setSeason(state);
    cycles.setSeason(state);
    snowbank.visible = state.snowCover >= .5;
    trees.setSeason(state);
  }
  const drawWreck = createWreckage(root, props, scale, road);
  let signals = []; // traffic lights: { x, z, turn, post }, post.broken once knocked down
  const drawn = new Map(); // where each parked car, cone, lamp and tree sits among the copies
  const axis = new THREE.Vector3(); const facing = new THREE.Quaternion(); const UP = new THREE.Vector3(0, 1, 0);
  const place = new THREE.Object3D(); const colour = new THREE.Color();
  function build(info, buffer) {
    const began = performance.now(); const tile = readTile(buffer); const group = new THREE.Group(); group.position.set(info.x, 0, info.z);
    const geo = new THREE.BufferGeometry();
    applyFurniture(tile, info, furniture);
    railway.reserve(tile, info, bridge.onDeck);
    park.apply(tile, info);
    sports.reserve(tile, info);
    courtParking(tile, info);
    populateCourt(tile,info);
    parking(tile, info.x, info.z); // one ordered list for the instances and collision bodies
    cycles.reserve(tile, info);
    fuel.reserve(tile, info);
    const panetClear = reservePanet(tile,info);
    const access = reserveHospitalAccess(hospital, tile, info);
    const bankAccess = reserveBankAccess(info, tile);
    const crossing = reserveViau(tile,info);
    const heads = tile.props.filter((p) => p.type === LAMP).map((p) => ({ x: p.x + Math.cos(p.turn) * LAMP_HEAD.out, y: LAMP_HEAD.up, z: p.z - Math.sin(p.turn) * LAMP_HEAD.out, size: 5, hex: 0xffa050 }));
    const plans = plain ? [] : viauPlans(info,tile);
    const panet = plain ? [] : panetPlans(info,tile);
    const replaced = buildings.on(info.x,info.z,map.tileSize);
    for (const plan of panet) replaced.push([plan.ring]);
    for (const plan of plans) replaced.push([plan.ring]);
    const [whole, banks] = splitBanks(tile, heads, (x, z) => access?.(x, z) || bankAccess?.(x,z) || panetClear?.(x,z) || crossing?.(x, z) || (panet.length && nearPanetDoor(panet,info.x+x,info.z+z)) || bridge.onDeck(info.x + x, info.z + z, 2)); const index = hidePlain(tile.verts, whole, info.x, info.z, replaced); // without the blocks that buildings/ replaces
    const storefronts = buildTileStores(info, tile.verts, index, ground, { group, solids, props });
    if (storefronts) group.add(new THREE.Mesh(storefronts, props));
    const finish = finishRoad(info, tile.streets);
    const { data, faces } = drape(tile.verts, index, info.x, info.z, ground, finish);
    bridge.restoreIce(data, info.x, info.z);
    const rails = railway.add(group, info, data, faces);
    geo.setAttribute('wall', new THREE.BufferAttribute(dressWalls(tile, data, finishes(info.x, info.z)), 2));
    const raw = new THREE.InterleavedBuffer(data, 5);
    geo.setAttribute('localHeight', new THREE.InterleavedBufferAttribute(raw, 1, 4));
    // The fourth number is two bytes, surface kind and seed. Kinds stay under 128 so it is never negative.
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(raw, 3, 0)).setAttribute('tag', new THREE.InterleavedBufferAttribute(raw, 1, 3));
    geo.setIndex(faces); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, surface); mesh.scale.setScalar(1 / UNIT); mesh.receiveShadow = true; group.add(mesh);
    if (banks) { liftGeometry(banks, ground, info.x, info.z); const b = new THREE.Mesh(banks, snowbank); b.receiveShadow = true; group.add(b); }
    for (const p of heads) p.y += road(info.x + p.x, info.z + p.z);
    const shining = [...heads, ...beacons(tile.verts).map((p) => ({ ...p, y: p.y + ground(info.x + p.x, info.z + p.z) }))];
    const halo = shining.length ? createHalos(shining, halos) : null; if (halo) group.add(halo); // lamps come first, in order
    addPanetBlock(group,info,panet,ground,solids,props,ivySeason);
    addViauBlock(group,info,plans,ground,solids,props);
    if (!plain) addPlexApproach(group, info, ground, solids, props);
    const bridges = park.crossings(group, info, tile, ground, props);
    const amenities = addParkAmenities(group, info, ground, solids, props);
    const panetStreet = addPanet(group,info,tile,ground,props);
    const viau = addViau(group,info,ground,solids,props,surface,plans);
    const pitches = sports.add(group, info, tile);
    const forecourts = fuel.add(group, info, tile, ground, props);
    const solid = solids.addTile(panetCollision(tile,info,panet), info.x, info.z); const { parked, loose, posts } = solid;
    const runs = sidewalkRuns(tile, info.x, info.z, scale, solids.indoors);
    for (const r of runs) sidewalks.add(r);
    bixi.add(group, info, runs);
    const signs = addSigns?.(group, info, ground);
    const tracks = cycles.add(group, info, tile, finish, surface);
    for (const p of tile.props) if (p.type === PROP.SIGNAL) signals.push({ solid, post: posts.get(p), x: (info.x + p.x) * scale, z: (info.z + p.z) * scale, turn: p.turn });
    trees.add(group, info, tile.props, posts, drawn, road);
    models.forEach((model, type) => {
      const mine = tile.props.filter((p) => p.type === type && !p.tree); if (!mine.length) return;
      const many = new THREE.InstancedMesh(model, props, mine.length); many.receiveShadow = false; const where = { many, x: info.x, z: info.z };
      mine.forEach((p, i) => {
        const x = info.x + p.x, z = info.z + p.z;
        if (type === CAR) {
          const height = bridge.height(parked[i].deck);
          place.position.set(p.x, height(x*scale,z*scale)/scale, p.z);
          align(place, height, x*scale, z*scale, p.turn);
        } else {
          place.position.set(p.x, road(x,z), p.z);
          place.rotation.set(0, p.turn, 0);
        }
        place.scale.setScalar(p.scale); place.updateMatrix(); many.setMatrixAt(i, place.matrix);
        if (type === PROP.CONE) drawn.set(loose[i], { many, i, x: info.x, z: info.z });
        const post = posts.get(p); if (post) drawn.set(post, { where, i });
        if (type !== CAR) return;
        setParkedShape(many, i, parked[i]);
        many.setColorAt(i, colour.setHex(PAINTS[p.variant % PAINTS.length])); drawn.set(parked[i], { many, i, x: info.x, z: info.z });
      });
      if (type === CAR) many.morphTexture.needsUpdate = true;
      many.computeBoundingSphere(); if (type === CAR || type === PROP.CONE) many.boundingSphere.radius += 40; group.add(many); // room to be shoved around
      if (type === LAMP) {
        const glow = new THREE.InstancedMesh(pool, pools, mine.length);
        heads.forEach((p, i) => {
          place.position.set(p.x, road(info.x + p.x, info.z + p.z) + 0.04, p.z);
          align(place, road, info.x + p.x, info.z + p.z, 0); place.scale.set(10, 1, 10);
          place.updateMatrix(); glow.setMatrixAt(i, place.matrix);
        });
        glow.computeBoundingSphere(); group.add(glow); where.halo = halo; where.glow = glow;
      }
    });
    // Tiles never move, and shoved cars and cones only change their copy's own matrix, so skip working out its position every frame.
    group.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });
    root.add(group); drawnMap?.addTile(tile, info.x, info.z, map.tileSize);
    stats.loaded++; stats.slowest = Math.max(stats.slowest, performance.now() - began);
    return { group, solid, info, runs, geo, own: [geo, viau, panetStreet, rails, banks, storefronts, tracks, signs, bridges, pitches, forecourts, ...amenities], x: info.x * scale, z: info.z * scale };
  }
  function drop({ group, solid, info, runs, own }) {
    trees.drop(group);
    bixi.drop(info);
    for (const r of runs) sidewalks.delete(r);
    root.remove(group); for (const g of own) g?.dispose(); group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); // the shapes of the copies are shared, so those stay
    for (const o of [...solid.parked, ...solid.loose]) drawn.delete(o); for (const p of solid.posts.values()) { drawn.delete(p); drawWreck.forget(p); }
    signals = signals.filter((s) => s.solid !== solid); solids.removeTile(solid); drawnMap?.removeTile(info.x, info.z); stats.loaded--;
  }

  const size = map.tileSize * scale; const nameOf = (x, z) => `${Math.floor(x / size)}_${Math.floor(-z / size)}`;
  // Keep the whole ready square inside the build radius at every scale.
  const minNear = Math.max(1000,buildRadius(size,size));
  const around = (see) => { const near = Math.max(minNear, see + 300); return { fetch: Math.max(2000, near + 600), near, far: near + 400 }; };
  const cells = new Map(map.tiles.map((t) => [nameOf(t.x * scale, t.z * scale), { info: t, x: t.x * scale, z: t.z * scale }]));
  root.add(createShore(cells, map.tileSize, surface));
  const stream = createStream({
    cells, size, ...around(0), build: (c, buffer) => build(c.info, buffer), drop,
    load: async ({ info }, signal) => {
      let r = await fetch(url + info.file, { signal }); let buffer = await r.arrayBuffer(); if (isTile(buffer)) return buffer;
      if (ONLINE) { r = await fetch(ONLINE + info.file, { signal }); buffer = await r.arrayBuffer(); if (isTile(buffer)) return buffer; }
      if (r.status >= 500) throw new Error(`${info.file}: ${r.status}`); // try again
      console.warn(`${info.file} is not there: the map ends here`); return null;
    },
  });
  const pause = () => new Promise((done) => { setTimeout(done, 4); });
  const fill = async (x, z, r) => { while (!stream.ready(x, z, r)) { stream.update(x, z); await pause(); } };
  await fill(start.x, start.z, size / 2); // enough to drive on
  let filled; const rest = new Promise((done) => { filled = done; });

  const reach = size * 0.75;
  return {
    setSeason, map, spawn, bridge, street, land, solids, sidewalks, bixi, stats, rest, buildings, get signals() { return signals; },
    /** For measuring: load everything within r metres of a place, wherever the car is. */
    fill, bounds, prepare: stream.prepare,
    hasTile: (x, z) => cells.has(nameOf(x, z)),
    dry(x, z) {
      const tile = stream.built.get(nameOf(x, z))?.result;
      return !!tile && dryGround(tile.geo, x / scale - tile.info.x, z / scale - tile.info.z);
    },
    /** Is there enough of the city around this place to drive on? */
    ready: (x, z, r = size) => stream.ready(x, z, r),
    /** Keeps the car on the map: the nearest allowed place to (x, z) for something that was at (px, pz). */
    keep(x, z, px, pz) {
      const i = Math.floor(px / size); const j = Math.floor(-pz / size); const there = (a, b) => cells.has(`${a}_${b}`);
      const nx = Math.min(there(i + 1, j) ? Infinity : (i + 1) * size - 3, Math.max(there(i - 1, j) ? -Infinity : i * size + 3, x));
      const nz = Math.min(there(i, j - 1) ? Infinity : -j * size - 3, Math.max(there(i, j + 1) ? -Infinity : -(j + 1) * size + 3, z));
      return cells.has(nameOf(nx, nz)) ? [nx, nz] : [px, pz];
    },
    /** Call every frame: brings in the tiles ahead, drops those behind, and hides the ones that the fog hides anyway. */
    update(x, z, see, carX = x, carZ = z) {
      stream.resize(around(see)); stream.update(carX, carZ); stats.total = stream.wanted(); if (filled && stream.ready(carX, carZ, Math.min(see, 480))) { filled(); filled = null; }
      const horizon = setHorizon(camera, scale, see, scene.fog.far);
      background(x, z, see, horizon, params);
      for (const { result: t } of stream.built.values()) t.group.visible = Math.hypot(t.x - x, t.z - z) < see + reach;
      trees.update(camera);
      showLandmarks(x, z, see, performance.now() / 1000, horizon);
      buildings.update(x, z, see, around(see).near);
    },
    /** Redraw everything that was hit; alpha blends between the last two physics steps. */
    moveLoose(alpha, time) {
      for (const p of solids.hurt) {
        if (!p.stale) continue;
        const { where, i } = drawn.get(p); const still = !solids.moving(p); drawWreck(p, { ...where, i }, still ? 1 : alpha, time); p.stale = !still; if (p.damage === 0) solids.hurt.delete(p);
      }
      for (const c of solids.cars) {
        if (!c.stale) continue;
        const { many, i, x, z } = drawn.get(c); const still = !solids.moving(c); const a = still ? 1 : alpha; c.stale = !still;
        place.position.set((c.px + (c.x - c.px) * a) / scale - x, 0, (c.pz + (c.z - c.pz) * a) / scale - z);
        const height = bridge.height(c.deck);
        const cx = (x + place.position.x)*scale, cz = (z + place.position.z)*scale;
        place.position.y = height(cx,cz)/scale;
        align(place, height, cx, cz, c.pyaw + (c.yaw - c.pyaw) * a + Math.PI / 2);
        if (c.py || c.y) tumble(place, c, a, 1 / scale);
        place.scale.setScalar(1); place.updateMatrix(); place.rotation.set(0, 0, 0); many.setMatrixAt(i, place.matrix); many.instanceMatrix.needsUpdate = true;
      }
      for (const o of solids.cones) {
        if (!o.stale) continue;
        const { many, i, x, z } = drawn.get(o); const still = !solids.moving(o); const a = still ? 1 : alpha; o.stale = !still;
        place.position.set((o.px + (o.x - o.px) * a) / scale - x, (o.py + (o.y - o.py) * a) / scale, (o.pz + (o.z - o.pz) * a) / scale - z);
        place.quaternion.setFromAxisAngle(axis.set(o.dirZ, 0, -o.dirX), o.ptilt + (o.tilt - o.ptilt) * a).multiply(facing.setFromAxisAngle(UP, o.turn));
        place.scale.setScalar(o.size / scale); place.updateMatrix(); many.setMatrixAt(i, place.matrix); many.instanceMatrix.needsUpdate = true;
      }
      place.rotation.set(0, 0, 0); // tiles still loading turn it about y only
    },
  };
}
