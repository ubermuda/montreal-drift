// Centre in unstretched map metres, k in CSS pixels per metre. Device
// pixel ratio affects rasterisation only, never the point sent to the car.
const clamp = (n, a, b) => Math.max(a, Math.min(n, b));

export function createView(bounds) {
  const { x0, z0, x1, z1 } = bounds;
  const view = { w: 1, h: 1, x: 0, z: 0, k: 1 };
  let fit = 0;
  function centre(x, z, k) {
    view.x = clamp(x, x0, x1);
    view.z = clamp(z, z0, z1);
    view.k = clamp(k, fit, 5);
  }
  function reset() { centre((x0+x1)/2, (z0+z1)/2, fit); }
  function resize(w, h) {
    const full = !fit || view.k === fit;
    view.w = w; view.h = h;
    fit = 0.96 * Math.min(w/(x1-x0), h/(z1-z0));
    if (full) reset();
    else centre(view.x, view.z, view.k);
  }
  function point(u, v) {
    return { x: view.x + (u-view.w/2)/view.k, z: view.z + (v-view.h/2)/view.k };
  }
  function pixel({ x, z }) {
    return [view.w/2 + (x-view.x)*view.k, view.h/2 + (z-view.z)*view.k];
  }
  // Keep the old pointer (or pinch midpoint) under the new one.
  function move(u, v, nextU, nextV, factor = 1) {
    const anchor = point(u,v);
    const k = clamp(view.k*factor, fit, 5);
    centre(anchor.x - (nextU-view.w/2)/k, anchor.z - (nextV-view.h/2)/k, k);
  }
  return { view, resize, reset, centre, pixel, point, move };
}

// Only run in the GPS worker after zooming in. Include roads crossing the
// viewport even when neither endpoint is visible.
export function nearbyRoads({ edges, names }, { x0, z0, x1, z1 }) {
  const roads = [];
  for (const { name, kind, line } of edges) {
    for (let i = 2; i < line.length; i += 2) {
      if (Math.max(line[i-2],line[i]) < x0 || Math.min(line[i-2],line[i]) > x1 ||
          Math.max(line[i-1],line[i+1]) < z0 || Math.min(line[i-1],line[i+1]) > z1) continue;
      roads.push({ name:names[name], kind, line });
      break;
    }
  }
  return roads;
}
