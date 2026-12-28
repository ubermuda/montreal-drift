// Our own chunky pixel letters, drawn from code: capitals, digits and French accents. Each letter is 5 x 7
// dots, one row per character of its string (base 32), with room above for accents and below for the cedilla.
export const GLYPHS = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf', H: 'hhhvhhh', I: 'e44444e', J: '72222ic', K: 'hikokih',
  L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla',
  X: 'hha4ahh', Y: 'hha4444', Z: 'v1248gv', 0: 'ehhhhhe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  '-': '000e000', '+': '044v440', '%': 'op248j3', '.': '00000cc', '/': '1124888', "'": '4480000', '’': '4480000', '&': 'cik8lid', ',': '0000cc8',
};
const MARKS = { '\u0300': ['8', '4'], '\u0301': ['2', '4'], '\u0302': ['4', 'a'], '\u0308': ['0', 'a'] }; const CEDILLA = '\u0327';
const TOP = 3; const ROWS = 11;

/** Draws text into el at `dot` CSS pixels per dot. Returns set(text), which only redraws when the text changes. */
export function pixelText(el, dot = 2, color = '#ffeccb') {
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); el.replaceChildren(canvas); el.setAttribute('role', 'img');
  const g = canvas.getContext('2d'); let shown = null;
  return (text) => {
    if (text === shown) return; shown = text; el.setAttribute('aria-label', text);
    const letters = []; for (const ch of text.toUpperCase().normalize('NFD')) { if (/[\u0300-\u036f]/.test(ch) && letters.length) letters.at(-1).marks.push(ch); else letters.push({ ch, marks: [] }); }
    const wide = ({ ch }) => (ch === ' ' ? 3 : 6); const width = Math.max(1, letters.reduce((n, l) => n + wide(l), 0));
    canvas.width = width; canvas.height = ROWS; canvas.style.width = `${width * dot}px`; canvas.style.height = `${ROWS * dot}px`;
    let x = 0; const row = (bits, y) => { for (let k = 0; k < 5; k++) if ((parseInt(bits, 32) >> (4 - k)) & 1) g.fillRect(x + k, y, 1, 1); };
    g.fillStyle = color;
    for (const l of letters) {
      [...(GLYPHS[l.ch] ?? '0000000')].forEach((bits, y) => row(bits, y + TOP));
      for (const m of l.marks) { if (m === CEDILLA) row('4', TOP + 7); else MARKS[m]?.forEach((bits, y) => row(bits, y)); }
      x += wide(l);
    }
  };
}
