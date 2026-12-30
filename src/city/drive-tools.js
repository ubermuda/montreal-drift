import {
  Activity, BookOpen, Bug, CarFront, ChevronRight, ExternalLink, Gamepad2, Images, MapPlus, Menu,
  Navigation, Radio, RotateCcw, SlidersHorizontal, Smartphone, SteeringWheel, Volume2, Wind, X, Zap,
} from 'lucide';
import { icon } from '../icons.js';

export function addDriveIcons() {
  const controls = {
    Activity, BookOpen, CarFront, Gamepad2, Images, MapPlus, Navigation,
    Radio, RotateCcw, SlidersHorizontal, Smartphone, SteeringWheel, Volume2, Wind, Zap,
  };
  document.getElementById('controls').prepend(icon(Menu, 18));
  document.getElementById('toggle').prepend(icon(SlidersHorizontal, 18));
  document.getElementById('hud-report').prepend(icon(Bug, 18));
  for (const item of document.querySelectorAll('#guide [data-icon]')) item.prepend(icon(controls[item.dataset.icon]));
  for (const summary of document.querySelectorAll('#guide summary')) summary.append(icon(ChevronRight));
  for (const close of document.querySelectorAll('[popover] button[popovertargetaction="hide"]')) close.append(icon(X, 20));
  for (const link of document.querySelectorAll('[popover] a[target="_blank"]')) link.append(' ', icon(ExternalLink, 13));
}

// Keep the tuning panel, native popovers and enlarged map mutually exclusive.
export function bindDriveTools(get, minimap, resize) {
  const panel = get('panel'), toggle = get('toggle');
  const driving = ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  const closeInfo = () => {
    for (const id of ['guide', 'attribution']) get(id).hidePopover();
  };
  function togglePanel() {
    const open = panel.hidden;
    if (open) { closeInfo(); minimap.close(); }
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    resize();
  }
  function closePanel() { if (!panel.hidden) togglePanel(); }
  toggle.onclick = togglePanel;
  for (const id of ['controls', 'sources', 'hud-report']) get(id).addEventListener('click', () => {
    closePanel();
    minimap.close();
  });
  for (const id of ['map', 'view']) get(id).addEventListener('click', closePanel);
  for (const id of ['drive-nav', 'sources', 'guide', 'attribution', 'map']) {
    const target = get(id);
    target.addEventListener('keydown', e => {
      // Preserve Space for keyboard activation until the player resumes driving.
      if (e.code === 'Space') e.stopPropagation();
      if (driving.includes(e.code)) e.target.blur();
    });
    target.addEventListener('click', e => { if (e.detail) e.target.closest('button')?.blur(); });
  }
  return code => {
    if (driving.includes(code)) closeInfo();
    if (code === 'KeyT') togglePanel();
    if (code === 'KeyM') { closeInfo(); closePanel(); minimap.toggle(); }
    if (code === 'Escape') { closePanel(); minimap.close(); }
  };
}
