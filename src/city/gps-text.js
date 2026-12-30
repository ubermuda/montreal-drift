import { isFrench, t } from '../i18n.js';

// Translate the worker's category at display time. Some of its labels are also
// used for ranking, and the rest of a result can include proper names.
const kinds = {
  Address:'Adresse', 'Street, nearest point':'Rue, point le plus proche', 'Street, no numbers known':'Rue sans numéros connus',
  'Bank branch':'Succursale bancaire', ATM:'Guichet automatique', 'Gas station':'Station-service',
  'Métro station':'Station de métro', 'Metro station':'Station de métro', 'Hospital site':'Hôpital',
  Campus:'Campus', Pavilion:'Pavillon', 'Long-term care':'Soins de longue durée', Entrance:'Entrée',
  Church:'Église', 'Public library':'Bibliothèque publique', Landmark:'Point de repère', Building:'Bâtiment',
  Caisse:'Caisse', Dépanneur:'Dépanneur', Épicerie:'Épicerie', Fruiterie:'Fruiterie', Café:'Café',
  'Acting school':'École de théâtre', 'Agrarian':'Matériel agricole', 'Alcohol':'Alcools',
  'Amusement center':'Centre de loisirs', 'Animal boarding':'Pension pour animaux',
  'Animal shelter':'Refuge pour animaux', 'Animal training':'Dressage', 'Anime':'Animation japonaise',
  'Antiques':'Antiquaire', 'Apartment':'Appartement', 'Appliance':'Électroménagers', 'Art':'Art',
  'Art school':'École d’art', 'Arts centre':'Centre d’art', 'Attraction':'Attraction',
  'Audiologist':'Audiologiste', 'Baby goods':'Articles pour bébés', 'Bag':'Sacs', 'Bakery':'Boulangerie',
  'Bank':'Banque', 'Bar':'Bar', 'Basket':'Paniers', 'Bathroom furnishing':'Articles de salle de bain',
  'Bead store':'Perles', 'Beauty':'Soins de beauté', 'Beauty school':'École d’esthétique', 'Bed':'Literie',
  'Beverages':'Boissons', 'Bicycle':'Vélos', 'Bicycle library':'Prêt de vélos', 'Boat':'Bateaux',
  'Boat rental':'Location de bateaux', 'Bookmaker':'Paris sportifs', 'Books':'Librairie',
  'Boutique':'Boutique', 'Brewing supplies':'Matériel de brassage', 'Bureau de change':'Bureau de change',
  'Bus station':'Gare d’autobus', 'Butcher':'Boucherie', 'Cafe':'Café', 'Camera':'Appareils photo',
  'Candles':'Bougies', 'Cannabis':'Cannabis', 'Car':'Concessionnaire', 'Car parts':'Pièces automobiles',
  'Car rental':'Location de voitures', 'Car repair':'Garage', 'Car wash':'Lave-auto', 'Carpet':'Tapis',
  'Casino':'Casino', 'Charity':'Organisme caritatif', 'Cheese':'Fromagerie', 'Chemist':'Parapharmacie',
  'Childcare':'Garderie', 'Chocolate':'Chocolaterie', 'Cinema':'Cinéma',
  'Cleaning products':'Produits d’entretien', 'Clinic':'Clinique', 'Clock':'Horloge', 'Clothes':'Vêtements',
  'Coffee':'Café', 'Collector':'Objets de collection', 'College':'Collège',
  'Community centre':'Centre communautaire', 'Computer':'Informatique', 'Confectionery':'Confiserie',
  'Conference centre':'Centre de congrès', 'Convenience':'Dépanneur', 'Copyshop':'Reprographie',
  'Cosmetics':'Cosmétiques', 'Courthouse':'Palais de justice', 'Coworking space':'Espace de travail partagé',
  'Craft':'Artisanat', 'Curtain':'Rideaux', 'Dairy':'Produits laitiers', 'Dancing school':'École de danse',
  'Deli':'Charcuterie', 'Dentist':'Dentiste', 'Dentures':'Prothèses dentaires',
  'Department store':'Grand magasin', 'Disused':'Hors service', 'Doctors':'Médecins',
  'Doityourself':'Bricolage', 'Dojo':'Dojo', 'Doors':'Portes', 'Dressing room':'Vestiaire',
  'Dressmaker':'Couture', 'Driving school':'École de conduite', 'Dry cleaning':'Nettoyeur',
  'E-cigarette':'Vapotage', 'Electrical':'Matériel électrique', 'Electronics':'Électronique',
  'Erotic':'Boutique érotique', 'Esoteric':'Ésotérisme', 'Estate agent':'Agence immobilière',
  'Events venue':'Salle de réception', 'Fabric':'Tissus', 'Farm':'Ferme', 'Fashion':'Mode',
  'Fashion accessories':'Accessoires de mode', 'Fast food':'Restauration rapide',
  'Ferry terminal':'Gare fluviale', 'Fire station':'Caserne de pompiers', 'Fireplace':'Foyers',
  'First aid school':'École de secourisme', 'Flag':'Drapeaux', 'Flooring':'Revêtement de sol',
  'Florist':'Fleuriste', 'Food':'Alimentation', 'Food court':'Aire de restauration',
  'Forklift':'Chariots élévateurs', 'Fountain':'Fontaine', 'Frame':'Encadrement', 'Frozen food':'Surgelés',
  'Fuel':'Station-service', 'Funeral directors':'Services funéraires', 'Funeral hall':'Salon funéraire',
  'Furniture':'Meubles', 'Gallery':'Galerie', 'Games':'Jeux', 'Garden centre':'Centre jardin', 'Gas':'Gaz',
  'General':'Magasin général', 'Gift':'Cadeaux', 'Grave yard':'Cimetière', 'Greengrocer':'Fruiterie',
  'Grocery':'Épicerie', 'Guest house':'Gîte', 'Hairdresser':'Salon de coiffure',
  'Hairdresser supply':'Matériel de coiffure', 'Hardware':'Quincaillerie',
  'Headshop':'Accessoires pour fumeurs', 'Health food':'Aliments naturels', 'Health post':'Poste de santé',
  'Hearing aids':'Prothèses auditives', 'Herbalist':'Herboristerie', 'Hifi':'Haute fidélité',
  'Hobby':'Loisirs', 'Hookah lounge':'Salon de chicha', 'Hospital':'Hôpital', 'Hostel':'Auberge de jeunesse',
  'Hotel':'Hôtel', 'Household linen':'Linge de maison', 'Houseware':'Articles ménagers',
  'Hvac':'Chauffage et climatisation', 'Hydroponics':'Hydroponie', 'Ice cream':'Crème glacée',
  'Import':'Importation', 'Industrial machinery':'Machinerie industrielle',
  'Interior decoration':'Décoration intérieure', 'Internet cafe':'Café Internet',
  'Internet service provider':'Fournisseur Internet', 'Jewelry':'Bijouterie', 'Karaoke box':'Karaoké',
  'Kindergarten':'Maternelle', 'Kitchen':'Cuisines', 'Language school':'École de langues',
  'Laundry':'Buanderie', 'Lavoir':'Lavoir', 'Leather':'Cuir', 'Library':'Bibliothèque', 'Lighting':'Éclairage',
  'Locksmith':'Serrurier', 'Lottery':'Loterie', 'Lounge':'Salon', 'Mall':'Centre commercial',
  'Marine':'Nautisme', 'Market':'Marché', 'Marketplace':'Place du marché', 'Martial arts':'Arts martiaux',
  'Massage':'Massothérapie', 'Medical supply':'Matériel médical', 'Military surplus':'Surplus militaire',
  'Mobile phone':'Téléphonie mobile', 'Mobility scooter':'Aides à la mobilité', 'Money lender':'Prêteur',
  'Money transfer':'Transfert d’argent', 'Motel':'Motel', 'Motorcycle':'Motos',
  'Motorcycle repair':'Réparation de motos', 'Museum':'Musée', 'Music':'Musique',
  'Music school':'École de musique', 'Musical instrument':'Instruments de musique', 'New age':'Nouvel âge',
  'Newsagent':'Kiosque à journaux', 'Nightclub':'Boîte de nuit', 'Nursing home':'Centre d’hébergement',
  'Nutrition supplements':'Suppléments alimentaires', 'Nuts':'Noix', 'Optician':'Opticien',
  'Outdoor':'Plein air', 'Paint':'Peinture', 'Parking space':'Place de stationnement',
  'Party':'Articles de fête', 'Pasta':'Pâtes', 'Pastry':'Pâtisserie', 'Pawnbroker':'Prêteur sur gages',
  'Payment centre':'Centre de paiement', 'Perfumery':'Parfumerie', 'Pest control':'Extermination',
  'Pet':'Animalerie', 'Pet grooming':'Toilettage', 'Pharmacy':'Pharmacie', 'Photo':'Photographie',
  'Piano':'Pianos', 'Picnic site':'Aire de pique-nique', 'Place of worship':'Lieu de culte',
  'Police':'Poste de police', 'Post depot':'Centre postal', 'Post office':'Bureau de poste',
  'Pottery':'Poterie', 'Prep school':'École préparatoire', 'Printer ink':'Encre pour imprimantes',
  'Printing':'Imprimerie', 'Psychic':'Voyance', 'Pub':'Pub', 'Public bath':'Bains publics',
  'Public bookcase':'Boîte à livres', 'Pyrotechnics':'Pyrotechnie', 'Radiotechnics':'Radiotechnique',
  'Religion':'Articles religieux', 'Rental':'Location', 'Repair':'Réparation',
  'Research institute':'Institut de recherche', 'Restaurant':'Restaurant', 'School':'École',
  'Scuba diving':'Plongée', 'Seafood':'Poissonnerie', 'Second hand':'Articles d’occasion', 'Sewing':'Couture',
  'Shoe repair':'Cordonnerie', 'Shoes':'Chaussures', 'Silverware':'Argenterie',
  'Skateshop':'Planche à roulettes', 'Ski':'Ski', 'Smoke shop':'Articles pour fumeurs',
  'Social centre':'Centre social', 'Social facility':'Services sociaux', 'Spices':'Épices', 'Sports':'Sports',
  'Stationery':'Papeterie', 'Storage rental':'Entreposage', 'Stripclub':'Club de danse érotique',
  'Studio':'Studio', 'Supermarket':'Supermarché', 'Swimming pool':'Piscine', 'Tailor':'Tailleur',
  'Tattoo':'Tatouage', 'Taxi':'Taxi', 'Tea':'Thé', 'Telecommunication':'Télécommunications',
  'Television':'Télévision', 'Theatre':'Théâtre', 'Ticket':'Billetterie', 'Tiles':'Carrelage',
  'Tobacco':'Tabac', 'Toilets':'Toilettes', 'Tool hire':'Location d’outils', 'Townhall':'Hôtel de ville',
  'Toys':'Jouets', 'Tractor':'Tracteurs', 'Trade':'Fournitures professionnelles', 'Training':'Formation',
  'Travel agency':'Agence de voyages', 'Trophy':'Trophées', 'Truck repair':'Réparation de camions',
  'Tyres':'Pneus', 'University':'Université', 'Vacuum cleaner':'Aspirateurs',
  'Variety store':'Magasin à rayons', 'Veterinary':'Clinique vétérinaire', 'Video':'Vidéo',
  'Video games':'Jeux vidéo', 'Viewpoint':'Belvédère', 'Watches':'Montres', 'Water':'Eau',
  'Water point':'Point d’eau', 'Water sports':'Sports nautiques', 'Weight loss':'Perte de poids',
  'Wholesale':'Vente en gros', 'Wigs':'Perruques', 'Window blind':'Stores', 'Windows':'Fenêtres', 'Wine':'Vin',
  'Workshop':'Atelier', 'Zoo':'Zoo',
};

