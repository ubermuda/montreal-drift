// Forgiving search over addresses, streets and places. Plain code, no drawing: it runs in the GPS worker and in tests.
// Each word typed must match a word of the name: whole, its beginning, in the other language, or with a slip of the finger.
import { churchPlaces } from './churches.js';
import { culture, culturePlaces } from './culture.js';

const SAME = Object.fromEntries(Object.entries({
  saint: 'st ste sainte saints saintes', rue: 'street str', avenue: 'av ave', boulevard: 'boul blvd bd boulevards', chemin: 'ch road rd', place: 'pl square sq', autoroute: 'aut highway hwy',
  est: 'e east', ouest: 'o w west', nord: 'n north', sud: 's south',
}).flatMap(([to, from]) => from.split(' ').map((f) => [f, to])));
const WEAK = new Set('rue avenue boulevard chemin place autoroute allee ruelle cote impasse croissant de du des la le les l d the of and et a au aux'.split(' ')); // nice to match, never required
const ALSO = Object.fromEntries(Object.entries({
  park: 'parc', pine: 'pins', pines: 'pins', mountain: 'montagne', lawrence: 'laurent', main: 'laurent', james: 'jacques', peter: 'pierre', dominic: 'dominique', john: 'jean', mount: 'mont',
  dorchester: 'levesque', university: 'bourassa', craig: 'antoine', market: 'marche', museum: 'musee', cathedral: 'cathedrale', church: 'eglise', library: 'bibliotheque', hospital: 'hopital', bridge: 'pont', theater: 'theatre',
}));

const words = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').split(/[^a-z0-9]+/).filter(Boolean)
  .map((raw) => { const nth = /^(\d+)(e|er|re|ere|eme|ieme|nd|rd|th|st)$/.exec(raw); const same = nth ? `${nth[1]}e` : SAME[raw] ?? raw; return { raw, same, weak: WEAK.has(same) }; });

/** Splits what was typed into a house number, if there is one, and words. */
export function read(query) {
  let text = query.trim().replace(/\b[a-z]\d[a-z]\s?\d[a-z]\d\b/i, ' '); // a postal code
  const parts = text.split(','); let kept = ''; // "1455, rue Peel, Montréal" -> up to the first part with a word in it
  for (const p of parts) { kept += ` ${p}`; if (/\p{L}{2}/u.test(p)) break; }
  text = kept.replace(/(\d+)\s*-\s*(\d+)(?=\s|$)/, (_, a, b) => (b.length < a.length ? a : b)); // "4-1455 Peel" is a flat, "1455-57" a pair of doors
  const all = words(text);
  // "Mountain St", "Peel St W": after a name, St is a street and not a saint.
  all.forEach((w, i) => { if (w.raw === 'st' && all.slice(0, i).some((o) => !o.weak && !/^\d/.test(o.raw)) && all.slice(i + 1).every((o) => /^(est|ouest|nord|sud)$/.test(o.same))) all[i] = { raw: 'rue', same: 'rue', weak: true }; });
  const at = all.findIndex((w) => /^\d+[a-d]?$/.test(w.raw));
  return { all, number: at < 0 ? null : parseInt(all[at].raw, 10), rest: all.filter((_, i) => i !== at) };
}

/** Is a one or two slips away from the beginning of b? */
function nearly(a, b) {
  if (/^\d/.test(a)) return false; // a number is another number, not a slip
  const slips = a.length >= 8 ? 2 : a.length >= 3 ? 1 : 0; if (!slips || a[0] !== b[0] || b.length < a.length - slips) return false;
  let two = []; let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], two[j - 2] + 1); // two letters swapped
    }
    two = row; row = next;
  }
  return Math.min(...row) <= slips;
}

function fit(word, tokens, loose) {
  let best = 0;
  for (const t of tokens) {
    if (word.same === t.same) return word.raw === t.raw || word.weak ? 3 : 2.9;
    if (t.raw.startsWith(word.raw)) best = Math.max(best, 2);
    else if (ALSO[word.raw] === t.same) best = Math.max(best, 2.6);
    else if (loose && !best && nearly(word.raw, t.raw)) best = 1;
  }
  return best;
}

/** How well a name answers the words, or -1. */
function score(typed, tokens, loose) {
  const strong = typed.some((w) => !w.weak); let sum = 0; const lead = tokens.find((t) => !t.weak) ?? tokens[0];
  for (const w of typed) {
    const s = fit(w, tokens, loose);
    if (!s) { if (!strong || !w.weak) return -1; sum -= 0.3; } else sum += w.weak && strong ? s * 0.15 : s;
  }
  if (strong && lead && fit(typed.find((w) => !w.weak), [lead], loose)) sum += 1;
  const extra = tokens.filter((t) => !t.weak).length - typed.filter((w) => !w.weak).length; return sum - Math.max(0, extra) * 0.25;
}

/**
 * The address on a street that a number belongs to, or the closest one there is. Towns on the island share street names, so the same
 * address can exist several times: nearest first, no two within 1.5 km of each other.
 */
function doors(numbers, wanted, x, z) {
  let best = []; let miss = Infinity;
  for (let i = 0; i < numbers.length; i += 4) {
    const low = numbers[i]; const high = low + numbers[i + 1]; const inside = wanted >= low && wanted <= high; const even = (wanted - low) % 2 === 0;
    const off = inside && even ? numbers[i + 1] / 1e4 : (inside ? 1 : Math.min(Math.abs(wanted - low), Math.abs(wanted - high))) + (even ? 0 : 0.5);
    if (off < miss) { miss = off; best = []; }
    if (off === miss) best.push({ number: inside && even ? wanted : Math.abs(wanted - low) <= Math.abs(wanted - high) ? low : high, x: numbers[i + 2], z: numbers[i + 3], exact: inside && even, miss });
  }
  const away = (d) => Math.hypot(d.x - x, d.z - z); const out = [];
  for (const d of best.sort((a, b) => away(a) - away(b))) if (out.every((o) => Math.hypot(o.x - d.x, o.z - d.z) > 1500)) out.push(d);
  return out;
}

