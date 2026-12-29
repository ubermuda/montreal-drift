// One material for the ground and every building. Colours, windows and snow are
// worked out in the shader from position, so tiles carry no textures or normals.
import * as THREE from 'three';

const shader = /* glsl */`
  float hash(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }

  // A random tone for each triangle of a grid: the same cut-paper look as the models.
  float facet(vec2 p, float size) {
    vec2 q = vec2(p.x + p.y * .5, p.y * .866) / size, i = floor(q), f = q - i;
    return hash(vec3(i, step(f.x, f.y) + 1.0));
  }

  // Ground kinds: road, sidewalk, snow, park, plaza, (snowbank), ice, race track kerb (red, or white if seed is 1). The road is plain packed snow on purpose: no shine, no fine grain.
  vec3 ground(float kind, float seed, vec2 p) {
    float soft = max(fwidth(p.x), fwidth(p.y));
    vec3 c = kind < .5 ? vec3(.27, .26, .46) : kind < 1.5 ? vec3(.48, .46, .68) : kind < 2.5 ? vec3(.60, .58, .80)
      : kind < 3.5 ? vec3(.63, .62, .84) : kind < 4.5 ? vec3(.52, .48, .70) : kind < 6.5 ? vec3(.33, .42, .68) : seed < .5 ? vec3(.62, .13, .24) : vec3(.80, .76, .92);
    c *= 1.0 + (facet(p, 4.5) - .5) * .13 * (1.0 - smoothstep(.8, 3.0, soft));
    if (kind < .5) { // scattered flakes of loose snow, big enough to read as shapes and to show speed
      vec2 g = p / 1.7, i = floor(g), f = g - i - .5; float r = hash(vec3(i, 5.0));
      f += (vec2(r, fract(r * 17.0)) - .5) * .5; float turn = r * 40.0; f = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * f;
      float fleck = step(abs(f.x) * 1.0 + abs(f.y) * 2.2, .05 + .15 * fract(r * 31.0)) * step(.6, fract(r * 7.0));
      c = mix(c, vec3(.42, .41, .64), fleck * .75 * (1.0 - smoothstep(.12, .5, soft)));
    }
    return c;
  }

  // A house of one or two floors: a window every few metres on each, here and there a door, plain wall above.
  vec3 house(float floors, float seed, vec3 p, vec3 n, inout vec3 glow) {
    vec2 along = normalize(vec2(-n.z, n.x)); float u = dot(p.xz - vCorner.xz, along), r = hash(vec3(seed, 7.0, 3.0)), r2 = hash(vec3(seed, 11.0, 5.0));
    vec3 body = (r < .4 ? vec3(.17, .065, .11) : r < .7 ? vec3(.15, .125, .24) : vec3(.10, .085, .20)) * (1.0 + .5 * r2);
    vec2 g = vec2(u / 3.7, (p.y - .35) / 2.8), id = floor(g), at = fract(g), w = fwidth(g); float side = seed + floor(along.x * 7.0 + .5) * 17.0, h = hash(vec3(id + 400.0, side));
    float door = step(id.y, .5) * step(.80, hash(vec3(id.x + 700.0, side, 2.0)));
    vec2 f = abs(at - vec2(.5, mix(.54, .36, door))) * 2.0, open = mix(vec2(.46, .52), vec2(.27, .72), door), edge = smoothstep(open + w, open - w, f), rim = smoothstep(open + .09 + w, open + .09 - w, f);
    float here = step(0.0, g.y) * step(g.y, floors), pane = edge.x * edge.y * here, frame = rim.x * rim.y * here;
    float on = step(.70, h) * (1.0 - door), bar = 1.0 - .75 * step(f.x, .06) * (1.0 - door) * (1.0 - smoothstep(.04, .14, max(w.x, w.y)));
    vec3 col = mix(mix(body, vec3(.42, .38, .58), frame), mix(vec3(.07, .045, .13), vec3(.26, .07, .13), door), pane * bar);
    glow += mix(vec3(.95, .42, .16), vec3(1.0, .70, .30), fract(h * 57.0)) * pane * bar * on * mix(1.05, .8, at.y); return col;
  }

  // Returns the wall colour; adds window light to glow.
  vec3 wall(float style, float seed, vec3 p, vec3 n, inout vec3 glow) {
    vec2 along = normalize(vec2(-n.z, n.x));
    float u = dot(p.xz - vCorner.xz, along), r = hash(vec3(seed, 7.0, 3.0)), r2 = hash(vec3(seed, 11.0, 5.0));
    vec3 body, pane; vec2 size, open; float lit; // cell in metres, window share of the cell, share of windows lit
    if (style < 16.5)      { body = mix(vec3(.105,.035,.085), vec3(.16,.06,.10), r); pane = vec3(.050,.026,.085); size = vec2(3.0, 3.5); open = vec2(.52, .60); lit = .20; }
    else if (style < 17.5) { body = mix(vec3(.050,.045,.150), vec3(.085,.065,.17), r); pane = vec3(.085,.040,.105); size = vec2(3.4, 3.6); open = vec2(.80, .60); lit = .18; }
    else if (style < 18.5) { body = mix(vec3(.030,.035,.125), vec3(.045,.060,.17), r); pane = vec3(.050,.050,.155); size = vec2(2.8, 3.8); open = vec2(.86, .80); lit = .17; }
    else                   { body = mix(vec3(.13,.095,.19), vec3(.17,.125,.21), r); pane = vec3(.055,.035,.110); size = vec2(3.8, 4.2); open = vec2(.42, .64); lit = .18; }
    body *= 1.35 + .5 * r2; pane *= 1.4;
    vec2 g = vec2(u, p.y - 4.4) / size, id = floor(g), at = fract(g), f = abs(at - .5) * 2.0;
    vec2 w = fwidth(g);
    vec2 edge = smoothstep(open + w, open - w, f);
    float window = edge.x * edge.y * step(0.0, g.y);
    float h = hash(vec3(id + 400.0, seed + floor(along.x * 7.0 + .5) * 17.0));
    float on = step(1.0 - lit, h), tint = fract(h * 57.0);
    vec3 warm = mix(vec3(.95, .36, .12), vec3(1.0, .68, .26), tint);
    // A bar down the middle of each window, and light that is stronger near the floor.
    float near = 1.0 - smoothstep(.04, .14, max(w.x, w.y));
    float bar = 1.0 - .75 * near * step(f.x, .045);
    float shade = mix(1.0, mix(1.12, .80, at.y), near);
    vec3 pattern = mix(body, pane, window * bar);
    // Far away the windows get smaller than a pixel: blend to their average instead of flickering.
    float far = smoothstep(.45, 1.1, max(w.x, w.y)), share = open.x * open.y;
    vec3 col = mix(pattern, mix(body, pane, share), far);
    float above = smoothstep(4.0, 6.0, p.y);
    glow += warm * mix(window * on * bar * shade, share * lit * above, far);
    // Street level: shop windows on some buildings, a plain base on the rest.
    if (p.y < 4.4) {
      float shop = step(.45, r2), sw = floor(u / 5.0), sf = abs(fract(u / 5.0) - .5) * 2.0;
      float glass = step(sf, .80) * step(.5, p.y) * step(p.y, 3.3) * shop, open2 = step(.42, hash(vec3(sw + 300.0, seed, 9.0)));
      float post = 1.0 - .8 * step(abs(sf - .4), .02);
      col = mix(body * .8, pane, glass * post);
      glow += mix(vec3(1.0, .62, .24), vec3(.85, .27, .42), step(.82, hash(vec3(sw + 300.0, seed, 21.0)))) * glass * open2 * post * mix(1.0, .72, p.y / 3.3);
      if (p.y > 3.5 && shop > .5) col = mix(body * .6, vec3(.60, .58, .80), step(4.05, p.y)); // awning with snow on it
    }
    return col;
  }
`;

export function createSurface() {
  const m = new THREE.MeshLambertMaterial({ flatShading: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tag, localHeight; varying vec3 vAt; varying vec3 vNear; flat varying vec3 vCorner; flat varying float vTag;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = vCorner = vec3(position.x, localHeight, position.z) / 64.0; vTag = tag;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvNear = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; varying vec3 vNear; flat varying vec3 vCorner; flat varying float vTag;\n${shader}`)
      .replace('#include <color_fragment>', `
        float kind = floor(vTag / 256.0), seed = vTag - kind * 256.0;
        // Slopes are taken from the camera, where numbers are small: from the tile's centre they were too coarse up close.
        vec3 n = normalize(cross(dFdx(vNear), dFdy(vNear))), lights = vec3(0.0);
        if (kind < 15.5) diffuseColor.rgb = ground(kind, seed, vNear.xz + cameraPosition.xz); // world position, so the pattern runs on across tiles
        else if (abs(n.y) > .55) diffuseColor.rgb = vec3(.60, .58, .80);
        else if (kind > 19.5) diffuseColor.rgb = house(kind - 19.0, seed, vAt, n, lights);
        else diffuseColor.rgb = wall(kind, seed, vAt, n, lights);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lights;');
  };
  return m;
}
