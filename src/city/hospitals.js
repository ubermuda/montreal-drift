import sites from './hospitals.json' with { type:'json' };

const directory = 'https://www.donneesquebec.ca/recherche/dataset/fichiers-cartographiques-m02-des-installations-et-etablissements';
const glen = 'https://muhc.ca/glen-site';
const glenAccess = 'https://muhc.ca/getting-glen-site';
const chum = 'https://www.chumontreal.qc.ca/patients/se-rendre-au-chum';
const jgh = 'https://www.jgh.ca/care-services/radiology/general-ultrasound/';

// Published access descriptions, not surveyed door coordinates. A shared
// approach belongs to the campus. Don't invent a separate pin for every wing.
const access = {
  51236297: [
    ['chum-1000-saint-denis','Plaza · 1000 rue Saint-Denis','Rue Saint-Denis',chum],
    ['chum-1001-sanguinet','Urgence · 1001 rue Sanguinet','Rue Sanguinet','https://www.chumontreal.qc.ca/repertoire/urgence'],
    ['chum-1051-sanguinet','Entrée principale · 1051 rue Sanguinet','Rue Sanguinet',chum],
  ],
  51235406: [['glen-decarie','Accès public · boulevard Décarie','Boulevard Décarie',glenAccess]],
  51248250: [['jgh-3755','Entrée · 3755 chemin de la Côte-Sainte-Catherine','Chemin de la Côte-Sainte-Catherine',jgh]],
  51248219: [['mgh-cedar','Entrée nord · avenue Cedar','Avenue Cedar','https://muhc.ca/how-get-montreal-general-hospital']],
  51223287: [['neuro-university','Entrée principale · 3801 rue University','Rue University','https://muhc.ca/how-get-to-the-neuro']],
  51228310: [['lachine-16','Entrée · 650 16e Avenue','16e Avenue','https://muhc.ca/how-get-lachine-hospital']],
};

const campus = {
  51223295:'51235406', 51235703:'51235406', 51248250:'51233013', 51233070:'51222800',
};
const otherGlenFacilities = [
  ['children','Hôpital de Montréal pour enfants',["Montreal Children's Hospital",'MCH']],
  ['chest','Institut thoracique de Montréal',['Montreal Chest Institute']],
  ['cedars','Centre du cancer des Cèdres',['Cedars Cancer Centre']],
];

export async function loadHospitals() {
  const rows = sites.map(({code,...site}) => {
    const kind = code === '51235406' ? 'campus' : code === '51248250' ? 'pavilion' :
      !site.missions.includes('CHSGS') && site.missions.includes('CHSLD') ? 'long-term care' : 'facility';
    const entrances = (access[code] || []).map(([id,label,street,source])=>({id,label,street,source}));
    const sources = ['Installations, Fichier des établissements (M02), Ministère de la Santé et des Services sociaux · CC BY 4.0 · 2026-12-07 · '+code, directory];
    if (code === '51235703') sources.push('https://www.shrinerschildrens.org/en/locations/canada/patients-and-families/getting-here');
    if (code === '51235406' || code === '51223295') sources.push(glen);
    return { ...site, id:'hospital:'+code, campusId:campus[code] ? 'hospital:'+campus[code] : null,
      kind, access:entrances, estimated:true, sources:[...new Set([...sources,...entrances.map(a=>a.source)])] };
  });
  const parent = rows.find(row=>row.kind==='campus');
  for (const [key,name,aliases] of otherGlenFacilities) {
    rows.push({ ...parent, id:'hospital:glen:'+key, name, aliases, kind:'facility', campusId:parent.id,
      missions:[], access:[], lead:'', sharedLocation:true });
  }
  return rows;
}
