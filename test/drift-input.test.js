import test from 'node:test';
import assert from 'node:assert/strict';
import { bindPanelControls } from '../src/panel.js';
import { createInput } from '../src/input.js';
import { createCar, step } from '../src/physics.js';
import { defaults } from '../src/params.js';

// Model browser targeting: each key goes to the currently focused element,
// then reaches the window only if the panel allowed it through.
function fixture(t) {
  const win = new EventTarget(), doc = new EventTarget(), handlers = {};
  const control = { blur() { doc.activeElement = null; } };
  const search = { ...control };
  const root = {
    ownerDocument:doc, contains:el=>el===control || el===search,
    addEventListener(type, fn) { handlers[type] = fn; },
  };
  bindPanelControls(root,search);
  const saved = { document:globalThis.document, addEventListener:globalThis.addEventListener };
  Object.assign(globalThis,{document:doc,addEventListener:win.addEventListener.bind(win)});
  t.after(()=>Object.assign(globalThis,saved));
  const input = createInput({onDevice(){},onPress(){}});
  function key(code,type='keydown') {
    const event = Object.assign(new Event(type,{cancelable:true}),{code});
    if (doc.activeElement) handlers[type]?.({target:doc.activeElement,code,stopPropagation:()=>event.stopPropagation()});
    if (!event.cancelBubble) win.dispatchEvent(event);
    return event.defaultPrevented;
  }
  return {doc,control,search,input,key,click:detail=>handlers.click({detail})};
}

test('pointer tuning releases Space and arrow steering to the car', t=>{
  const {doc,control,input,key,click} = fixture(t);
  doc.activeElement = control;
  click(1);
  assert.equal(key('ArrowRight'),true);
  assert.equal(key('Space'),true);
  assert.equal(input.read().drift,true);
  assert.equal(input.read().steer,-1);
  doc.activeElement = control;
  key('Space','keyup');
  assert.equal(input.read().drift,false);
});

test('Space activates keyboard-focused controls until WASD resumes driving', t=>{
  const {doc,control,input,key,click} = fixture(t);
  doc.activeElement = control;
  click(0);
  assert.equal(key('Space'),false);
  assert.equal(input.read().drift,false);
  key('Space','keyup');
  key('KeyW');
  key('KeyD');
  key('Space');
  const car = createCar(), params = defaults();
  car.speed = 45;
  for (let i=0;i<50;i++) step(car,input.read(),params);
  assert.ok(car.engage>.95 && car.slide < -.5);
  key('KeyD','keyup');
  for (let i=0;i<50;i++) step(car,input.read(),params);
  assert.ok(car.hand>.95);
});

test('search retains focus and accepts spaces and driving letters', t=>{
  const {doc,search,input,key,click} = fixture(t);
  doc.activeElement = search;
  click(1);
  for (const code of ['KeyW','KeyA','Space']) assert.equal(key(code),false);
  assert.equal(doc.activeElement,search);
  assert.equal(input.read().drift,false);
  assert.equal(input.read().throttle,0);
});
