// One material for the ground and every building. Colours, windows and snow are
// worked out in the shader from position, so tiles carry no textures or normals.
import * as THREE from 'three';
import { facadeShader } from './facade.js';

const shader = /* glsl */`
  uniform vec4 season; // snow cover, wet road, ice glaze, autumn
  float hash(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }

  // A random tone for each triangle of a grid: the same cut-paper look as the models.
  float facet(vec2 p, float size) {
    vec2 q = vec2(p.x + p.y * .5, p.y * .866) / size, i = floor(q), f = q - i;
    return hash(vec3(i, step(f.x, f.y) + 1.0));
  }

  // OSM describes material, not colour. Estimate packed wheel-worn earth,
  // loose aggregate, generic unpaved, pale concrete and small stone blocks.
  // Anchor the grain in world space and fade it out before it can shimmer.
  vec3 roadFinish(float finish, vec2 p, float soft) {
    bool loose = finish < 3.5;
    vec3 dry = finish < 1.5 ? vec3(.39,.21,.115) : finish < 2.5 ? vec3(.335,.30,.285)
      : finish < 3.5 ? vec3(.31,.235,.19) : finish < 4.5 ? vec3(.32,.325,.385) : vec3(.29,.21,.245);
    vec3 snow = finish < 1.5 ? vec3(.48,.36,.365) : finish < 2.5 ? vec3(.43,.405,.485)
      : finish < 3.5 ? vec3(.405,.345,.395) : finish < 4.5 ? vec3(.375,.365,.54) : vec3(.37,.31,.455);
    float grainTone = facet(p, loose ? 1.8 : 4.5);
    vec3 c = mix(dry, snow, season.x);
    c *= 1.0 + (grainTone-.5) * (loose ? .24 : .12);
    if (soft < .22 && loose) {
      float size = finish < 1.5 ? .44 : .23;
      float grit = facet(p, size) - .5;
      c *= 1.0 + grit * (finish < 1.5 ? .18 : .52) * (1.0 - smoothstep(.035,.22,soft));
    } else if (soft < .14 && finish > 4.5) {
      vec2 q = p / vec2(.48,.26);
      q.x += .5 * mod(floor(q.y),2.0);
      vec2 seam = abs(fract(q)-.5);
      c *= 1.0 - .3 * smoothstep(.4,.49,max(seam.x,seam.y)) * (1.0-smoothstep(.02,.14,soft));
    }
    c = mix(c, vec3(.60,.58,.80), season.x * .45 * smoothstep(.64,.96,grainTone));
    c *= 1.0 - .30 * season.y;
    return mix(c, vec3(.25,.32,.52), .48 * season.z);
  }

  // Ground kinds: road, sidewalk, snow, park, plaza, (snowbank), ice, race track kerb (red, or white if seed is 1). The road is plain packed snow on purpose: no shine, no fine grain.
  vec3 ground(float kind, float seed, vec2 p) {
    float soft = max(fwidth(p.x), fwidth(p.y));
    if (kind < .5 && seed > .5) return roadFinish(seed, p, soft);
    if (kind > 7.5) return mix(vec3(.21,.17,.20), vec3(.46,.45,.63), season.x); // pond edge
    vec3 c = kind < .5 ? vec3(.27, .26, .46) : kind < 1.5 ? vec3(.48, .46, .68) : kind < 2.5 ? vec3(.60, .58, .80)
      : kind < 3.5 ? vec3(.63, .62, .84) : kind < 4.5 ? vec3(.52, .48, .70) : kind < 6.5 ? vec3(.33, .42, .68) : seed < .5 ? vec3(.62, .13, .24) : vec3(.80, .76, .92);
    if (season.x < 1.0 && kind < 6.5) {
      vec3 grass = mix(vec3(.16,.31,.22), vec3(.40,.28,.17), season.w);
      vec3 bare = kind < .5 ? vec3(.165,.16,.235) : kind < 1.5 ? vec3(.39,.36,.45)
        : kind < 3.5 ? grass : kind < 4.5 ? vec3(.42,.36,.39) : vec3(.10,.23,.39);
      c = mix(bare, c, season.x);
    }
    c *= 1.0 + (facet(p, 4.5) - .5) * .13 * (1.0 - smoothstep(.8, 3.0, soft));
    if (kind < .5 && season.x > 0.0) { // scattered flakes of loose snow, big enough to read as shapes and to show speed
      vec2 g = p / 1.7, i = floor(g), f = g - i - .5; float r = hash(vec3(i, 5.0));
      f += (vec2(r, fract(r * 17.0)) - .5) * .5; float turn = r * 40.0; f = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * f;
      float fleck = step(abs(f.x) * 1.0 + abs(f.y) * 2.2, .05 + .15 * fract(r * 31.0)) * step(.6, fract(r * 7.0));
      c = mix(c, vec3(.42, .41, .64), fleck * season.x * .75 * (1.0 - smoothstep(.12, .5, soft)));
    }
    if (kind < .5 && season.y + season.z > 0.0) {
      // Broad, faceted sky highlights at grazing angles. No reflection pass.
      float sheen = 1.0 - abs(normalize(vNear).y);
      float wetness = facet(p, 3.5);
      vec3 asphalt = mix(vec3(.07,.065,.13), vec3(.23,.32,.49), season.z);
      c = asphalt + vec3(.24,.23,.38) * sheen * sheen * (.35 + .65 * wetness);
    }
    return c;
  }

`;

