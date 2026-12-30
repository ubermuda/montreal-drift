// Municipal geometry in unscaled map metres. See docs/cycle-network.md before placing a strip.
const montreal = 'https://donnees.montreal.ca/api/3/action/package_show?id=pistes-cyclables';
const longueuil = 'https://www.donneesquebec.ca/recherche/dataset/pistes-cyclables-longueuil';
const types = { 1: 'shared', 3: 'lane', 4: 'protected', 5: 'path', 6: 'protected', 7: 'path', 8: 'shared', 9: 'shared' };
const southTypes = {
  'Piste cyclable multifonctionnelle': 'path', 'Chaussée désignée': 'shared',
  'Bande cyclable (bidirectionnelle)': 'lane', 'Bande cyclable (unidirectionnelle)': 'lane',
  'Piste cyclable (bidirectionnelle)': 'protected', 'Piste cyclable (unidirectionnelle)': 'protected',
};
const flag = value => value === 'Oui' ? true : value === 'Non' ? false : null;

function unpack({ labels, rows }) {
  return rows.map(([key, part, attrs, side, offset, orientation, xy]) => {
    const [street, streetId, borough, type, subtype, lanes, separator, revStatus, winter, protectedWinter,
      routeVerte, bikeBox, counter, display, length, streetDirection, boroughCode, city, status] = attrs;
    const south = key.startsWith('lg-');
    const typeLabel = south ? type : labels.TYPE_VOIE[type];
    const points = [];
    let x = 0, z = 0;
    for (let i = 0; i < xy.length; i += 2) {
      x += xy[i]; z += xy[i + 1];
      points.push([x / 10, z / 10]);
    }
    return {
      id: 'cycle:' + key + (part ? ':' + part : ''), sourceId: south ? null : key, part,
      source: south ? longueuil : montreal, borough, name: street || typeLabel, streetId,
      kind: (south ? southTypes : types)[type] ?? 'other', points, type, typeLabel, subtype,
      subtypeLabel: south ? subtype : labels.TYPE_VOIE2[subtype] ?? null,
      separator: separator ?? null, separatorLabel: labels.SEPARATEUR[separator] ?? null,
      lanes: lanes ?? null, streetDirection: streetDirection ?? null, orientation, side, offset,
      boroughCode: boroughCode ?? null, inMontreal: flag(city), status: status ?? null,
      rev: ['PE', 'TR', 'EV', 'TM'].includes(revStatus), revStatus: revStatus ?? null,
      revLabel: labels.REV_AVANCEMENT[revStatus] ?? null, winter: flag(winter),
      protectedWinter: flag(protectedWinter), routeVerte: flag(routeVerte), bikeBox: flag(bikeBox),
      counter: flag(counter), display: flag(display), sourceLength: length ?? null,
    };
  });
}

// Shared read-only records. Keep the payload out of the initial bundle.
let pending;
export async function loadCycleNetwork() {
  pending ??= import('./cycle-network.json', { with: { type: 'json' } }).then(m => unpack(m.default))
    .catch(error => { pending = undefined; throw error; });
  return pending;
}
