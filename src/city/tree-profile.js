// Artistic size limits in metres. DHP is a survey reading in centimetres.
// These are gameplay estimates, not botanical measurements or growth curves.
const maximumHeight = {
  maple:15, silverMaple:18, locust:15, ash:16, hackberry:14, oak:17, coffeetree:15,
  linden:15, ginkgo:14, elm:18, columnar:15, poplar:19, crabapple:7, lilac:6,
  spruce:16, pine:17, birch:13, generic:13,
};

const byGenus = new Map(Object.entries({
  Acer:'maple', Gleditsia:'locust', Fraxinus:'ash', Celtis:'hackberry', Quercus:'oak',
  Gymnocladus:'coffeetree', Tilia:'linden', Ginkgo:'ginkgo', Ulmus:'elm', Populus:'poplar',
  Malus:'crabapple', Syringa:'lilac', Picea:'spruce', Pinus:'pine', Betula:'birch',
  // Approximate forms for other small flowering trees and evergreens.
  Amelanchier:'lilac', Prunus:'crabapple', Cercis:'crabapple', Thuja:'spruce',
}));

export function treeProfile(latin) {
  if (!latin) return null;
  if (/'(Columnare|Fastigiata|Green Pillar|Pyramidalis|Armstrong|Red Rocket|Apollo|Erecta|Tower)'/.test(latin)) return 'columnar';
  if (latin.startsWith('Acer saccharinum')) return 'silverMaple';
  return byGenus.get(latin.split(' ')[0]) ?? 'generic';
}

export function estimateTree(latin, dhpCm, crownLimit) {
  const profile = treeProfile(latin);
  if (!profile || !(crownLimit > 0)) return null;
  const diameter = dhpCm > 0 ? dhpCm : 15;
  const small = profile === 'crabapple' || profile === 'lilac';
  const base = small ? 2.4 : 3.5;
  const maturity = 1 - Math.exp(-diameter / (small ? 20 : 45));
  const height = base + maturity * (maximumHeight[profile]-base);
  const spread = (small ? 0.55 : 0.62) + maturity * (small ? 0.78 : 1.65);
  return { profile, height, spread, crownLimit };
}
