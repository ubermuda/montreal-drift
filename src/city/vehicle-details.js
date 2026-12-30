const measures = [
  ['Top speed','topSpeed',' km/h'], ['Mass','mass',' t'], ['Launch','accel',' m/s²'],
  ['Max braking','brake',' m/s²'], ['Grip','grip','×'], ['Sturdiness','sturdiness','×'],
];

export function vehicleFacts(stats) {
  return measures.map(([label,key,unit]) => [label,Number(stats[key].toFixed(2))+unit]);
}

// Close or replace a dialog even while the preview chunk is in flight.
export function startPreview(container, kind, load = () => import('./vehicle-preview.js')) {
  let active = true, dispose;
  load().then(({mountVehiclePreview}) => {
    if (!active) return;
    container.replaceChildren();
    dispose = mountVehiclePreview(container,kind);
  }).catch(() => {
    if (active) container.textContent = '3D preview unavailable. Vehicle stats are still available below.';
  });
  return () => {
    active = false;
    dispose?.();
    dispose = undefined;
  };
}
