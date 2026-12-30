import { t } from '../i18n.js';
import { clip, short } from './minimap.js';
import { createView } from './gps-view.js';

const ink = '#191725', cream = '#faf6ed', landingColour = '#ffbd85', pickColour = '#c5bfd1';

export function createGpsMap(canvas, minimap, car, roads, select) {
  const { view, point, pixel, move, centre, reset, resize } = createView(minimap.bounds);
  const c = canvas.getContext('2d');
  let active = false, frame, timer, detail, requested, landing, generation = 0;
  const pointers = new Map();
  let tap;

  function paint() {
    frame = null;
    const { x,z,k,w,h } = view;
    const ratio = Math.min(devicePixelRatio, 2);
    const width = Math.round(w*ratio), height = Math.round(h*ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width; canvas.height = height;
    }
    const overview = minimap.overview;
    c.setTransform(ratio,0,0,ratio,0,0);
    c.fillStyle = overview ? '#365789' : ink; c.fillRect(0,0,w,h);
    c.save(); c.translate(w/2,h/2); c.scale(k,k); c.translate(-x,-z);
    if (overview) for (const [colour,path] of overview.fills) { c.fillStyle = colour === ink ? '#282535' : colour; c.fill(path); }
    c.lineCap = c.lineJoin = 'round';
    const streets = detail ?? overview?.streets ?? [];
    for (const street of streets) {
      const width = street.rank === 3 ? 2 : street.rank === 2 ? 1.35 : 0.9;
      c.lineWidth = width * Math.max(1,Math.min(3,2*k)) / k;
      c.strokeStyle = street.rank === 3 ? '#dbcaef' : street.rank === 2 ? '#9384bf' : '#655887';
      c.stroke(street.path);
    }
    c.restore();

    const used = [];
    function label(name, u, v, colour) {
      const r = c.measureText(name).width/2 + 6;
      // Reserve room for the compass, map controls and scale bar.
      if ((v < 50 && u-r < 54) || (v < 198 && u+r > w-73) || (v > h-48 && u-r < 110)) return;
      if (u < r || u+r > w || v < 10 || v > h-10 || used.some(([a,b,d]) => Math.abs(a-u) < r+d && Math.abs(b-v)<22)) return;
      used.push([u,v,r]); c.fillStyle = colour; c.strokeText(name,u,v); c.fillText(name,u,v);
    }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = ink;
    c.font = 'bold 13px system-ui';
    for (const [name,x,z] of minimap.labels) label(name,...pixel({x,z}),cream);
    if (k > 0.09) {
      const best = new Map();
      for (const { name,line } of streets) {
        if (!name) continue;
        for (let i = 2; i < line.length; i += 2) {
          const p = clip(...pixel({x:line[i-2],z:line[i-1]}),...pixel({x:line[i],z:line[i+1]}),0,0,w,h);
          if (!p) continue;
          const length = Math.hypot(p[0]-p[2],p[1]-p[3]);
          if (length > (best.get(name)?.length ?? 18)) best.set(name,{length,u:(p[0]+p[2])/2,v:(p[1]+p[3])/2});
        }
      }
      c.font = '12px system-ui';
      for (const [name,{u,v}] of [...best].sort((a,b)=>b[1].length-a[1].length)) label(short(name),u,v,'#e6def7');
    }
    function dot(at, colour, r) {
      c.beginPath(); c.arc(...pixel(at),r,0,2*Math.PI); c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
      c.fillStyle = colour; c.fill();
    }
    dot(car,'#ff5073',6);
    if (requested && landing) {
      c.beginPath(); c.moveTo(...pixel(requested)); c.lineTo(...pixel(landing));
      c.setLineDash([4,4]); c.lineWidth = 2; c.strokeStyle = landingColour; c.stroke(); c.setLineDash([]);
    }
    if (requested) dot(requested,pickColour,8);
    if (landing) dot(landing,landingColour,6);
    // Scale bar is measured against the same CSS-pixel transform as the pin.
    const m = [1,2,5,10,20,50,100,200,500,1000,2000,5000,10000].filter(d=>d*k<84).at(-1);
    if (!overview && !detail) {
      c.font = 'bold 12px system-ui'; c.fillStyle = cream;
      c.fillText(t('Overview unavailable · zoom for streets', 'Aperçu indisponible · zoome pour voir les rues'),w/2,h-54,w-20);
    }
    c.fillStyle = ink; c.fillRect(7,h-38,100,31); c.fillStyle = cream;
    c.font = '600 12px system-ui'; c.textAlign = 'left';
    c.fillText(m >= 1000 ? m/1000+' km' : m+' m',15,h-26); c.fillRect(15,h-17,m*k,2);
  }

  function render() { if (active && !frame) frame = requestAnimationFrame(paint); }
  minimap.overviewReady.then(render);
  function refresh() {
    const mine = ++generation;
    clearTimeout(timer);
    const { w,h,k } = view;
    if (Math.max(w,h)/k > 3800) detail = null;
    render();
    // Coalesce drags and wheel events. The existing overview remains usable
    // while waiting for the GPS network or when the worker is unavailable.
    timer = setTimeout(async () => {
      if (Math.max(w,h)/k <= 3800) {
        const a = point(-40,-40), b = point(w+40,h+40);
        try {
          const found = await roads({x0:a.x,z0:a.z,x1:b.x,z1:b.z});
          if (mine !== generation) return;
          detail = found.map(({name,kind,line}) => {
            const path = new Path2D(); path.moveTo(line[0],line[1]);
            for (let i=2; i<line.length; i+=2) path.lineTo(line[i],line[i+1]);
            return { name, line, path, rank:/^(motorway|trunk|primary)$/.test(kind) ? 3 : /^(secondary|tertiary)$/.test(kind) ? 2 : 1 };
          });
        } catch { if (mine !== generation) return; detail = null; }
        render();
      }
    },100);
  }
  function measure() { resize(canvas.clientWidth,canvas.clientHeight); refresh(); }
  const observer = new ResizeObserver(() => { if (active) measure(); });
  function local(e) { const b = canvas.getBoundingClientRect(); return [e.clientX-b.left,e.clientY-b.top]; }
  function gesture() {
    const [a,b=a] = pointers.values();
    return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))];
  }
  canvas.onpointerdown = e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    canvas.focus({preventScroll:true}); canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,local(e)); tap = pointers.size === 1 ? local(e) : null;
  };
  canvas.onpointermove = e => {
    if (!pointers.has(e.pointerId)) return;
    const pos = local(e);
    if (tap && Math.hypot(tap[0]-pos[0],tap[1]-pos[1]) < 5) return;
    tap = null;
    const [u,v,d] = gesture(); pointers.set(e.pointerId,pos);
    const [a,b,r] = gesture(); move(u,v,a,b,r/d); refresh();
  };
  canvas.onpointerup = e => {
    if (pointers.delete(e.pointerId) && tap) {
      const [u,v] = local(e);
      if (Math.hypot(tap[0]-u,tap[1]-v) < 5) select(point(u,v));
    }
    tap = null;
  };
  canvas.onlostpointercapture = canvas.onpointercancel = e => { if (pointers.delete(e.pointerId)) tap = null; };
  function zoom(factor, u=view.w/2, v=view.h/2) { move(u,v,u,v,factor); refresh(); }
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    zoom(Math.exp(-Math.max(-1,Math.min(1,e.deltaY*(e.deltaMode ? .04 : .002)))),...local(e));
  },{passive:false});
  function home() { reset(); refresh(); }
  function locate() { centre(car.x,car.z,Math.max(view.k,0.55)); refresh(); }
  canvas.onkeydown = e => {
    const step = e.shiftKey ? 2 : 40;
    const delta = { ArrowLeft:[-step,0], ArrowRight:[step,0], ArrowUp:[0,-step], ArrowDown:[0,step] }[e.key];
    if (delta) { move(...delta,0,0); refresh(); }
    else if (e.key === '+' || e.key === '=') zoom(2);
    else if (e.key === '-') zoom(.5);
    else if (e.key === 'Home') home();
    else if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) select(point(view.w/2,view.h/2)); }
    else return;
    e.preventDefault();
  };
  return {
    zoom, home, locate, render,
    open() { active = true; measure(); home(); observer.observe(canvas); canvas.focus({preventScroll:true}); },
    close() {
      active = false; generation++; observer.disconnect(); clearTimeout(timer); cancelAnimationFrame(frame); frame = null;
      pointers.clear(); tap = detail = requested = landing = null;
    },
    mark(at, result, focus) {
      requested = at; landing = result;
      if (!focus) { render(); return; }
      const end = result ?? at;
      const fit = (size, gap) => Math.max(60,size-140)/Math.max(1,Math.abs(gap));
      const k = Math.min(Math.max(view.k,1.5),fit(view.w,end.x-at.x),fit(view.h,end.z-at.z));
      centre((at.x+end.x)/2,(at.z+end.z)/2,k); refresh();
    },
  };
}
