import { isFrench } from '../i18n.js';

// Display vocabulary only. The worker, deep links and contribution workflow
// use the same identifiers regardless of language.
const french = {
  'Building leads':'Bâtiments à vérifier', Buildings:'Bâtiments', Churches:'Églises', Crossings:'Traversées',
  'Cycling segments':'Tronçons cyclables', Footprints:'Empreintes au sol', 'Fuel stations':'Stations-service',
  Hospitals:'Hôpitaux', Landmarks:'Points de repère', Museums:'Musées', 'Outdoor sites':'Lieux extérieurs',
  Parks:'Parcs', 'Public libraries':'Bibliothèques publiques', 'Railway tracks':'Voies ferrées',
  'Road surfaces':'Revêtements de chaussée', Signs:'Panneaux', Storefronts:'Devantures',
  'Street furniture':'Mobilier urbain', Streets:'Rues', Vehicles:'Véhicules',
  'Storefront or service':'Commerce ou service', Industrial:'Industrie', Office:'Bureau',
  'Former tenant':'Ancien occupant', 'Commercial site':'Site commercial', Workshop:'Atelier',
  'Banks and ATMs':'Banques et guichets', 'Bank branch · Succursale':'Succursale',
  'Credit union · Caisse':'Caisse', 'ATM · Guichet automatique':'Guichet automatique',
  'model wall':'mur du modèle', 'map pin':'repère sur la carte', 'estimated from geometry':'estimation selon la géométrie',
  'municipal point':'repère municipal', 'Historical listing. Centre Hortense-Duclos occupies this address.':'Ancienne fiche. Le Centre Hortense-Duclos occupe cette adresse.',
  'Regular season archive':'Archive de la saison régulière',
  Unverified:'À vérifier', 'Mapped worship':'Lieu de culte cartographié', Active:'En activité', Former:'Ancienne église', Converted:'Reconvertie',
  Player:'Joueur', 'Civilian traffic':'Circulation civile', Freight:'Transport de marchandises',
  'Passenger transport':'Transport de personnes', 'Public transit':'Transport en commun',
  'Municipal services':'Services municipaux', 'Emergency response':'Services d’urgence',
  'Top speed':'Vitesse maximale', Mass:'Masse', Launch:'Accélération', 'Max braking':'Freinage maximal',
  Grip:'Adhérence', Sturdiness:'Robustesse', Handling:'Conduite',
  Modelled:'Modélisé', Procedural:'Procédural', 'Preview only':'Aperçu seulement', 'Not in game':'Hors jeu',
  Unconfirmed:'Non confirmé', 'In game':'Dans le jeu', Unknown:'Inconnu', Verified:'Vérifié',
  'Hand-modelled':'Modélisé à la main', 'Component accuracy':'Précision de l’élément', Estimated:'Estimé',
  Confirmed:'Confirmé', Presence:'Présence', Fidelity:'Fidélité', Unplaced:'Non placé', object:'objet', segment:'tronçon',
  'No fixed location':'Sans lieu fixe', 'Location unknown':'Lieu inconnu', 'Find in GPS':'Chercher dans le GPS',
  'Outside map':'Hors carte', 'Drive there':'Y aller',
  'No map pin. Check GPS matches before choosing a destination.':'Aucun repère. Vérifie les résultats du GPS avant de choisir une destination.',
  'Outside mapped tiles. Try the nearest safe road within 3 km.':'Hors de la zone cartographiée. Essaie la route sûre la plus proche dans un rayon de 3 km.',
  'Start on a safe road near the track.':'Départ sur une route sûre près de la voie ferrée.',
  'Start at the map pin or a safe nearby road.':'Départ au repère ou sur une route sûre à proximité.',
  'Drive to the mapped area. The feature may be absent from the game.':'Se rendre dans le secteur indiqué. L’élément pourrait être absent du jeu.',
  'Unnamed road':'Rue sans nom', 'Canadian football field':'Terrain de football canadien',
  'Baseball field':'Terrain de baseball', 'Tennis court':'Terrain de tennis', 'Soccer field':'Terrain de soccer',
  'Boules area':'Terrain de pétanque', 'Basketball court':'Terrain de basketball', 'Volleyball court':'Terrain de volleyball',
  'Beach volleyball area':'Terrain de volleyball de plage', 'Pickleball court':'Terrain de pickleball',
  'American football field':'Terrain de football américain',
  'Estimated shape and scale at the mapped position.':'Forme et échelle estimées à l’emplacement indiqué.',
  'cycle route':'voie cyclable', 'pedestrian route':'voie piétonne', intersection:'intersection', carriageway:'chaussée',
  'building footprint':'empreinte du bâtiment', 'sign support':'support de panneau', 'another street object':'autre élément de la rue',
  'BIXI station or clearance aisle':'station BIXI ou allée de dégagement', 'another mapped object':'autre objet cartographié',
  'gate, entrance or driveway':'portail, entrée ou accès pour véhicules', 'adjacent base prop':'mobilier adjacent',
  'parked vehicle':'véhicule stationné', crosswalk:'passage pour piétons',
  'No confirmed sidewalk':'Trottoir non confirmé', 'No nearby mapped junction':'Aucune intersection cartographiée à proximité',
  'Road overlap':'Chevauchement avec la chaussée', 'Uncertain approach':'Approche incertaine', 'Signal conflict':'Conflit avec un feu',
  'Unresolved street axis':'Axe de rue indéterminé', 'Building clearance':'Dégagement du bâtiment',
  'Existing prop':'Mobilier existant', 'Cycle route clearance':'Dégagement de la voie cyclable', 'Dock clearance':'Dégagement des bornes',
  'Estimated mounting and orientation':'Installation et orientation estimées',
  'BIXI dock generator':'Générateur de bornes BIXI', 'Storefront generator':'Générateur de devantures',
  'Furniture placement code':'Code de placement du mobilier', 'Sign placement code':'Code de placement de la signalisation',
  Modelling:'Modélisation', Survey:'Relevé', 'Site point':'Emplacement du site', facility:'Établissement',
  'long-term care':'Soins de longue durée', pavilion:'Pavillon', 'Shared Glen campus point':'Point commun du site Glen',
  'address only':'adresse seulement', 'visible entrance, estimated placement':'entrée visible, emplacement estimé',
  'Map outline':'Contour cartographié', 'Materials and windows':'Matériaux et fenêtres',
  'Estimated site point':'Emplacement estimé', 'Mapped main entrance':'Entrée principale cartographiée',
  'Estimated map point':'Repère estimé', 'Relief and ponds':'Relief et étangs', 'Entrances and trails':'Entrées et sentiers',
  'Two footbridges':'Deux passerelles', 'Tree cover':'Couvert arboré', 'Model geometry':'Géométrie du modèle', Plaza:'Place',
  'Spire height':'Hauteur de la flèche', 'Crossing tower height':'Hauteur de la tour de croisée',
  'Pond terrace and curved approaches':'Terrasse de l’étang et accès en courbe',
  'Side-facing stair, balconies and rear spiral':'Escalier latéral, balcons et escalier arrière en colimaçon',
  'Station entrance details':'Détails de l’entrée de la station', 'Open stage and stepped wooden seating':'Scène ouverte et gradins en bois',
  'Garden approach and lane grade':'Accès au jardin et pente de la ruelle', 'Berri stair, stoop and balconies':'Escalier, perron et balcons sur Berri',
  'Rear spiral and galleries':'Escalier arrière en colimaçon et galeries', 'Mapped pitch outline':'Contour du terrain cartographié',
  'Markings and equipment':'Marquage et équipement', 'Diamond and foul lines':'Losange et lignes de démarcation',
  'Mapped railway':'Chemin de fer cartographié', 'Track position and length':'Position et longueur de la voie',
  'Storefront details':'Détails de la devanture', 'Mapped business location':'Emplacement du commerce cartographié',
  'Grocery classification':'Classement des épiceries', 'Mapped shop entrance':'Entrée du commerce cartographiée',
  'Generated storefront':'Devanture générée', 'Mapped canopy':'Auvent cartographié', 'Pump islands':'Îlots de pompes',
  'Roadside sign':'Enseigne en bord de route', 'Mapped dispenser positions':'Emplacements des pompes cartographiés',
  'Mapped entrance near wall':'Entrée cartographiée près du mur', 'BIXI station':'Station BIXI',
  'Docks, kiosk and bicycles':'Bornes, terminal et vélos', 'Source reconciliation':'Recoupement des sources',
  'McGill University café':'Café de l’Université McGill', 'Generated bank sign':'Enseigne bancaire générée',
  'Bank record reconciliation':'Recoupement des fiches bancaires', 'Mapped location':'Emplacement cartographié',
  'Shared street':'Rue partagée', 'Position and width':'Position et largeur', 'Painted lane':'Bande cyclable',
  'Protected track':'Piste protégée', 'Off-street path':'Piste en site propre', 'Protected track (estimated)':'Piste protégée (estimation)',
  'Mapped surface':'Revêtement cartographié', 'Estimated finish':'Finition estimée', 'Road surface':'Revêtement de chaussée',
};

