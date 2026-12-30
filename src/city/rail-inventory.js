import { lineLocation } from './line-location.js';

// Compendium worker only. Pass a point to the page and leave geometry in the loader.
const contributors = Object.freeze([]);
const labels = { rail:'Railway', light_rail:'Light rail', subway:'Metro' };
const codes = new Map([
  ['Canadien National','CN Canadian National Railway'],
  ['Canadian National Railway','CN Canadien National'],
  ['Canadien Pacifique Kansas City','CPKC Canadian Pacific Kansas City'],
  ['Société de transport de Montréal','STM'],
]);
const attribution = '© OpenStreetMap contributors (ODbL 1.0) · docs/rail-tracks.md';
const placement = 'Coordinates and length are estimates along the mapped line. The area uses the nearest label.';

export function railRows(tracks, railPresence) {
  const seen = new Set();
  return tracks.map(track => {
    const { id, sourceId, kind, name, operator, service, usage, layer, bridge, tunnel, bridgeType, tunnelType } = track;
    if (!id || seen.has(id) || !Object.hasOwn(labels,kind) || !track.sources?.length) throw Error('Invalid railway record '+id);
    seen.add(id);
    const { x,z,metres } = lineLocation([track],id);
    const operators = operator ? operator.split(/;\s*/) : [];
    const description = [labels[kind], service, usage, operators.join(', '), bridge && 'Bridge', tunnel && 'Tunnel']
      .filter(Boolean).join(' · ');
    const presence = railPresence?.(track) ?? 'Unknown';
    const present = presence === 'In game';
    const fidelity = present ? 'Procedural' : 'Unknown';
    const sources = [...track.sources,attribution];
    const evidence = [placement];
    if (railPresence) evidence.push('src/city/rail-presence.js · Surface tracks use estimated widths and follow local terrain. Bridges, tunnels and other layers lack measured vertical profiles.');
    const tags = [kind, service, usage, bridgeType, tunnelType].filter(v => v && v !== 'yes' && v !== 'no');
    return {
      id:'rail:'+id, name:name || description, category:'Railway tracks', x,z,
      address:[name && description, 'OSM way '+sourceId].filter(Boolean).join(' · '),
      status:present ? 'In game' : 'Site', presence, fidelity, sources, contributors,
      provenance:{ trackId:id, sourceId, kind, operator, service, usage, layer, bridge, tunnel, bridgeType, tunnelType, metres },
      outdoorTerms:[id,'railroad chemin de fer voie ferrée ferroviaire', ...operators.map(op => codes.get(op)), ...tags, bridge && 'pont',
        kind==='light_rail' && 'train léger', kind==='subway' && 'métro', name==='REM' && 'Réseau express métropolitain', service==='yard' && 'triage'].filter(Boolean).join(' '),
      components:[
        { id:'source', name:'Mapped railway', fidelity:'Verified', confidence:'Confirmed', contributors,
          evidence:[id+' · '+tags.join(' · '), ...track.sources] },
        { id:'placement', name:'Track position and length', fidelity, confidence:'Estimated', contributors,
          evidence },
      ],
    };
  });
}

export async function loadOutdoorRows(modules = {}) {
  const { loadRailTracks } = await import('./rail-tracks.js');
  const tracks = await loadRailTracks();
  if (!tracks.length) throw Error('Rail network unavailable');
  const loadPresence = modules['./rail-presence.js'];
  const coverage = loadPresence && await loadPresence().catch(() => null);
  return railRows(tracks,coverage?.railPresence);
}
