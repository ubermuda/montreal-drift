import { Menu, X } from 'lucide';
import { icon } from '../icons.js';

export function bindDriveMenu(button, nav) {
  const landscape = matchMedia('(orientation: landscape) and (max-height: 510px)');
  button.append(icon(Menu, 20), icon(X, 20));
  let expanded = false;
  function show(open) {
    expanded = landscape.matches && open;
    button.setAttribute('aria-expanded', String(expanded));
    nav.inert = landscape.matches && !expanded;
  }
  const outside = e => {
    if (expanded && !button.contains(e.target) && !nav.contains(e.target)) show(false);
  };
  button.onclick = () => show(!expanded);
  button.onkeydown = e => { if (e.code === 'Space') e.stopPropagation(); };
  // Give native dialogs and popovers a visible return target before their
  // click handlers run. The selected tool itself will be hidden on close.
  nav.addEventListener('click', e => {
    if (expanded && e.target.closest('button')) button.focus({ preventScroll: true });
  }, true);
  nav.addEventListener('click', e => {
    if (expanded && e.target.closest('button')) show(false);
  });
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('focusin', outside);
  document.addEventListener('keydown', e => {
    if (expanded && e.key === 'Escape') {
      show(false);
      button.focus({ preventScroll: true });
    }
  });
  landscape.addEventListener('change', () => show(false));
  show(false);
}
