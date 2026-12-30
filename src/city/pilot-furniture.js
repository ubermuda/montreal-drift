// This module is loaded offline by the Compendium worker, never the driving scene.
import { estimateTree } from './tree-profile.js';
import inventory from './pilot-furniture-records.json' with { type:'json' };

const reasons = {
  deck:'elevated road', bixi:'BIXI station or clearance aisle', cycle:'cycle route',
  junction:'intersection', crossing:'crosswalk', access:'gate, entrance or driveway',
  sign:'sign support', prop:'another street object', car:'parked vehicle', building:'building footprint',
  walk:'pedestrian route', road:'carriageway', existing:'adjacent base prop',
  'close pair':'another mapped object',
};

export async function loadPilotRows() {
  const { dates, rows } = inventory;
  return rows.map(({ id, pos:[x,z], area, label, reason, street, surveyed, scale, latin, dhpCm, crownLimit }) => {
    const [type, key] = id.split(':');
    const tree = type === 'tree';
    const placed = !reason;
    const snapshot = tree ? dates.trees : type === 'pole' ? dates.roads : dates.hydrants;
    const url = tree ? 'https://donnees.montreal.ca/dataset/arbres' : 'https://www.openstreetmap.org/node/' + key;
    const attribution = tree ? 'Ville de Montréal (CC BY 4.0)' : '© OpenStreetMap contributors (ODbL)';
    const sources = [url, attribution + ' · ' + snapshot, 'docs/pilot-furniture.md'];
    const name = tree ? 'Arbre public' + (label ? ' · '+label : '') : type === 'pole' ? 'Poteau de service' : 'Borne d’incendie';
    const evidence = [url, id + ' · ' + snapshot];
    if (surveyed) evidence.push('Inventory observation · ' + surveyed);
    if (!tree) evidence.push('Source type · ' + label);
    if (latin) evidence.push(latin);
    if (dhpCm > 0) evidence.push('Recorded DHP · '+dhpCm+' cm');
    const shape = placed && tree ? estimateTree(latin, dhpCm, crownLimit) : null;
    const note = placed ? 'Estimated shape and scale at the mapped position.' :
      'Unplaced · ' + (reasons[reason] || reason);
    const components = [
      { id:'record', name:'Source record', fidelity:'Verified', confidence:'Confirmed', evidence, contributors:[] },
      { id:'placement', name:'Scene placement', fidelity:placed ? 'Procedural' : 'Unknown',
        confidence:placed ? 'Estimated' : 'Unknown', evidence:[note, 'docs/pilot-furniture.md'], contributors:[] },
    ];
    if (shape) {
      sources.push('docs/tree-profiles.md');
      components.push({
        id:'silhouette', name:'Tree silhouette · '+shape.profile, fidelity:'Procedural', confidence:'Estimated',
        evidence:[latin, 'Estimated height '+shape.height.toFixed(1)+' m. Crown and trunk proportions are illustrative.',
          'docs/tree-profiles.md'], contributors:[],
      });
    }
    return {
      id:'furniture:'+id, kind:'object', category:'Street furniture', name, x, z, area, address:street || '',
      query:'', slug:'', owner:'', status:placed ? 'In game' : 'Site',
      presence:placed ? 'In game' : 'Absent', fidelity:placed ? 'Procedural' : 'Unknown',
      contributors:[], sources, components,
      provenance:{ sourceId:id, snapshot, url, surveyed, areaEstimated:true, estimatedScale:placed && !shape ? scale : null,
        ...(tree ? { latin, dhpCm, profile:shape?.profile, estimatedHeight:shape?.height } : {}),
        placement:note, clearanceSources:dates },
    };
  });
}
