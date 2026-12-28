# The drawing tools

`model.js` exports one function. It gets everything it needs and imports nothing:

```js
export default function model({ s, outline, height, front, left, right, C }) {
  s.prism(outline, 0, height, C.stone);
}
```

**Directions**, in metres: `+x` is the front, towards the street. `+z` is on the right as the building looks out, so on your left when you stand in front of it. `y` is up, 0 is the street.

| You get | |
|---|---|
| `s` | the drawing: everything below |
| `outline`, `outlines` | the measured outline `[[x, z], ...]`; all of them if the building has several parts |
| `height` | measured height |
| `front`, `back`, `left`, `right` | how far the outline reaches: `front` and `right` are the largest x and z |
| `C` | colours: `stone pale trim dark rubble white slate snow tin copper bronze rust wood gold pane warm cool blue steel bulb`. Any `0xrrggbb` works too |
| `rect(x0, x1, z0, z1)`, `square(x, z, r)`, `round(x, z, r, sides)` | outlines to draw on |
| `chance(x, y, z)` | 0 to 1, the same every time |

## Solid shapes

| | |
|---|---|
| `s.prism(ring, y0, y1, colour, top, inset)` | straight walls on an outline. `top` colours the flat top (snow; `null` for none), `inset` 0 to 1 makes it narrower upwards |
| `s.box(x0, x1, y0, y1, z0, z1, colour, top, inset)` | the same on a rectangle |
| `s.gable(x0, x1, z0, z1, y0, y1, 'x' or 'z', roof, wall, hip)` | a pitched roof; the letter is the direction of the ridge, `hip` pulls its ends in by so many metres |
| `s.lathe(x, z, [[radius, y], ...], sides, colour or one per step, { glow })` | round things from the bottom up: domes, columns, turrets |
| `s.bar([x, y, z], [x, y, z], r, colour, glow)` | a straight bar: masts, railings |
| `s.face([[x, y, z], ...], out, colour, glow)` | any flat face; `out` is a direction on the side it is seen from |

## On walls

`(nx, nz)` is the way the wall faces: `1, 0` is the front, `0, 1` the right.

| | |
|---|---|
| `s.windows(ring, [[y, h, 'flat' or 'round' or 'gothic'], ...], { every, w, lit, skip })` | rows of windows on every wall of an outline. `lit` is the share with the light on, `skip(x, z, nx, nz)` leaves some out |
| `s.pane(x, y, z, nx, nz, w, h, colour, glow, shape)` | one window or door, standing on `y` |
| `s.disc(x, y, z, nx, nz, r, colour, glow)`, `s.clock(x, y, z, nx, nz, r)` | round things on a wall |

## With textures

| | |
|---|---|
| `s.paper(ring, y0, y1, 'red-brick', { tint, top })` | walls like `prism`, covered with a texture that repeats |
| `s.sheet(points, out, 'fieldstone', { tint })` | a flat face like `face`: gables, roofs |
| `s.picture(x, y, z, nx, nz, w, h, 'paned-window')` | the texture once, like `pane`: a sign, a mural |

There are `fieldstone`, `red-brick` and `paned-window`, and whatever else is in `textures/`.

## Light

`glow` goes from 0 to 1: how much something shines by itself. `s.light(from, to, power, colour)` lights everything drawn after it from below, fading between those
two heights, and `s.light()` turns that off.

## When something looks wrong

- **It flickers:** two faces share a plane. Move one out by 10 cm; `pane` and `picture` already stand 12 and 14 cm off the wall.
- **A face is missing:** `out` points the wrong way.
- **Windows are left and right swapped:** see the directions above.