// Raised roads have vertex colours instead of tile tags. Both bridge
// builders reserve #8e8abe for asphalt. Keep their original finish at rest.
export function createDeckMaterial(season) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.season = { value: season };
    s.uniforms.deckPaint = { value: new THREE.Color(0x8e8abe) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNear;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvNear = (modelMatrix * vec4(position,1.0)).xyz - cameraPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vNear;
      uniform vec3 deckPaint;
      ${shader}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (season.x < 1.0 || season.y + season.z > 0.0) {
          vec3 pavement = ground(0.0, 0.0, vNear.xz + cameraPosition.xz);
          if (distance(vColor.rgb, deckPaint) < .001) diffuseColor.rgb = pavement;
          else if (vColor.b > .7) diffuseColor.rgb *= .55 + .45 * season.x;
        }`);
  };
  return m;
}

export function createSurface() {
  const m = new THREE.MeshLambertMaterial({ flatShading: true });
  const season = new THREE.Vector4(1, 0, 0, 0);
  m.deckMaterial = createDeckMaterial(season);
  m.setSeason = ({ snowCover, road, foliage }) => season.set(snowCover, Number(road === 'wet'), Number(road === 'ice'), foliage);
  m.onBeforeCompile = (s) => {
    s.uniforms.season = { value: season };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tag, localHeight; attribute vec2 wall; flat varying vec2 vWall; varying vec3 vAt; varying vec3 vNear; flat varying vec3 vCorner; flat varying float vTag;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = vCorner = vec3(position.x, localHeight, position.z) / 64.0; vTag = tag; vWall = wall / 64.0;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvNear = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; varying vec3 vNear; flat varying vec3 vCorner; flat varying float vTag;\n${shader}${facadeShader}`)
      .replace('#include <color_fragment>', `
        float kind = floor(vTag / 256.0), seed = vTag - kind * 256.0;
        // Slopes are taken from the camera, where numbers are small: from the tile's centre they were too coarse up close.
        vec3 n = normalize(cross(dFdx(vNear), dFdy(vNear))), lights = vec3(0.0);
        if (kind < 15.5) diffuseColor.rgb = ground(kind, seed, vNear.xz + cameraPosition.xz); // world position, so the pattern runs on across tiles
        else if (abs(n.y) > .55) diffuseColor.rgb = mix(vec3(.26,.23,.32), vec3(.60,.58,.80), season.x);
        else {
          float finish = kind - 24.0;
          diffuseColor.rgb = facade(mod(finish, 9.0), step(8.5, finish), seed, vAt, n, lights);
        }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lights;');
  };
  return m;
}
