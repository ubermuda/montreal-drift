// Worker only. Count source features, including those clipped into several
// pieces at tile boundaries. Never send full line geometry to the page.
const kinds = {
  protected: 'Protected track', lane: 'Painted lane', path: 'Off-street path',
  shared: 'Shared street', other: 'Other cycling facility',
};
const empty = Object.freeze([]);
const round = n => Math.round(n * 10) / 10;
const distance = ([x,z],[u,v]) => Math.hypot(u-x,v-z);

function location(parts, id) {
  let metres = 0;
  for (const {points} of parts) {
    for (let i=1; i<points.length; i++) metres += distance(points[i-1],points[i]);
  }
  if (!Number.isFinite(metres) || metres <= 0) throw Error('Invalid cycling geometry ' + id);
  let remaining = metres / 2;
  for (const {points} of parts) {
    for (let i=1; i<points.length; i++) {
      const length = distance(points[i-1],points[i]);
      if (length >= remaining) {
        const [x,z] = points[i-1], [u,v] = points[i], t = remaining / length;
        return { x:round(x + (u-x)*t), z:round(z + (v-z)*t), metres:round(metres) };
      }
      remaining -= length;
    }
  }
}

function entry(id, parts, areaFor, cyclePresence) {
  const s = parts[0];
  const { name, kind, rev, winter, source, sourceId, typeLabel, subtypeLabel, separatorLabel } = s;
  const {x,z,metres} = location(parts,id);
  const inferred = !sourceId && kind === 'protected';
  const label = kinds[kind] + (inferred ? ' (estimated)' : '');
  const states = parts.map(p=>cyclePresence(p));
  const present = states.includes('In game');
  const presence = present ? 'In game' : states.every(s=>s==='Absent') ? 'Absent' : 'Unknown';
  const fidelity = present ? 'Procedural' : 'Unknown';
  const key = sourceId ?? id.slice(6);
  const sources = [
    sourceId ? 'Ville de Montréal · Réseau cyclable (CC BY 4.0)' : 'Ville de Longueuil · Pistes cyclables (CC BY 4.0)',
    source, 'docs/cycle-network.md', 'Projected, clipped and classified for the game. https://creativecommons.org/licenses/by/4.0/',
  ];
  if (s.streetId) sources.push('Ville de Montréal · Géobase (CC BY 4.0) · ID_TRC ' + s.streetId,
    'https://donnees.montreal.ca/api/3/action/package_show?id=geobase');
  const facts = [sourceId ? 'ID_CYCL ' + key : 'Geometry key ' + key,
    typeLabel, subtypeLabel, separatorLabel, rev && (s.revLabel ? 'REV · '+s.revLabel : 'REV'), s.routeVerte && 'Route verte'].filter(Boolean);
  const classification = {
    id:'classification', name:label, fidelity:inferred ? 'Unknown' : 'Verified', confidence:inferred ? 'Estimated' : 'Confirmed',
    evidence:[facts.join(' · '), source], contributors:empty,
  };
  if (!sourceId) classification.evidence.push('Longueuil provides no permanent feature ID or current operating status.');
  if (inferred) classification.evidence.push('The source describes direction. Physical protection is unverified.');
  const evidence = ['The point marks the approximate midpoint along the mapped line. Width and placement in the game are estimates.'];
  if (parts.length > 1) evidence.push('Mapped parts · '+parts.map(p=>p.id).join(', ')+'. Length excludes any gaps.');
  if (parts.length === 1 && s.offset != null) {
    evidence.push('Median separation from the Géobase centreline at three sample points is about '+round(s.offset)+' m. Curb position remains uncertain.');
  }
  if (!s.borough) evidence.push('Area estimated from the nearest map label.');
  if (present) {
    evidence.push('src/city/cycle-coverage.json · At least one strip was generated. Length describes the source line inside the map, including any unpainted sections.');
  }
  const placement = {
    id:'placement', name:'Position and width', fidelity, confidence:'Estimated', evidence, contributors:empty,
  };
  return {
    id, name:name || label, category:'Cycling segments',
    address:[label, rev && 'REV', 'Segment ' + key].filter(Boolean).join(' · '),
    area:s.borough || areaFor(x,z), x,z,
    status:present ? 'In game' : 'Site', presence, fidelity, owner:'', slug:'', query:'',
    contributors:empty, sources, components:[classification,placement],
    provenance:{ sourceId, partIds:parts.map(p=>p.id), kind, typeLabel, rev, revStatus:s.revStatus,
      winter, metres, offset:s.offset, side:s.side, routeVerte:s.routeVerte },
    cycleTerms:['bike bicycle vélo cyclable',typeLabel,subtypeLabel,separatorLabel,
      rev && 'réseau express vélo',rev && s.revLabel, s.routeVerte && 'Route verte',
      winter === true ? 'winter hiver' : winter === false && 'seasonal saisonnier'].filter(Boolean).join(' '),
  };
}

export function cycleRows(segments, areaFor, cyclePresence = () => 'Unknown') {
  const groups = new Map(), seen = new Set();
  for (const segment of segments) {
    const { id, part, kind, rev, winter, source } = segment;
    if (!id?.startsWith('cycle:') || seen.has(id) || !Object.hasOwn(kinds,kind) ||
        typeof rev !== 'boolean' || ![null,true,false].includes(winter) || !source) {
      throw Error('Invalid or duplicate cycling segment ' + id);
    }
    seen.add(id);
    const key = segment.sourceId ? 'cycle:'+segment.sourceId : part ? id.slice(0,-(':'+part).length) : id;
    if (id !== key + (part ? ':'+part : '')) throw Error('Inconsistent cycling ID ' + id);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(segment);
  }
  return Array.from(groups, ([id,parts]) => entry(id,parts.sort((a,b)=>a.part-b.part),areaFor,cyclePresence));
}
