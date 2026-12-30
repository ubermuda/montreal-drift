import { createElement } from 'lucide';

// Pass named imports from lucide so only used icons ship. Keep labels on the controls.
export function icon(node, size = 16) {
  return createElement(node, {
    class: 'ui-icon', width: size, height: size, 'aria-hidden': 'true', focusable: 'false',
  });
}

// Only for static templates. Keep user-provided text in textContent.
export function iconMarkup(node, size) {
  return icon(node, size).outerHTML;
}
