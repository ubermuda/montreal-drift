import test from 'node:test';
import assert from 'node:assert/strict';
import { bindDriveTools } from '../src/city/drive-tools.js';

function setup() {
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) elements.set(id, Object.assign(new EventTarget(), {
      hidden: true, hidePopover() { this.hidden = true; },
      setAttribute(key,value) { this[key] = value; },
      blur() { this.blurred = true; },
    }));
    return elements.get(id);
  };
  const map = { open:false, close() { this.open = false; }, toggle() { this.open = !this.open; } };
  let resized = 0;
  const press = bindDriveTools(get,map,()=>resized++);
  return { get, press, map, resized:()=>resized };
}

test('keyboard and pointer controls keep tuning and the expanded map separate', () => {
  const {get,press,map,resized} = setup();
  press('KeyM');
  assert.ok(map.open);
  get('toggle').onclick();
  assert.equal(map.open,false);
  assert.equal(get('toggle')['aria-expanded'],'true');
  assert.equal(get('panel').hidden,false);
  press('KeyM');
  assert.ok(map.open && get('panel').hidden);
  assert.equal(resized(),2);
  press('Escape');
  assert.equal(map.open,false);
  press('KeyT');
  get('view').dispatchEvent(new Event('click'));
  assert.equal(get('toggle')['aria-expanded'],'false');
});

test('help and attribution close cleanly before tuning or driving', () => {
  const {get,press} = setup();
  for (const id of ['guide','attribution']) {
    get(id).hidden = false;
    press('KeyT');
    assert.equal(get(id).hidden,true);
    get('controls').dispatchEvent(new Event('click'));
    assert.equal(get('panel').hidden,true);
    get(id).hidden = false;
    get(id).dispatchEvent(Object.assign(new Event('keydown'),{code:'KeyW'}));
    press('KeyW');
    assert.ok(get(id).blurred && get(id).hidden);
  }
});
