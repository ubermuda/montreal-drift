// Shared by the GPS and Compendium workers. One record per reviewed OSM
// identity, with no external requests. See docs/churches.md for selection rules.
import index from './church-index.json' with { type:'json' };

const diocese='https://diocesemontreal.org/fr/vie-communautaire/eglises-paroisses/';
const reviews = {
  'way/4320792':{ model:'landmark-basilica', active:'https://www.basiliquenotredame.ca/en/hours-and-rates' },
  'way/20167895':{ model:'cathedrale-christ-church', active:'https://www.montrealcathedral.ca/' },
  'node/12717551093':{ model:'landmark-cathedral', source:diocese+'cathedrale-marie-reine-monde-saint-jacques',
    aliases:['Mary, Queen of the World Cathedral'] },
  'way/87389036':{ model:'landmark-chapel', source:diocese+'dame-bon-secours-chapelle',
    aliases:['Notre-Dame-de-Bon-Secours Chapel','Our Lady of Good Help Chapel'] },
  'relation/6275154':{ lead:'L353', active:'https://saint-joseph.org/fr/messes/',
    title:'Oratoire Saint-Joseph du Mont-Royal', aliases:["Saint Joseph’s Oratory of Mount Royal","St Joseph Oratory"] },
  'way/112854784':{ lead:'H677', active:'https://stpatricksmtl.ca/', aliases:['Basilique Saint-Patrick','Basilique St Patrick'] },
  'way/20167892':{ lead:'H996', aliases:['Église unie Saint-James','Église unie St James'] },
  'node/12737422137':{ aliases:["Saint George’s Anglican Church","St George Anglican Church"] },
  'way/104104907':{ lead:'H138', converted:'Museum and concert hall · Musée et salle de concert',
    aliases:['Erskine and American United Church','Église Unie Erskine American','Salle Bourgie','Bourgie Hall'],
    source:'https://www.mbam.qc.ca/fr/le-musee/pavillon-claire-et-marc-bourgie/' },
  'way/208635310':{ converted:'Theatre · Salle de spectacle', aliases:['Église Notre-Dame-du-Perpétuel-Secours'],
    source:'https://www.theatreparadoxe.com/fr/a-propos-du-theatre-paradoxe' },
  'way/46867642':{ converted:'Hospice · Soins palliatifs', aliases:["St Raphael’s Church"],
    source:'https://maisonstraphael.org/wp-content/uploads/2019/11/maison-sr_rapport-annuel-en-final.pdf#page=5' },
  'way/46867748':{ converted:'Housing · Logements', source:'https://cdn-contenu.quebec.ca/cdn-contenu/adm/min/culture-communications/publications-adm/rapport/Patrimoine_religieux/rapport-barcelo.pdf#page=61' },
  'way/46866850':{ former:true, source:'https://www.lecarrousel.net/fin-du-projet-dimmobilisation-le-cube-dans-lancienne-eglise-sainte-brigide-de-kildare-a-montreal/' },
};

export const churchSites = index.map(site=>{
  const review=reviews[site.id] || {};
  const use=review.converted ? 'Converted' : review.former ? 'Former' : review.active ? 'Active' : site.mapped ? 'Mapped worship' : 'Unverified';
  const names=[...new Set([review.title || site.name, site.name, ...(site.alt || []), ...(review.aliases || [])])];
  const joined=names.join(' ');
  const terms=['church churches église églises',site.denomination,
    /cathedral|cathédrale/i.test(joined) && 'cathedral cathédrale',
    /chapel/i.test(joined) && 'chapel chapelle', /basil/i.test(joined) && 'basilica basilique',
    /oratory|oratoire/i.test(joined) && 'oratory oratoire',
    review.converted && 'converted convertie converties reconvertie reconverties former ancienne anciennes',
    review.former && 'former ancienne anciennes', review.active && 'active actives actif'].filter(Boolean).join(' ');
  return {...site, ...review, names, use, terms, key:'church:'+site.id.replace('/',':')};
});

// Replace the original matched labels in the search index only. Keep routes,
// source place arrays and existing landmark destinations intact.
export function churchPlaces(places, sites=churchSites) {
  const pins=new Map(), extra=new Map(), seen=new Set(), result=[];
  for (const site of sites) {
    for (const [x,z] of site.gps || []) pins.set(x+','+z,site);
    if (site.model) for (const name of site.names) extra.set(name,site);
  }
  function add(site, x, z, kind) {
    if (seen.has(site)) return;
    seen.add(site);
    result.push([site.names[0],kind,x,z,site]);
  }
  for (const place of places) {
    const [name,kind,x,z]=place;
    const match=pins.get(x+','+z);
    const site=match && match.names.includes(name) ? match : extra.get(name);
    if (site && Math.hypot(x-site.x,z-site.z)<100) add(site,x,z,kind);
    else result.push(place);
  }
  for (const site of sites) add(site,site.x,site.z,'church');
  return result;
}
