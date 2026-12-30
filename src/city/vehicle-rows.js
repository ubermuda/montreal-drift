import { vehicleStats } from './vehicle-stats.js';

// Keep the Compendium worker independent of traffic simulation and Three.js.
const vehicles = [
  ['player','Player car','Voiture du joueur','Player','drift conduite joueur'],
  ['car','Sedan','Berline','Civilian traffic','voiture auto'],
  ['hatchback','Hatchback','Voiture à hayon','Civilian traffic','compacte'],
  ['wagon','Station wagon','Familiale','Civilian traffic','break'],
  ['suv','SUV','VUS','Civilian traffic','sport utility véhicule utilitaire sport'],
  ['crossover','Crossover','Multisegment','Civilian traffic','VUS compact'],
  ['minivan','Minivan','Minifourgonnette','Civilian traffic','monospace'],
  ['pickup','Pickup truck','Camionnette','Civilian traffic','pick up'],
  ['van','Van','Fourgonnette','Civilian traffic','fourgon'],
  ['delivery','Delivery van','Fourgon de livraison','Freight','cargo colis'],
  ['taxi','Taxi','Taxi','Passenger transport','cab'],
  ['bus','City bus','Autobus urbain','Public transit','STM transport en commun'],
  ['garbage','Garbage truck','Camion à ordures','Municipal services','refuse déchets collecte'],
  ['plow','Snowplow','Chasse-neige','Municipal services','snow plough déneigement voirie'],
  ['tractor','Sidewalk tractor','Tracteur de trottoir','Municipal services','snow déneigement'],
  ['police','Police car','Voiture de police','Emergency response','patrol patrouille urgence'],
  ['ambulance','Ambulance','Ambulance','Emergency response','paramedic ambulancier urgence'],
  ['fire','Fire engine','Camion de pompiers','Emergency response','fire truck incendie urgence'],
];

export function vehicleRows() {
  return vehicles.map(([kind,name,french,role,aliases]) => ({
    id:'vehicle:'+kind, category:'Vehicles', name, kind, role, french,
    vehicleTerms:[kind,french,role,aliases,'véhicule'].join(' '),
    x:null, z:null, area:'', address:'', query:'', slug:'', owner:'',
    status:'In game', presence:'In game', fidelity:'Hand-modelled', contributors:[],
    stats:vehicleStats(kind),
    sources:['src/city/vehicle-stats.js', 'docs/handling.md', kind==='player' ? 'src/city/car.js' : 'src/city/npc.js', 'src/city/horn-sound.js'],
    components:[{ id:'handling', name:'Handling', confidence:'Estimated', fidelity:'Unknown',
      contributors:[], evidence:['src/city/vehicle-stats.js'] }],
  }));
}
