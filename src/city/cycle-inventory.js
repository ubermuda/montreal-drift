// Compendium only. Keep the source identity and a representative point,
// without posting whole polylines from the search worker to the page.
const kinds = {
  protected: ['Protected track', 'piste protégée separated track'],
  lane: ['Painted lane', 'bande cyclable'],
  path: ['Off-street path', 'piste hors rue'],
  shared: ['Shared street', 'chaussée partagée désignée'],
  other: ['Other cycling facility', 'autre'],
};
const credit = 'Ville de Montréal · Réseau cyclable (CC BY 4.0) · Projected into game metres';
const dataset = 'https://donneesquebec.ca/recherche/dataset/vmtl-pistes-cyclables';
const empty = Object.freeze([]);
const round = n => Math.round(n * 10) / 10;

function location(points, id) {
  const lengths = [];
  let metres = 0;
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i-1], [u, v] = points[i];
    const length = Math.hypot(u-x, v-z);
    lengths.push(length);
    metres += length;
  }
  if (!Number.isFinite(metres) || metres <= 0) throw Error('Invalid cycling geometry ' + id);
  let remaining = metres / 2;
  for (let i = 0; i < lengths.length; i++) {
    if (lengths[i] >= remaining) {
      const [x, z] = points[i], [u, v] = points[i+1];
      const t = remaining / lengths[i];
      return { x:round(x + (u-x)*t), z:round(z + (v-z)*t), metres:round(metres) };
    }
    remaining -= lengths[i];
  }
}

export function cycleRows(segments, areaFor, coverage = () => 'unknown') {
  const seen = new Set();
  return segments.map(segment => {
    const { id, name, kind, points, rev, winter, source } = segment;
    if (typeof id !== 'string' || !id.trim() || seen.has(id) || !Object.hasOwn(kinds,kind) ||
        typeof rev !== 'boolean' || ![null,true,false].includes(winter) || !source) {
      throw Error('Invalid or duplicate cycling segment ' + id);
    }
    seen.add(id);
    const { x, z, metres } = location(points,id);
    const [label, aliases] = kinds[kind];
    const drawn = coverage(segment);
    const present = drawn === 'full' || drawn === 'partial';
    const presence = present ? 'In game' : drawn === 'none' ? 'Absent' : 'Unknown';
    const fidelity = present ? 'Procedural' : 'Unknown';
    const sources = [...new Set([credit, dataset, source])];
    const classification = {
      id:'classification', name:label, fidelity:'Verified', confidence:'Confirmed',
      evidence:['Municipal network segment ' + id, source], contributors:empty,
    };
    const placement = {
      id:'placement', name:'Position and width', fidelity, confidence:'Estimated',
      evidence:['The location is halfway along the source line. The area uses the nearest map label. Width and lateral placement in the game are estimates.'],
      contributors:empty,
    };
    const address = [label, rev && 'REV', 'Segment ' + id].filter(Boolean).join(' · ');
    return {
      id:'cycle:' + id, name:name || label, category:'Cycling segments', address, area:areaFor(x,z), x,z,
      status:drawn === 'full' ? 'In game' : 'Site', presence, fidelity, owner:'', slug:'', query:'',
      contributors:empty, sources, components:[classification, placement],
      provenance:{ segmentId:id, kind, rev, winter, metres, coverage:drawn },
      cycleTerms:['bike bicycle vélo cyclable', aliases, rev && 'réseau express vélo',
        winter === true ? 'winter hiver' : winter === false && 'seasonal saisonnier'].filter(Boolean).join(' '),
    };
  });
}
