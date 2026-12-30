// The registry owns the two buildings. Only attach approach evidence to them.
import berri from '../../buildings/triplex-berri/building.json' with { type:'json' };
import drolet from '../../buildings/quadruplex-drolet/building.json' with { type:'json' };

function site(slug, info, name, note) {
  const { address, x, z, sources, author } = info;
  const contributors = [{ name:author, role:'Modelling' }];
  const fidelity = 'Hand-modelled';
  return {
    id:'plex:'+slug, targetId:'model:'+slug, name:info.name, address, x, z,
    area:'Le Plateau-Mont-Royal', kind:'object', category:'Residential plexes',
    status:'In game', presence:'In game', fidelity, sources, contributors,
    components:[{
      id:'approach', name, fidelity, confidence:'Estimated', contributors,
      evidence:[sources[1],note]
    }]
  };
}

export async function loadPilotRows() {
  return [
    site('triplex-berri',berri,'Garden approach and lane grade',
      'Game terrain relative to the origin is about +14 cm near the fence and −10 cm behind the wing. The stoop meets this slope.'),
    site('quadruplex-drolet',drolet,'Side-facing stair, balconies and rear spiral',
      'Photos 1–2 show the black stair and the white rear flights. Game terrain is about +5 cm at the front step and −5 cm behind. The low doorway sill is partly obscured and its height is estimated.')
  ];
}
