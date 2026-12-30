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
  for (const id of ['controls', 'sources']) get(id).addEventListener('click', () => {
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
