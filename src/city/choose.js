import { Check, ChevronDown } from 'lucide';
import { icon } from '../icons.js';

// A button and a radio menu, shared by the gallery and preview.
export function choose(root, label, options, initial, pick) {
  root.classList.add('choose');
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  const title = document.createElement('span');
  trigger.append(title, icon(ChevronDown));
  const check = icon(Check);
  const menu = document.createElement('div');
  menu.popover = 'auto';
  menu.className = 'choices';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', label);
  menu.tabIndex = -1;
  root.append(trigger, menu);
  let current, prefix = '', last = 0;
  const items = options.map(([value, name], i) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = name;
    item.tabIndex = -1;
    item.setAttribute('role', 'menuitemradio');
    item.onclick = () => {
      close();
      if (i === current) return;
      set(value);
      pick(value);
    };
    menu.append(item);
    return item;
  });

  function set(value) {
    current = Math.max(0, options.findIndex(([id]) => id === value));
    const name = options[current][1];
    title.textContent = trigger.title = name;
    trigger.setAttribute('aria-label', label + ', ' + name);
    items.forEach((item,i) => item.setAttribute('aria-checked', String(i === current)));
    items[current].append(check);
  }
  function place() {
    const r = root.getBoundingClientRect();
    const above = r.top - 14, below = innerHeight - r.bottom - 14;
    menu.style.width = Math.min(innerWidth - 16, Math.max(190,r.width)) + 'px';
    menu.style.maxHeight = Math.min(416, Math.max(above,below)) + 'px';
    menu.style.left = Math.max(8,Math.min(r.left,innerWidth-menu.offsetWidth-8)) + 'px';
    const up = menu.offsetHeight > below && above > below;
    menu.style.top = (up ? r.top - 6 - menu.offsetHeight : r.bottom + 6) + 'px';
    menu.style.setProperty('--slide', up ? '6px' : '-6px');
  }
  function open(keyboard) {
    if (menu.matches(':popover-open')) return;
    menu.showPopover();
    place();
    trigger.setAttribute('aria-expanded', 'true');
    const item = items[current];
    (keyboard ? item : menu).focus({ preventScroll:true });
    menu.scrollTop = item.offsetTop - (menu.clientHeight-item.offsetHeight)/2;
    prefix = '';
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place);
  }
  function close() {
    menu.hidePopover();
    trigger.focus({ preventScroll:true });
  }
  menu.onbeforetoggle = e => {
    if (e.newState !== 'closed') return;
    trigger.setAttribute('aria-expanded','false');
    window.removeEventListener('resize', place);
    window.removeEventListener('scroll', place);
  };
  // Keep a second click on the trigger from reopening a light-dismissed popover.
  trigger.popoverTargetElement = menu;
  trigger.onclick = e => {
    e.preventDefault();
    if (menu.matches(':popover-open')) close();
    else open(!e.detail);
  };
  trigger.onkeydown = e => {
    if (['ArrowUp','ArrowDown'].includes(e.key)) { e.preventDefault(); open(true); }
  };
  const fold = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
  menu.onkeydown = e => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault();
      close();
      return;
    }
    const i = items.indexOf(document.activeElement);
    const to = { ArrowDown:i+1, ArrowUp:i<0 ? -1 : i-1, Home:0, End:-1 }[e.key];
    if (to !== undefined) { e.preventDefault(); items.at(to % items.length).focus(); return; }
    if (e.key.length !== 1 || e.altKey || e.ctrlKey || e.metaKey || e.key === ' ') return;
    e.preventDefault();
    prefix = (e.timeStamp-last < 600 ? prefix : '') + fold(e.key);
    last = e.timeStamp;
    const repeat = [...prefix].every(c => c === prefix[0]);
    const start = Math.max(0,i + Number(repeat));
    const ordered = items.slice(start).concat(items.slice(0,start));
    const match = ordered.find(b => fold(b.textContent).startsWith(repeat ? prefix[0] : prefix))
      ?? ordered.find(b => fold(b.textContent).includes(prefix));
    match?.focus();
  };
  set(initial);
  return { set, get value() { return options[current][0]; } };
}