export function term(key) {
  return isFrench() && Object.hasOwn(french,key) ? french[key] : key;
}

export function componentName(value) {
  return value.split(' · ').map(term).join(' · ');
}

export function displayName(row) {
  if (row.tenant) return row.tenant;
  if (!isFrench()) return row.name;
  if (row.french) return row.french;
  if (row.category === 'Sports') return componentName(row.name);
  if (row.name === 'Building · '+row.id) return 'Bâtiment · '+row.id;
  if (row.name === 'Crossing · '+row.id.split(':')[1]) return 'Traversée · '+row.id.split(':')[1];
  return row.name === 'Unnamed road' ? term(row.name) : row.name;
}

const stores = {
  pharmacy:'pharmacie', clothes:'vêtements', cafe:'café', cinema:'cinéma', department_store:'magasin à rayons',
  shoes:'chaussures', supermarket:'supermarché', fuel:'station-service', car_wash:'lave-auto', convenience:'dépanneur',
  video:'vidéo', ice_cream:'bar laitier', locksmith:'serrurier', copyshop:'reprographie', doityourself:'bricolage',
  hardware:'quincaillerie', hotel:'hôtel', hostel:'auberge', fast_food:'restauration rapide', laundry:'buanderie',
  car_rental:'location de voitures', music_school:'école de musique', car_repair:'garage', books:'librairie',
  bakery:'boulangerie', bicycle:'vélos', coffee:'café', electronics:'électronique', pet:'animalerie', butcher:'boucherie',
  cosmetics:'cosmétiques', nightclub:'boîte de nuit', dentist:'dentiste', alcohol:'alcool', fitness_centre:'centre sportif',
  hairdresser:'salon de coiffure', theatre:'théâtre', dry_cleaning:'nettoyeur', tailor:'tailleur', optician:'opticien',
  fashion_accessories:'accessoires de mode', toys:'jouets', baby_goods:'articles pour bébés', dance:'danse', tea:'thé',
  variety_store:'bazar', deli:'charcuterie', grocery:'épicerie', beauty:'soins de beauté', florist:'fleuriste',
  'site/warehouse':'entrepôt', 'office/company':'entreprise', 'site/industrial':'industrie', 'site/retail':'commerce de détail',
  'site/commercial':'commerce', 'office/ngo':'ONG', restaurant:'restaurant', bar:'bar', pub:'pub', motel:'motel', sports:'sports',
};

