import { esplanade, stairView } from './stairs.js';
import names from './landmark-names.json' with { type: 'json' };

// Both pages use the same identifiers, even when a landmark and station share a name.
export function catalog(landmarks, buildings) {
  return [
    ...landmarks.map(landmark => {
      const { model, ring, x, z, turn } = landmark;
      const [name, ...aliases] = names[model] ?? [landmark.name ?? model];
      return { slug: 'landmark-' + model, landmark, aliases, kind: 'Landmarks',
        info: { name, x, z, turn, outlines: [ring] } };
    }),
    { slug:'place-des-arts', steps:esplanade, kind:'Landmarks',
      info:{ name:'Esplanade de la Place des Arts', ...stairView(esplanade) } },
    ...buildings.map(b => ({ ...b, kind: b.slug.startsWith('station-') ? 'Métro' :
      b.slug.startsWith('rem-') ? 'REM' : 'Buildings' })),
  ];
}

export async function readLandmarks() {
  const response = await fetch(import.meta.env.BASE_URL + 'city/map.json');
  if (!response.ok) throw new Error('Could not read the city map');
  return (await response.json()).landmarks;
}
