import { layout } from './sports-layout.js';
import fields from './sports.json' with { type: 'json' };

const contributors = []; // Reserved for GitHub handles. Data attribution is in sources.
const labels = {
  tennis: 'Tennis court', baseball: 'Baseball field', soccer: 'Soccer field', basketball: 'Basketball court',
  pickleball: 'Pickleball court', volleyball: 'Volleyball court', beachvolleyball: 'Beach volleyball area',
  boules: 'Boules area', american_football: 'American football field', canadian_football: 'Canadian football field',
};

export async function loadOutdoorRows() {
  const rows = Object.values(fields).flat();
  return rows.filter(r => r.sport !== 'fence').map(r => {
    const { x, z, sport, park } = r;
    const id = 'sports:osm:way:' + r.id;
    const sources = ['https://www.openstreetmap.org/way/' + r.id, '© OpenStreetMap contributors (ODbL) · docs/sports.md'];
    if (park) sources.push('https://montreal.ca/en/places/parc-la-fontaine');
    const components = [{
      id: id + ':outline', name: 'Mapped pitch outline', fidelity: 'Verified', confidence: 'Confirmed',
      evidence: [sources[0]], contributors,
    }];
    if (layout(r)) components.push({
      id: id + ':layout', name: layout(r) === 'diamond' ? 'Diamond and foul lines' : 'Markings and equipment',
      fidelity: 'Procedural', confidence: 'Estimated', evidence: ['Estimated from mapped field geometry. See docs/sports.md.'],
      contributors,
    });
    return {
      id, x, z, category: 'Sports', name: r.name || labels[sport] + (park ? ' · Parc La Fontaine' : ''),
      area: park ? 'Le Plateau-Mont-Royal' : 'Montréal', address: park ? 'Parc La Fontaine' : '',
      status: 'In game', presence: 'In game', fidelity: 'Procedural', sources, contributors, components,
      query: '', owner: '', slug: '',
    };
  });
}
