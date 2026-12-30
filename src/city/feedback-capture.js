import { gamePosition } from './feedback-data.js';

const WINDOW_MS = 15000;
const EVENTS = new Set(['restart', 'teleport', 'collision', 'launch', 'land', 'error', 'rejection', 'contextlost']);
const rounded = (n, limit, min = -limit) => Number.isFinite(n) ? Math.round(Math.max(min, Math.min(limit, n)) * 100) / 100 : 0;

// Each entry stays local. Convert monotonic timestamps to ages only when the
// player opens a report. A paused game doesn't generate samples or fill gaps.
function historyBuffer(limit) {
  const entries = new Array(limit);
  let next = 0;
  return {
    push(row) {
      entries[next] = row;
      next = (next + 1) % limit;
    },
    recent(now) {
      const rows = [];
      for (let i = 0; i < limit; i++) {
        const entry = entries[(next + i) % limit];
        if (entry && now - entry[0] <= WINDOW_MS) rows.push([Math.round(now - entry[0]), ...entry.slice(1)]);
      }
      return rows;
    },
  };
}

export function createTrace(clock = () => performance.now()) {
  const samples = historyBuffer(150), events = historyBuffer(32);
  let due = -Infinity;
  return {
    event(code) {
      if (EVENTS.has(code)) events.push([clock(), code]);
    },
    sample(car, input, scale, burning) {
      const now = clock();
      if (now < due) return;
      due = (now - due >= 100 ? now : due) + 100;
      // Explicit allowlist. Never retain the input device, keys, DOM, or error details.
      const flags = (input.drift ? 1 : 0) | (input.horn ? 2 : 0) | (input.nitro ? 4 : 0)
        | (car.airborne ? 8 : 0) | (burning ? 16 : 0);
      const heading = gamePosition(car, scale).heading;
      samples.push([now, rounded(car.x / scale, 100000), rounded(car.z / scale, 100000),
        Number.isFinite(heading) ? heading : 0, rounded(car.speed, 2000), rounded(car.elevation / scale, 5000, -1000),
        rounded(input.steer, 1), rounded(input.throttle, 1, 0), rounded(input.brake, 1, 0), flags]);
    },
    snapshot() {
      const now = clock();
      return { samples: samples.recent(now), events: events.recent(now) };
    },
  };
}

// WebGL's drawing buffer is transient. Render and copy it synchronously,
// without preserving every frame or reading the surrounding page.
export function gameScreenshot(canvas, render) {
  try {
    const { width, height } = canvas;
    if (!width || !height) return null;
    const image = document.createElement('canvas');
    const ctx = image.getContext('2d', { alpha: false });
    const fit = Math.min(1, 960 / Math.max(width, height), 540 / Math.min(width, height));
    render();
    for (const [factor, quality] of [[1, .82], [1, .62], [.75, .55], [.5, .45]]) {
      image.width = Math.max(1, Math.floor(width * fit * factor));
      image.height = Math.max(1, Math.floor(height * fit * factor));
      ctx.drawImage(canvas, 0, 0, image.width, image.height);
      const url = image.toDataURL('image/jpeg', quality);
      const prefix = 'data:image/jpeg;base64,';
      if (url.startsWith(prefix) && url.length > prefix.length && url.length - prefix.length <= 128 * 1024) return url;
    }
  } catch { /* Unsupported or unavailable canvas. Report without a blank image. */ }
  return null;
}

export function createFeedbackCapture({ canvas, render, car, scale, city }) {
  const trace = createTrace();
  window.addEventListener('error', () => trace.event('error'));
  window.addEventListener('unhandledrejection', () => trace.event('rejection'));
  canvas.addEventListener('webglcontextlost', () => trace.event('contextlost'));
  const retake = () => gameScreenshot(canvas, render);
  return {
    event: trace.event,
    sample: trace.sample,
    snapshot: () => ({
      position: gamePosition(car, scale), street: city.solids.street(car.x, car.z),
      trace: trace.snapshot(), screenshot: retake(), retake,
    }),
  };
}
