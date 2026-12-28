// Reads one map tile. Plain data in, plain arrays out: no three.js here.
//
// Little-endian, positions in 1/64 m from the tile's centre, +x east, +z south:
//   header  "CTY1", then 7 x u32: vertices, indices, bytes per index, props,
//           footprint rings, footprint corners, bytes of JSON
//   vertices  i16 x, y, z, then u8 seed and u8 surface kind
//   indices   u16 or u32, padded to 4 bytes
//   props     u8 type, variant, turn (1/256), scale (percent), i16 x, z
//   rings     u16 corners in each ring, padded to 4 bytes
//   corners   i16 x, z: building outlines at street level, for collisions
//   JSON      { streets: [name, kind, width, [x, z, ...]], places: [name, kind, x, z] } in world metres
export const UNIT = 64;
/** Prop types, in the order of tools/map/make_tiles.py and of the models in models.js. */
export const PROP = { CONIFER: 0, BARE_TREE: 1, LIT_TREE: 2, LAMP: 3, SIGNAL: 4, HYDRANT: 5, CONE: 6, METRO: 7, CAR: 8 };

export const isTile = (buffer) => buffer.byteLength >= 32 && new Uint32Array(buffer, 0, 1)[0] === 0x31595443;

export function readTile(buffer) {
  const head = new Uint32Array(buffer, 0, 8);
  if (!isTile(buffer)) throw new Error('Not a map tile');
  const [, vertices, indices, wide, props, rings, corners, text] = head;
  let at = 32;
  const take = (Type, n) => { const a = new Type(buffer, at, n); at = Math.ceil((at + a.byteLength) / 4) * 4; return a; };
  const verts = take(Int16Array, vertices * 4);
  const index = take(wide === 4 ? Uint32Array : Uint16Array, indices);
  const propBytes = take(Uint8Array, props * 8); const propPos = new Int16Array(buffer, propBytes.byteOffset, props * 4);
  const list = Array.from({ length: props }, (_, i) => ({
    type: propBytes[i * 8], variant: propBytes[i * 8 + 1], turn: (propBytes[i * 8 + 2] / 256) * Math.PI * 2, scale: propBytes[i * 8 + 3] / 100,
    x: propPos[i * 4 + 2] / UNIT, z: propPos[i * 4 + 3] / UNIT,
  }));
  const ringSizes = take(Uint16Array, rings); const cornerPos = take(Int16Array, corners * 2);
  return { verts, index, props: list, ringSizes, corners: cornerPos, ...JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, at, text))) };
}
