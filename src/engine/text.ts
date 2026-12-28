/** Text helpers. Everything works on offsets into the original string so quotes stay exact. */
export interface Span { start: number; end: number; text: string }
export interface Sentence extends Span { bullet: boolean }

/** Same-length normalisation for matching: curly quotes and odd spaces become plain ones. */
export function plain(s: string): string {
  return s.replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u00A0\u2007\u202F\t]/g, ' ').replace(/[\u2013\u2014]/g, '-');
}

const ABBR = /(?:\b(?:e\.g|i\.e|etc|rs|mr|mrs|ms|dr|approx|vs|no|st|inc|ltd|a\.m|p\.m|min|max)|\b[a-z])$/i;

export function sentences(source: string): Sentence[] {
  const s = plain(source);
  const out: Sentence[] = [];
  const push = (from: number, to: number) => {
    let a = from, b = to;
    while (a < b && /\s/.test(s[a])) a++;
    while (b > a && /\s/.test(s[b - 1])) b--;
    const m = /^(?:[-*•◦▪·]+|\(?\d{1,2}[.)])\s+/.exec(s.slice(a, b));
    if (m) a += m[0].length;
    if (b > a && /[\p{L}\p{N}]/u.test(s.slice(a, b))) out.push({ start: a, end: b, text: source.slice(a, b), bullet: !!m });
  };
  let from = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\n' || c === '\r') { push(from, i); from = i + 1; continue; }
    if ((c === '.' || c === '!' || c === '?') && (i + 1 >= s.length || /[\s"')\]]/.test(s[i + 1]))) {
      if (c === '.') {
        const before = s.slice(Math.max(from, i - 8), i);
        if (ABBR.test(before) && /^\s+[a-z\d]/.test(s.slice(i + 1, i + 4))) continue;
        if (/^\s*\(?\d{1,2}$/.test(s.slice(from, i))) continue; // "1." list marker
      }
      let j = i + 1;
      while (j < s.length && /[.!?"')\]]/.test(s[j])) j++;
      push(from, j); from = j; i = j - 1;
    }
  }
  push(from, s.length);
  return out;
}

const SUBJ = "(?:i|we|you|they|it|he|she|there|please|our|my|the|customers|users|someone)(?:'\\w+)?\\s+(?:\\w+\\s+){0,2}?(?:will|'ll|need|want|should|must|can|could|have|has|would|is|are|provide|send|write|like|don't|do)\\b";
const SPLIT = new RegExp(
  [
    ';\\s*',
    ',?\\s+(?:but|however|although|though|whereas|while)\\s+',
    `,?\\s+(?:and|so|then|because|since)\\s+(?=${SUBJ})`,
    `,\\s+(?=${SUBJ})`,
    ",?\\s+and\\s+(?=(?:no|not|without|maybe|perhaps|possibly|don't|also|it's)\\b)",
    ',\\s+(?=(?:no|not|without|maybe|perhaps|possibly|just|only|ideally|also|instead|with|including|and maybe|or maybe)\\b)',
    ',?\\s+(?:just|only)\\s+(?=an?\\b)',
    '\\s+-\\s+',
  ].join('|'), 'gi');

/** Clauses set how far a negation, a hedge or an owner reaches. */
export function clauses(sentence: Span): Span[] {
  const s = plain(sentence.text);
  const out: Span[] = [];
  let from = 0;
  const push = (a: number, b: number) => {
    if (s.slice(a, b).trim()) out.push({ start: sentence.start + a, end: sentence.start + b, text: sentence.text.slice(a, b) });
  };
  for (const m of s.matchAll(SPLIT)) {
    if (m.index === 0) continue;
    push(from, m.index);
    from = m.index + m[0].length;
  }
  push(from, s.length);
  return out;
}

export const WORD_NUM: Record<string, number> = {
  a: 1, an: 1, one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, fifty: 50,
};
export const NUM = '(?:\\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty)';
export const toNum = (s: string) => WORD_NUM[s.toLowerCase()] ?? Number(s.replace(/,/g, ''));

export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const tidy = (s: string) => s.replace(/\s+/g, ' ').trim().replace(/^[,;:\-\s]+|[,;:.\s]+$/g, '');
export const clip = (s: string, n = 110) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
