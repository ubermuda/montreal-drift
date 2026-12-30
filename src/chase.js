// Ease closer to the passing road above parking speed. Keep the same lens,
// and leave room behind the boot and above the roof for tight custom views.
export function chaseView(params, engineKmh, roadKmh) {
  const base = params.camDist + params.camPull * Math.min(1.8, Math.abs(engineKmh) / 100);
  const t = Math.min(1, Math.max(0, (roadKmh - 20) / 90));
  const amount = t * t * (3 - 2 * t) * params.camApproach / 100;
  return {
    dist: base - Math.min(1.15, Math.max(0, base - 6.2)) * amount,
    height: params.camHeight - Math.min(.5, Math.max(0, params.camHeight - 2.5)) * amount,
  };
}