const KIND = { metro: 'Metro station', landmark: 'Landmark', building: 'Building' };
const kindOf = (k) => KIND[k] ?? k[0].toUpperCase() + k.slice(1).replace(/_/g, ' ');

/** data: gps.json with its steps already added up (see route.js, unpack). */
export function createSearch(data) {
  const lines = new Map(); // every point of each named street, for "the nearest part of rue Peel"
  for (const e of data.edges) if (e.name >= 0) { if (!lines.has(e.name)) lines.set(e.name, []); lines.get(e.name).push(e.line); }
  const streets = data.streets.map(([label, name, numbers]) => ({ label, name, numbers, tokens: words(label) }));
  const covered = new Set(streets.map((s) => s.name));
  data.names.forEach((label, name) => { if (!covered.has(name) && lines.has(name)) streets.push({ label, name, numbers: [], tokens: words(label) }); });
  const places = churchPlaces(culturePlaces(data.places)).map(([label, kind, x, z, site]) => {
    const tokens=words(label);
    if (!site?.names) return { label,kind,x,z,tokens };
    // Search translated names and use labels without penalising long aliases.
    const aliases=words([...site.names.slice(1),site.terms].join(' ')).map(t=>({...t,weak:true}));
    return { label,kind,x,z,tokens:tokens.concat(aliases),site };
  });
  const sites = culture.filter(site => !site.closed && !site.offMap).map(site => {
    const library = site.id.startsWith('library:');
    const kind = library ? 'Public library' : 'Museum';
    const names = [...site.names, kind, ...(library ? ['Bibliothèque publique', 'Libraries', 'Bibliothèques'] : ['Musée','Musées','Museums'])];
    for (const name of site.names) {
      names.push(kind + ' ' + name, (library ? 'Bibliothèque ' : 'Musée ') + name);
    }
    const location = site.entrance ? 'mapped entrance' : 'estimated site';
    return { site, names:names.map(words), note:kind + ' · ' + location };
  });
  const nearestOn = (s, x, z) => {
    let best = null; let d = Infinity;
    const look = (px, pz) => { const q = Math.hypot(px - x, pz - z); if (q < d) { d = q; best = { x: px, z: pz }; } };
    if (lines.has(s.name)) for (const l of lines.get(s.name)) for (let i = 0; i < l.length; i += 2) look(l[i], l[i + 1]); else for (let i = 0; i < s.numbers.length; i += 4) look(s.numbers[i + 2], s.numbers[i + 3]);
    return best;
  };

  /** Best answers first: { label, note, x, z, street (its number in names, or -1), away (metres in a straight line) }. */
  return function search(query, x, z, most = 6) {
    const { all, number, rest } = read(query); if (!all.length || (number !== null && !rest.length && all[0].raw.length > 5)) return [];
    const look = (loose) => {
      const found = []; const add = (points, item) => { const away = Math.hypot(item.x - x, item.z - z); found.push({ ...item, away, points: points - Math.min(away, 6000) / 6000 }); };
      if (rest.length) for (const s of streets) {
        const p = score(rest, s.tokens, loose); if (p < 0) continue;
        const homes = number !== null && s.numbers.length ? doors(s.numbers, number, x, z) : [];
        if (homes.length) for (const at of homes) add(p + (at.exact ? 2 : 0.5 - Math.min(at.miss, 1000) / 1000), { label: `${at.number} ${s.label}`, note: at.exact ? 'Address' : `Closest to ${number}`, x: at.x, z: at.z, street: s.name });
        else add(p + (number === null ? 1 : -1), { label: s.label, note: number === null ? 'Street, nearest point' : 'Street, no numbers known', ...nearestOn(s, x, z), street: s.name });
      }
      const churchList=all.length===1 && /^(church|churches|eglise|eglises)$/.test(all[0].raw);
      for (const s of places) {
        const p = churchList && s.site ? 8 : score(all,s.tokens,loose);
        if (p<0) continue;
        const bonus = churchList && s.site ? 0 : s.site?.model || s.kind==='landmark' ? 1.3 : s.kind==='metro' ? .5 : 0;
        const note = s.site ? 'Church · '+s.site.use : kindOf(s.kind);
        add(p+bonus, { label:s.label,note,x:s.x,z:s.z,street:-1 });
      }
      // A museum inside a church should not outrank its host by default.
      const churchQuery = all.some(w => /^(oratory|oratoire|chapel|chapelle|church|eglise)$/.test(w.raw))
        && !all.some(w => /^(museum|musee)$/.test(w.raw));
      for (const { site, names, note } of sites) {
        let best = -1;
        for (const tokens of names) best = Math.max(best, score(all, tokens, loose));
        if (best >= 0) add(best + (churchQuery ? 0 : 1.3), { id:site.id, label:site.name, note, x:site.x, z:site.z, street:-1 });
      }
      return found;
    };
    let found = look(false); if (!found.length || (number !== null && !found.some((f) => f.note === 'Address'))) found = look(true); // "1455 pel" fits Peel better than a street without that number
    return found.sort((a, b) => b.points - a.points).slice(0, most).map(({ points, ...r }) => r);
  };
}
