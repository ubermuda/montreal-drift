// Limit multisampled colour/depth buffers to a 4K frame. A regular window
// still uses one pixel per CSS pixel and 1080p can still use ?dots=2.
const pixelBudget = 3840 * 2160;

export function sizeCityView(renderer, camera, width, height, dots, low, panelOpen) {
  if (width < 1 || height < 1 || renderer.getContext().isContextLost()) return;
  const side = Math.min(4096, renderer.capabilities.maxTextureSize);
  const requested = Math.min(width, height) * dots >= 1 ? dots : 1;
  const ratio = Math.min(requested, low ? .7 : 2,
    side / Math.max(width, height), Math.sqrt(pixelBudget / (width * height)));
  const w = Math.floor(width * ratio), h = Math.floor(height * ratio);
  if (!w || !h) return;

  // Changing a canvas dimension clears its buffer, even for an identical
  // value. In particular, opening Tuning only changes the camera offset.
  const canvas = renderer.domElement;
  if (canvas.width !== w || canvas.height !== h || renderer.getPixelRatio() !== ratio ||
      camera.view?.fullWidth !== width || camera.view?.fullHeight !== height) {
    // Three writes width first. Shrink height first on a large rotation to
    // avoid a transient 3840 × 3840 backing store.
    if (canvas.height * w > pixelBudget) canvas.height = h;
    renderer.setDrawingBufferSize(width, height, ratio);
  }
  const shift = panelOpen && width > 760 && width < 1100 ? 160 : 0;
  camera.setViewOffset(width, height, shift, 0, width, height);
}
