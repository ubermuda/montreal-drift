// Reuse the Plateau park lead. The similarly named Verdun park is separate.
export async function loadOutdoorRows() {
  const sources = [
    '© OpenStreetMap contributors (ODbL) · https://www.openstreetmap.org/way/4767368',
    'Upper pond · https://www.openstreetmap.org/relation/14474534',
    'Lower pond · https://www.openstreetmap.org/relation/14482536',
    'Island crossing · https://www.openstreetmap.org/way/433686254',
    'Spillway crossing · https://www.openstreetmap.org/way/433686256',
    'Spillway railing and lantern reference · https://commons.wikimedia.org/wiki/File:Footbridge_over_the_cascade_in_La_Fontaine_Park,_black_and_white.jpg',
    'Natural Resources Canada · HRDEM 2023 (Open Government Licence – Canada) · https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/QC-600023_52_CMM_2023-1m-dtm.tif',
    'Ville de Montréal · https://montreal.ca/articles/travaux-dans-le-parc-la-fontaine-projets-en-cours-49233',
  ];
  function component(id, name, evidence) {
    return { id, name, evidence:[evidence], fidelity:'Procedural', confidence:'Estimated', contributors:[] };
  }
  return [{
    id:'lead:L678', name:'Parc La Fontaine', category:'Park', area:'Le Plateau-Mont-Royal',
    address:'3819, avenue Calixa-Lavallée', x:86, z:-2715,
    customModel:true, status:'In game', presence:'In game', fidelity:'Procedural', sources, contributors:[],
    components:[
      component('terrain','Relief and ponds','Federal ground survey sampled every 10 m, blended at the perimeter. Water levels and bank widths estimated from the mapped shoreline and surrounding elevations.'),
      component('paths','Entrances and trails','Mapped ways clipped to park land. Widths estimated, stairs represented by slopes. Temporary works and closures are not tracked.'),
      component('bridges','Two footbridges','OpenStreetMap spans, four lantern positions and deck materials. Estimated widths, rails and colours.'),
      component('trees','Tree cover','Mapped tree points with path and building clearances. Tree sizes and seasonal appearance estimated.'),
    ],
  }];
}
