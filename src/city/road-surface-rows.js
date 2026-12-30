import { finishes } from './road-surfaces.js';
import coverage from './road-coverage.json' with { type:'json' };

const labels = ['Paved', 'Packed earth · dirt', 'Gravel', 'Unpaved', 'Paved · concrete', 'Paved · stone blocks'];
const empty = Object.freeze([]);
const matched = new Set(coverage.ids);
const count = n => n.toLocaleString('en-CA');

export function surfaceRows({ways, date}, areaFor) {
  return ways.map(([id,name,surface,,x,z,motor]) => {
    const label = surface === 'compacted' ? 'Estimated dirt finish' : labels[finishes[surface]];
    const present = matched.has(id);
    const source = 'https://www.openstreetmap.org/way/' + id;
    const evidence = ['OSM surface=' + surface + ' · ' + date.slice(0,10),source];
    const sources = ['© OpenStreetMap contributors (ODbL)',source,'docs/road-surfaces.md'];
    if (name === 'Chemin Olmsted') {
      evidence.push('Pedestrian path. ' + (motor ? 'motor_vehicle=' + motor + '. ' : '') + 'The game does not establish real vehicle access.');
      sources.push('Ville de Montréal · Réseau cyclable (CC BY 4.0) · western path geometry',
        'https://donnees.montreal.ca/api/3/action/package_show?id=pistes-cyclables');
    }
    const appearance = ['Approximate midpoint. Colour, grain, snow and boundaries are estimates. No change to grip or routing.',
      present ? 'Matched at least one existing ground face or path strip. Partial gaps are possible.' :
        'No match verified in the checked tiles. Boundaries, short segments and changed streets may not match.'];
    if (surface === 'compacted') appearance.push('Compaction is mapped. Exact soil and aggregate content are unknown.');
    if (surface === 'unpaved') appearance.push('The source does not specify dirt or gravel.');
    return {
      id:'surface:'+id, category:'Road surfaces', name:name || 'Unnamed road',
      address:label+' · '+surface+' · OSM way '+id, area:areaFor(x,z), x,z,
      owner:'', slug:'', query:'', status:present ? 'In game' : 'Site',
      presence:present ? 'In game' : 'Unknown', fidelity:present ? 'Procedural' : 'Unknown',
      components:[
        { id:'source', name:'Mapped surface', confidence:'Confirmed', fidelity:'Verified', evidence, contributors:empty },
        { id:'finish', name:'Estimated finish', confidence:'Estimated', fidelity:'Procedural', evidence:appearance, contributors:empty },
      ],
      contributors:empty, sources, provenance:{way:id,surface,date},
    };
  });
}

export function surfaceNote({counts,ways}) {
  return 'Road surfaces include '+count(ways.length)+' individual OSM ways with selected finishes, including asphalt on Chemin Olmsted. '+
    count(coverage.checked)+' of '+count(coverage.candidates)+' candidate tiles checked. A match can cover part of a way. '+
    count(counts.asphalt)+' asphalt ways use the usual pavement. '+count(counts.missing)+' ways without a surface tag keep the default appearance.';
}
