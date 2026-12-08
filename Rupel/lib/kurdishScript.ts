// Kurdish alphabet converter (NOT a translation): Kurmancî Latin (Hawar) <-> Soranî Arabic script.
// It converts letters by rules, so the result is a close approximation: Soranî does not write short vowels, so the
// Arabic -> Latin direction has to guess them. The UI says so. Keep this file free of imports (it is unit-testable).

const LAT_CONS: Record<string, string> = {
  b: 'ب', c: 'ج', 'ç': 'چ', d: 'د', f: 'ف', g: 'گ', h: 'ه', 'ḧ': 'ح', j: 'ژ', k: 'ک', l: 'ل', m: 'م', n: 'ن', p: 'پ',
  q: 'ق', r: 'ر', s: 'س', 'ş': 'ش', t: 'ت', v: 'ڤ', x: 'خ', z: 'ز', w: 'و', y: 'ی',
};
const LAT_VOW = 'aeêiîouû';
const LAT_LETTER = /[A-Za-zÇçÊêÎîŞşÛûḦḧ]+/g;

function latWord(word: string): string {
  const w = word.toLowerCase().normalize('NFC');
  if (w === 'û') return 'و'; // "and"
  const ch = Array.from(w);
  let out = '';
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i];
    const prev = ch[i - 1];
    const next = ch[i + 1];
    if (LAT_VOW.includes(c)) {
      const initial = i === 0;
      const prefix = initial ? 'ئ' : '';
      switch (c) {
        case 'a': out += prefix + 'ا'; break;
        case 'e': out += prefix + 'ە'; break;
        case 'ê': out += prefix + 'ێ'; break;
        case 'î': out += prefix + 'ی'; break;
        case 'o': out += prefix + 'ۆ'; break;
        case 'u': out += prefix + 'و'; break;
        case 'û': out += initial ? 'وو' : 'وو'; break;
        case 'i':
          if (initial) out += 'ئ';
          else if (next === undefined || LAT_VOW.includes(prev || '')) out += 'ی'; // final short i, or after a vowel
          // medial short i between consonants is not written in Soranî
          break;
      }
      continue;
    }
    if (c === 'r' && i === 0) { out += 'ڕ'; continue; }
    if (c === 'l' && next === 'l') { out += 'ڵ'; i++; continue; }
    out += LAT_CONS[c] ?? c;
  }
  return out;
}

export function latinToArabic(text: string): string {
  return String(text || '')
    .split(/(\s+)/)
    .map((tok) => {
      if (!tok || /^\s+$/.test(tok) || /^(https?:|www\.|@|#)/i.test(tok)) return tok;
      return tok
        .replace(LAT_LETTER, (m) => latWord(m))
        .replace(/\?/g, '؟')
        .replace(/,/g, '،');
    })
    .join('');
}

const AR_CONS: Record<string, string> = {
  'ب': 'b', 'پ': 'p', 'ت': 't', 'ج': 'c', 'چ': 'ç', 'ح': 'ḧ', 'خ': 'x', 'د': 'd', 'ر': 'r', 'ڕ': 'r', 'ز': 'z', 'ژ': 'j',
  'س': 's', 'ش': 'ş', 'ع': '', 'غ': 'x', 'ف': 'f', 'ڤ': 'v', 'ق': 'q', 'ک': 'k', 'ك': 'k', 'گ': 'g', 'ل': 'l', 'ڵ': 'l',
  'م': 'm', 'ن': 'n', 'ه': 'h', 'ھ': 'h', 'ة': 'e',
};
const AR_VOWEL: Record<string, string> = { 'ا': 'a', 'ە': 'e', 'ێ': 'ê', 'ۆ': 'o' };
const AR_LETTER = /[ء-يٰ-ۿ]+/g;

type Unit = { s: string; v: boolean };

function arWord(word: string): string {
  const w = word.replace(/[ً-ٰٟ‌‍]/g, '');
  if (w === 'و') return 'û'; // "and"
  const ch = Array.from(w);
  const units: Unit[] = [];
  let hamza = false;
  const isVowelLetter = (c?: string) => !!c && (c in AR_VOWEL || c === 'و' || c === 'ی' || c === 'ي' || c === 'ێ');
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i];
    const prev = ch[i - 1];
    const next = ch[i + 1];
    if (c === 'ئ' || c === 'أ' || c === 'إ' || c === 'آ') {
      if (c === 'آ') units.push({ s: 'a', v: true });
      else hamza = true; // hamza only marks "a vowel starts here"
      continue;
    }
    const last = units[units.length - 1];
    const prevCons = !!last && !last.v;
    const nextVowel = isVowelLetter(next);
    if (c === 'و') {
      if (next === 'و') { units.push({ s: 'û', v: true }); i++; hamza = false; continue; }
      if (!last) units.push(hamza && !nextVowel ? { s: 'u', v: true } : { s: 'w', v: false });
      else if (prevCons && !nextVowel) units.push({ s: 'u', v: true });
      else units.push({ s: 'w', v: false });
      hamza = false;
      continue;
    }
    if (c === 'ی' || c === 'ي') {
      if (!last) units.push(nextVowel && !hamza ? { s: 'y', v: false } : { s: 'î', v: true });
      else if (prevCons && (!nextVowel || next === 'ی' || next === 'ي')) units.push({ s: 'î', v: true });
      else units.push({ s: 'y', v: false });
      hamza = false;
      continue;
    }
    hamza = false;
    if (c in AR_VOWEL) { units.push({ s: AR_VOWEL[c], v: true }); continue; }
    if (c in AR_CONS) { units.push({ s: AR_CONS[c], v: false }); continue; }
    units.push({ s: c, v: true });
  }
  // short "i" is not written: put it back after a word-initial consonant pair, and in words with no vowel at all
  const cons = (u?: Unit) => !!u && !u.v && u.s !== '';
  if (units.length >= 2 && cons(units[0]) && cons(units[1])) {
    units.splice(1, 0, { s: 'i', v: true });
  } else if (!units.some((u) => u.v) && units.length >= 2) {
    units.splice(1, 0, { s: 'i', v: true });
  }
  return units.map((u) => u.s).join('');
}

export function arabicToLatin(text: string): string {
  return String(text || '')
    .split(/(\s+)/)
    .map((tok) => {
      if (!tok || /^\s+$/.test(tok) || /^(https?:|www\.|@|#)/i.test(tok)) return tok;
      return tok
        .replace(AR_LETTER, (m) => arWord(m))
        .replace(/؟/g, '?')
        .replace(/،/g, ',');
    })
    .join('');
}

export function hasArabicScript(text: string): boolean {
  const s = String(text || '');
  const ar = (s.match(/[؀-ۿ]/g) || []).length;
  const lat = (s.match(/[A-Za-z]/g) || []).length;
  return ar > lat;
}

// Flip a text to the other alphabet.
export function convertScript(text: string): string {
  return hasArabicScript(text) ? arabicToLatin(text) : latinToArabic(text);
}
