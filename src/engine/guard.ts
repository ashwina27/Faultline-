/** Assumption Guard: checks your own proposal for promises the client never confirmed. */
import type { Analysis, Item } from './types';
import { extract } from './extract';
import { clip, plain, sentences } from './text';

export type GuardVerdict = 'Supported' | 'Not confirmed' | 'Not requested' | 'Contradicts';
export interface GuardFinding { id: string; promise: string; quote: string; start: number; end: number; verdict: GuardVerdict; why: string; clientQuote: string | null }

const val = (i: Item) => (i.value ? ('id' in i.value ? i.value.id : i.value.type === 'count' ? `${i.value.n}` : `${i.value.days}`) : null);
const STOP = new Set('the a an and or of to in for with we will you your our is are be on by it this that as at from all any can include includes including provide deliver new site website project'.split(' '));
const words = (s: string) => new Set((plain(s).toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((w) => !STOP.has(w)));

export function guard(a: Analysis, proposal: string): GuardFinding[] {
  const out: GuardFinding[] = [];
  const add = (i: Item, verdict: GuardVerdict, why: string, client: string | null) => out.push({ id: `g${out.length}`, promise: i.label, quote: i.evidence.quote, start: i.evidence.start, end: i.evidence.end, verdict, why, clientQuote: client });
  const { items } = extract(proposal, { voice: 'builder', focus: undefined });
  const covered = new Set<string>();
  for (const i of items) {
    covered.add(i.evidence.sentence);
    if (i.kind === 'content' && (i.label.endsWith('source not stated') || items.some((x) => x.kind === 'responsibility' && x.evidence.sentence === i.evidence.sentence))) continue;
    if (i.key === 'design.asset') continue;
    const same = a.items.filter((x) => x.key === i.key);
    const firm = same.filter((x) => x.status === 'Confirmed');
    if (i.kind === 'vague') { add(i, 'Not confirmed', `“${i.evidence.quote}” is a promise nobody can test. Replace it with something measurable.`, same[0]?.evidence.quote ?? null); continue; }
    const flip = same.find((x) => (x.kind === 'feature' || x.kind === 'deliverable') && !!x.excluded !== !!i.excluded);
    if (flip) { add(i, 'Contradicts', flip.excluded ? 'The client ruled this out.' : 'The client asked for this, and the proposal leaves it out.', flip.evidence.quote); continue; }
    if (i.value) {
      const m = firm.find((x) => x.value && val(x) === val(i));
      if (m) { add(i, 'Supported', 'It matches what the client stated.', m.evidence.quote); continue; }
      const d = firm.find((x) => x.value && x.value.type === i.value!.type);
      if (d) { add(i, 'Contradicts', `The client stated something different: ${d.label}.`, d.evidence.quote); continue; }
      add(i, same.length ? 'Not confirmed' : 'Not requested', same.length ? 'The client’s wording on this is still unclear.' : 'The client gave no figure for this.', same[0]?.evidence.quote ?? null); continue;
    }
    if (i.kind === 'responsibility') {
      const over = a.items.filter((x) => x.kind === 'responsibility' && x.covers?.some((c) => i.covers?.includes(c)));
      const agree = over.find((x) => x.status === 'Confirmed' && x.owner === i.owner), against = over.find((x) => x.status === 'Confirmed' && x.owner !== i.owner);
      if (agree) add(i, 'Supported', 'The client named the same side.', agree.evidence.quote);
      else if (against) add(i, 'Contradicts', 'The client named the other side for this.', against.evidence.quote);
      else if (i.covers?.length) add(i, 'Not confirmed', 'The client has not agreed who does this.', over[0]?.evidence.quote ?? null);
      continue;
    }
    if (i.excluded && !same.length) continue; // leaving out something nobody asked for is safe
    if (firm.length) add(i, 'Supported', 'The client confirmed this.', firm[0].evidence.quote);
    else if (same.length) add(i, 'Not confirmed', 'The client mentioned this, but it is still unclear.', same[0].evidence.quote);
    else if (i.kind === 'other') {
      const w = words(i.evidence.quote);
      const best = sentences(a.request).map((s) => { const x = words(s.text); return { s, n: [...w].filter((q) => x.has(q)).length / Math.max(1, w.size) }; }).sort((p, q) => q.n - p.n)[0];
      if (best && best.n >= 0.5) add(i, 'Not confirmed', 'The request has similar wording. Please compare the two.', clip(best.s.text, 140));
      else add(i, 'Not requested', 'Nothing in the request matches this.', null);
    } else add(i, 'Not requested', 'The client never asked for this.', null);
  }
  /* Sentences with a promise that no rule recognised must not pass silently. */
  for (const s of sentences(proposal)) if (!covered.has(s.text) && /\b(?:we|i)(?:'ll| will| can)|\b(?:includes?|guarantee|free|unlimited|bonus|support|training|maintenance|warranty)\b/i.test(plain(s.text)))
    out.push({ id: `g${out.length}`, promise: clip(s.text, 90), quote: s.text, start: s.start, end: s.end, verdict: 'Not requested', why: 'It reads like a promise, and nothing in the request matches it. Please review.', clientQuote: null });
  const rank: GuardVerdict[] = ['Contradicts', 'Not requested', 'Not confirmed', 'Supported'];
  return out.sort((x, y) => rank.indexOf(x.verdict) - rank.indexOf(y.verdict) || x.start - y.start);
}
