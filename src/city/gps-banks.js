// Fold aliases only in bank searches. For example, Royal and Nationale
// on their own are also common in Montréal street and landmark names.
const brands = [
  ['rbc', /\b(?:r b c|rbc|royal bank(?: of canada)?|banque royale(?: du canada)?)\b/],
  ['bmo', /\b(?:b m o|bmo|banque de montreal|bank of montreal)\b/],
  ['td', /\b(?:t d|td(?: canada trust)?|canada trust|toronto dominion)\b/],
  ['cibc', /\b(?:c i b c|cibc|canadian imperial bank of commerce|banque canadienne imperiale de commerce)\b/],
  ['bnc', /\b(?:bnc|nbc|national bank(?: of canada)?|banque nationale(?: du canada)?)\b/],
  ['scotia', /\b(?:(?:banque )?scotia(?:bank)?|bank of nova scotia|banque de nouvelle ecosse)\b/],
  ['laurentian', /\b(?:laurentian bank|banque laurentienne|laurentian|laurentienne)\b/],
  ['uni', /\buni\b/],
  ['bmce', /\bbmce(?: bank)?\b/],
  ['desjardins', /\bdesjardins\b/],
];
export function bankBrand(text) {
  return brands.find(([,pattern])=>pattern.test(text))?.[0];
}

const atm = /\b(?:atms?|gabs?|guichets?(?: automatiques?)?|cash machines?)\b/g;
const caisse = /\b(?:caisses?(?: populaires?)?|credit unions?)\b/g;
const branch = /\b(?:banks?|banques?|branch(?:es)?|succursales?)\b/g;

export function bankIntent(text) {
  if (/^(?:\d|(?:rue|avenue|boulevard|chemin|place|complexe|tour|centre|parc) )/.test(text)
      || / (?:street|road|avenue|boulevard)$/.test(text)) return;
  // Strip the banner first so "Royal Bank" can also find an RBC ATM.
  const [brand,pattern] = brands.find(([,re])=>re.test(text)) || [];
  const rest = brand ? text.replace(new RegExp(pattern,'g'),'') : text;
  const kind = rest.match(atm) ? 'atm' : rest.match(caisse) ? 'caisse' : rest.match(branch) ? 'branches' : '';
  if (!brand && !kind) return;
  const filter = rest.replace(atm,'').replace(caisse,'').replace(branch,'').trim();
  return {source:'bank',brand,kind,filter};
}
