// Reviewed branch doors, not standalone cash machines. © OpenStreetMap
// contributors (ODbL), 2026-12-26. See docs/bank-frontages.md for the audit.
// Distances left/right of each door and the display treatments are estimates.
const signs = {
  dawn:'Banque Matinale', garden:'Caisse DesSous', rates:'Taux Doux', royal:'Royale Basse Cour',
  penny:'Scie Tes Sous', cent:'Si Bien Cassé', mount:'Banque de Mon Trésor',
};

function branch(node, entrance, way, file, x, z, turn, left, right, finish, atm, source, seam) {
  const door = (left-right)/2;
  return {
    id:'store:osm:node:'+node, style:'bank', name:signs[finish], finish, atm,
    steps:finish==='mount' ? 4 : entrance===11973426372 ? 3 : 0,
    file, x:x+door*Math.sin(turn), z:z+door*Math.cos(turn), turn, width:left+right, door,
    top:3.94, lintel:3.94, seam, entrance,
    sources:['https://www.openstreetmap.org/node/'+entrance, 'https://www.openstreetmap.org/way/'+way, source],
  };
}

export const BANK_FRONTAGES = [
  branch(3013603653, 3013603653, 1051301704, 'outer/-7_-23.tile', -1714.14936, 5574.11235, -2.88452905, 1.55, 1.55, 'dawn', true,
    'https://localisateur.bnc.ca/solutions-bancaires/qc/montreal/6800-boul-monk'),
  branch(4358179391, 11973426372, 1080834525, 'outer/-14_14.tile', -3451.68761, -3588.64512, -2.15298665, 4.5, 4.5, 'garden', true,
    'https://www.desjardins.com/fr/nous-trouver/caisse-desjardins/canadienne-italienne/petite-italie.html'),
  branch(9362785650, 9362785648, 1014943663, 'outer/-13_21.tile', -3058.99144, -5346.41130, 1.00948559, 5.4, 1.45, 'garden', false,
    'https://www.desjardins.com/fr/nous-trouver/caisse-desjardins/canadienne-italienne/papineau.html'),
  branch(11426207088, 14429631928, 264165152, 'outer/-21_25.tile', -5154.58917, -6326.74407, -2.11316722, 4.8, 4.8, 'garden', true,
    'https://www.desjardins.com/en/find-us/caisse-desjardins/centre-nord-de-montreal/domaine-saint-sulpice.html'),
  branch(1940980317, 9799029087, 105466317, 'outer/-55_-25.tile', -13605.62585, 6009.04519, 1.75501900, 5, 5, 'rates', true,
    'https://financialplanners.td.com/deivis.emini/office-locations.htm'),
  branch(4325614196, 10729926361, 1153752516, 'outer/-26_13.tile', -6376.45313, -3489.95312, 1.16667481, 4.6, 4.6, 'royal', true,
    'https://maps.rbcroyalbank.com/QC-MONTREAL-branch-5105', true),
  branch(6022901751, 10779613775, 1159151852, 'outer/-25_-2.tile', -6162.79329, 463.20738, -0.71813138, 4.4, 4.4, 'royal', true,
    'https://maps.rbcroyalbank.com/fr/QC-MONTREAL-branch-1891/1000'),
  branch(11181083915, 12664062607, 1080834926, 'outer/-15_14.tile', -3620.18942, -3699.39321, -2.15266793, 0.61, 6.6, 'penny', false,
    'https://locator.scotiabank.com/advisors/business-advisor/dalia1.yakhour'),
  branch(1018478248, 7227622375, 87545105, 'outer/-7_29.tile', -1515.71389, -7366.64953, -0.54241502, 4, 4, 'cent', false,
    'https://locations.cibc.com/qc/montr%C3%A9al/00301'),
  branch(3956137109, 4035286986, 340382520, '-4_-3.tile', -858.64021, 537.85633, 0.57907427, 3.45, 3.45, 'mount', true,
    'https://branches.bmo.com/fr-ca/qc/montreal/b0172/'),
];

export const BANK_FRONTAGE_IDS = BANK_FRONTAGES.map(f => f.id);