export function storeLabel(key) {
  if (!isFrench()) return key?.replaceAll('_',' ');
  // Keep municipal descriptions and bilingual bank types. Other raw OSM tags
  // remain in the record and search index, alongside the broader category.
  if (Object.hasOwn(stores,key)) return stores[key];
  return /^[A-ZÉ]/.test(key) ? term(key) : '';
}

export function coverageNote(note) {
  if (!isFrench()) return note;
  const n = note.match(/[0-9][0-9,]*/g)?.map(s => s.replaceAll(',', ' '));
  if (note.includes(' exterior footprints')) return `${n[0]} empreintes extérieures sur ${n[1]} tuiles. Le total exclut les cours, les doublons, les modèles intégrés, les bâtiments manquants et ${n[2]} contours déjà couverts en tout ou en partie. Un bâtiment peut avoir plusieurs empreintes.`;
  if (note.startsWith('Evidence and estimates')) return 'Les observations et les estimations concernent chaque élément séparément. Réserver une tâche ne donne pas le statut d’auteur.';
  if (note.startsWith('Footprint queries')) return 'Les recherches par empreinte sélectionnent la géométrie de la carte. Vérifie les portes, les limites du site et le relief. Les adresses sont indicatives. Les secteurs suivent les noms à proximité, sans tenir compte des limites administratives.';
  if (note.startsWith('Parks include')) return 'Les parcs proviennent des données municipales et de pistes historiques. Leurs positions sont estimées. La couverture des villes voisines est partielle. Un parc peut regrouper plusieurs terrains de sport et installations.';
  if (note.startsWith('Historical leads')) return 'Plusieurs fiches historiques peuvent concerner un même bâtiment. Les résultats GPS et les adresses uniques sont regroupés si possible. Les autres fiches restent à vérifier.';
  if (note.startsWith('Gallery entries')) return 'La galerie compte les entrées de station séparément et inclut les aperçus hors carte. On compte les devantures par commerce, sans compter chaque mur ni tous les occupants possibles.';
  if (note.startsWith('Streets group')) return 'Les rues sont regroupées par nom GPS et les traversées par voies de pont reliées. Une route ou un pont peut être praticable même si son apparence reste à confirmer.';
  if (note.startsWith('© OpenStreetMap contributors')) return '© contributeurs d’OpenStreetMap (ODbL), Ville de Montréal (CC BY 4.0), Ressources naturelles Canada. Consulte le guide des données pour les sources et la couverture.';
  if (note.includes(' hospital records')) return `${n[0]} fiches hospitalières incluent un campus, des établissements, des centres de soins de longue durée et un pavillon. Sélection montréalaise du MSSS M02 (CC BY 4.0) et du CUSM. Emplacements estimés. Les adresses ne garantissent ni la visibilité des portes ni les services actuels.`;
  if (note.startsWith('Road surfaces include')) return `${n[0]} voies OSM avec revêtement précisé, dont l’asphalte du chemin Olmsted. ${n[1]} tuiles vérifiées sur ${n[2]}. Une correspondance peut être partielle. Le revêtement habituel s’applique à ${n[3]} voies asphaltées et l’apparence par défaut à ${n[4]} voies sans indication de surface.`;
  if (note.includes(' municipal cycling segments')) return `${n[0]} tronçons cyclables municipaux dont ${n[1]} du REV. Un trajet peut compter plusieurs tronçons. « Dans le jeu » indique la présence d’au moins une bande, parfois discontinue ou saisonnière.`;
  if (note.includes(' church sites from OpenStreetMap')) return `${n[0]} églises répertoriées dans OpenStreetMap (${note.match(/\(([^)]+)\)/)?.[1].replace('December','décembre')}). Les lieux de culte cartographiés ne confirment pas les services actuels. Positions estimées. Voir docs/churches.md.`;
  if (note.startsWith('Could not load') || note.includes('unavailable')) {
    const source = note.match(/cycling|road surface|hospital|bank|fuel|café|store|bixi|rail|park|sport|saint-denis/i)?.[0].toLowerCase();
    const section = { cycling:'Vélo', 'road surface':'Chaussées', hospital:'Hôpitaux', bank:'Banques', fuel:'Stations-service',
      café:'Cafés', store:'Commerces', bixi:'BIXI', rail:'Voies ferrées', park:'Parcs', sport:'Sports', 'saint-denis':'Saint-Denis' }[source];
    return (section ? section+' · ' : '')+'Certaines données sont indisponibles. Les résultats peuvent être incomplets.';
  }
  return note;
}