const details = {
  'estimated approach':'accès estimé', 'mapped entrance':'entrée cartographiée', 'estimated site':'emplacement estimé',
  Converted:'reconvertie', Former:'ancienne', Active:'active', 'Mapped worship':'lieu de culte cartographié', Unverified:'non vérifiée',
};

export function gpsNote(note) {
  if (!isFrench()) return note;
  if (note.startsWith('Closest to ')) return note.replace('Closest to ', 'Adresse la plus proche du ');
  const [kind, ...rest] = note.split(' · ');
  if (rest.length && ['Church','Public library','Museum','Hospital site','Entrance','Long-term care','Pavilion','Campus'].includes(kind)) {
    rest[0] = details[rest[0]] ?? rest[0];
  }
  return [kinds[kind] ?? 'Lieu', ...rest].join(' · ');
}

const errors = {
  'Teleport cancelled.':'Téléportation annulée.',
  'Could not load that area. Please try again.':'Impossible de charger cette zone. Réessaie.',
  'That point is outside the map.':'Ce point est hors de la carte.',
  'No safe road nearby. Try another point.':'Aucune route sûre à proximité. Choisis un autre point.',
  'No clear road nearby. Pick another point.':'Aucune route dégagée à proximité. Choisis un autre point.',
  'Please select the destination again.':'Sélectionne de nouveau la destination.',
  'Landing unavailable. Try another point.':'Point d’arrivée inaccessible. Choisis un autre point.',
};

export function landingError({ message }) {
  return t(message || 'Could not load that area. Try another point.', errors[message] || 'Impossible de charger cette zone. Choisis un autre point.');
}
