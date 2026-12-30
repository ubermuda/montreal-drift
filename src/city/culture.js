// BAnQ public service points and selected museum sites. See docs/culture.md.
// Shared by the two search workers. No network requests or scene dependencies.
import sites from './culture-sites.json' with { type:'json' };

export const culture = sites.map(site => {
  const library = site.id.startsWith('library:');
  const names = [site.name, site.english, site.alias].filter(Boolean);
  return { ...site, names, category:library ? 'Public libraries' : 'Museums',
    terms:library ? 'library libraries public bibliothèque bibliothèques publique' : 'museum museums musée musées' };
});

// Reviewed legacy place keys. Different institutions can share a building.
// Never merge by proximity or remove other places on the same street.
export function culturePlaces(places) {
  const keys = new Set(culture.flatMap(site => (site.gps || []).map(pair => pair.join())));
  const models = new Set(culture.filter(s => s.model).map(s => s.name));
  return places.filter(([name, kind, x, z]) => !keys.has([x,z,name].join()) && !(kind === 'landmark' && models.has(name)));
}
