const sources = [
  'https://donnees.montreal.ca/dataset/panneaux-de-signalisation',
  'https://www.openstreetmap.org/copyright',
  'Ville de Montréal · Panels and supports (CC BY 4.0) · 2026-12-30',
  '© OpenStreetMap contributors · Street geometry (ODbL)',
  'docs/pilot-signs.md',
];
// Compendium contributors are GitHub handles. Attribute datasets in sources.
const contributors = [];

export async function readSigns() {
  return (await import('./pilot-sign-data.js')).default;
}

export async function loadPilotRows() {
  const signs = await readSigns();
  return signs.map(s => {
    const id = 'sign:' + s.id, placed = !s.reason;
    const name = s.text ? s.street || s.text : 'ARRÊT';
    const fidelity = placed ? 'Procedural' : 'Unknown';
    const evidence = [sources[0], 'Réel · ' + s.code + ' · panel ' + s.id + ' on pole ' + s.pole +
      ' v' + s.version + ' · ' + s.support + ' · snapshot 2026-12-30'];
    return {
      id, name, kind:'object', category:'Signs', status:placed ? 'In game' : 'Site',
      presence:placed ? 'In game' : 'Absent', fidelity, area:s.area, address:s.street || s.text || '',
      query:'', slug:'', owner:'', x:s.x, z:s.z, sources, contributors,
      components:[
        { id:id+':panel', name:s.text || name, fidelity:'Verified', confidence:'Confirmed', evidence, contributors },
        { id:id+':placement', name:placed ? 'Estimated mounting and orientation' : s.reason,
          fidelity, confidence:'Estimated', contributors, evidence:placed
            ? [sources[1], 'Road ' + s.road + ' at junction ' + s.junction + (s.text ? ' · parallel blade' : ' · faces approaching lane')]
            : ['Unplaced · ' + s.reason] },
      ],
      provenance:{ ...s, observed:'2026-12-30', angleMethod:'Estimated front normal (radians from +x towards +z)' },
    };
  });
}
