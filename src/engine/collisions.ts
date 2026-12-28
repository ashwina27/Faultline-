/** Collision Detector: direct contradictions and softer tensions between requirements. */
import type { Collision, Evidence, Item, VagueHit } from './types';
import { touched } from './risk';

const say = (i: Item) => ({ label: i.label, evidence: i.evidence });
/** The whole sentence as a quote, for points where the short quote alone would read the same on both sides. */
const wide = (i: Item): Evidence => ({ ...i.evidence, quote: i.evidence.sentence.replace(/[.\s]+$/, '') });
const pairOptions = (a: Item, b: Item) => [
  { text: `Go with “${a.evidence.quote}”`, label: a.label, supersedes: [b.id] },
  { text: `Go with “${b.evidence.quote}”`, label: b.label, supersedes: [a.id] },
];

export function detect(items: Item[], vague: VagueHit[]): Collision[] {
  const out: Collision[] = [];
  const contradiction = (id: string, title: string, explanation: string, a: Item, b: Item, topic: string) =>
    out.push({ id, type: 'contradiction', title, explanation, a: say(a), b: say(b), itemIds: [a.id, b.id], category: a.category,
      friendly: `We noticed two notes about ${topic}: “${a.evidence.quote}” and “${b.evidence.quote}”. Which one should we follow?`,
      formal: `The request contains two statements about ${topic}: “${a.evidence.quote}” and “${b.evidence.quote}”. Please confirm which applies.`,
      options: pairOptions(a, b) });

  /* Same thing asked for and ruled out. */
  for (const a of items) if (!a.excluded && (a.kind === 'feature' || a.kind === 'deliverable')) {
    const b = items.find((x) => x.key === a.key && x.excluded);
    if (b) out.push({ id: `polarity:${a.key}`, type: 'contradiction', title: `${a.label} is both requested and ruled out`, explanation: 'One sentence asks for this and another excludes it.', a: { label: a.label, evidence: wide(a) }, b: { label: b.label, evidence: wide(b) }, itemIds: [a.id, b.id], category: a.category,
      friendly: `You wrote “${wide(a).quote}” and also “${wide(b).quote}”. Should we include this: ${a.label.toLowerCase()}?`,
      formal: `The request states “${wide(a).quote}” and “${wide(b).quote}”. Please confirm whether this is in scope: ${a.label.toLowerCase()}.`,
      options: [{ text: 'Yes, include it', label: a.label, supersedes: [b.id] }, { text: 'No, leave it out', label: b.label, supersedes: [a.id] }] });
  }
  const noPay = items.find((i) => i.key === 'feature:online-payment' && i.excluded);
  const needsPay = items.find((i) => ['feature:cart', 'deliverable:online-store'].includes(i.key) && !i.excluded);
  if (noPay && needsPay && !items.some((i) => i.key === 'feature:online-payment' && !i.excluded))
    out.push({ id: 'pair:store-no-payment', type: 'tension', title: 'A store or checkout without online payment', explanation: 'Checkout usually includes payment, but payment is ruled out. Both can be true if customers pay in person.', a: say(needsPay), b: say(noPay), itemIds: [needsPay.id, noPay.id], category: 'Functionality',
      friendly: 'You would like customers to buy online but without online payment. How should they pay?', formal: 'The request includes online purchasing and excludes online payment. Please confirm how customers will pay.',
      options: [{ text: 'They pay in person or on delivery', label: 'Customers pay in person or on delivery' }, { text: 'Online payment is needed after all', label: 'Online payment', supersedes: [noPay.id] }] });

  /* Two values for one decision. */
  const values: [string, string, string][] = [['timeline.deadline', 'Two different deadlines', 'the deadline'], ['budget.amount', 'Two different budgets', 'the budget'], ['scope.size', 'Two different sizes', 'the size of the project']];
  for (const [key, title, topic] of values) {
    const all = items.filter((i) => i.key === key && i.value);
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[0], all[i]];
      const va = a.value!, vb = b.value!;
      if (va.type !== vb.type) continue;
      const id = (x: Item) => { const v = x.value!; return v.type === 'duration' ? `${v.days}` : v.type === 'count' ? `${v.n}` : v.id; };
      if (va.type === 'count' && vb.type === 'count' && va.unit !== vb.unit && ![va.unit, vb.unit].includes('item')) continue;
      if (id(a) !== id(b)) contradiction(`value:${key}:${i}`, title, 'The request gives two values and does not say which one applies.', a, b, topic);
    }
  }
  /* Two owners for one job. */
  for (const cover of ['text', 'images', 'hosting']) {
    const own = items.filter((i) => i.kind === 'responsibility' && i.covers?.includes(cover) && i.status === 'Confirmed');
    const a = own.find((i) => i.owner === 'Client'), b = own.find((i) => i.owner === 'Builder');
    if (a && b && !out.some((c) => c.itemIds.includes(a.id) && c.itemIds.includes(b.id))) contradiction(`owner:${cover}`, `Both sides are named for ${cover}`, `One sentence gives ${cover} to the client and another gives it to the builder.`, a, b, `who handles ${cover}`);
  }

  /* Tensions: both can be true, but they pull against each other. */
  const asks = touched(items);
  const size = items.find((i) => i.key === 'scope.size' && i.value?.type === 'count' && /page|screen|section|item/.test(i.value.unit));
  const n = size?.value?.type === 'count' ? size.value.n : 0;
  const big = asks.length >= 6 || n >= 10;
  const bigItem = n >= 10 ? size! : items.filter((i) => i.kind === 'feature' && !i.excluded)[0];
  const bigLabel = n >= 10 ? size!.label : `${asks.length} requested items`;
  const late = items.find((i) => i.key === 'timeline.deadline' && i.value?.type === 'duration' && i.value.days <= 14);
  const hurry = vague.find((h) => h.term === 'quickly' && !h.clarifiedBy);
  const hurryItem = items.find((i) => i.key === 'timeline.deadline' && i.kind === 'vague' && hurry && i.evidence.start === hurry.start);
  const soon = late ?? hurryItem;
  const tension = (id: string, title: string, explanation: string, a: { label: string; evidence: Evidence }, b: { label: string; evidence: Evidence }, ids: string[], category: Collision['category'], friendly: string, formal: string, options: Collision['options']) =>
    out.push({ id, type: 'tension', title, explanation, a, b, itemIds: ids, category, friendly, formal, options });
  const listLater = { text: 'Launch with the essentials first, and we will tell you which', label: 'First release covers essentials only, list to follow', status: 'Unclear' as const };
  if (soon && big && bigItem) tension('tension:time-scope', 'Short time, large scope', 'The request is large and the time is short. Both may still be possible.', say(soon), { label: bigLabel, evidence: bigItem.evidence }, [soon.id, bigItem.id], 'Timeline',
    `There is quite a lot here (${bigLabel}) for the time you mentioned (“${soon.evidence.quote}”). If it does not all fit, which matters more?`, `The scope (${bigLabel}) may not fit the stated time (“${soon.evidence.quote}”). Please confirm which takes priority.`,
    [{ text: 'The date matters most', label: 'The date takes priority over the full scope' }, { text: 'The full list matters most, the date can move', label: 'The full scope takes priority and the date can move' }, listLater]);
  const cheap = items.find((i) => i.key === 'budget.amount' && i.kind === 'vague');
  if (cheap && big && bigItem) tension('tension:budget-scope', 'Low budget, large scope', 'The request is large and the budget is described as low.', say(cheap), { label: bigLabel, evidence: bigItem.evidence }, [cheap.id, bigItem.id], 'Budget',
    `You asked for ${bigLabel} and also “${cheap.evidence.quote}”. What should come first if the budget does not cover everything?`, `The scope (${bigLabel}) may exceed the stated budget (“${cheap.evidence.quote}”). Please confirm the priority.`,
    [{ text: 'The budget is the limit', label: 'The budget takes priority over the full scope' }, { text: 'The full list is needed', label: 'The full scope takes priority over the budget' }, listLater]);
  const plainWord = items.find((i) => i.key === 'design.direction' && i.kind === 'vague' && /simple|basic|minimal|clean|straightforward|nothing fancy/i.test(i.evidence.quote));
  const anim = items.find((i) => i.key === 'design.animation' && !i.excluded);
  const features = items.filter((i) => i.kind === 'feature' && !i.excluded);
  if (plainWord && anim) tension('tension:simple-animation', 'A simple look with animation', 'Simple and animated can work together, but people usually mean one or the other.', say(plainWord), say(anim), [plainWord.id, anim.id], 'Design',
    `You mentioned “${plainWord.evidence.quote}” and also “${anim.evidence.quote}”. Which should lead?`, `The request describes the design as “${plainWord.evidence.quote}” and also asks for “${anim.evidence.quote}”. Please confirm the priority.`,
    [{ text: 'Keep it calm, with small touches of motion', label: 'Calm design with small touches of motion' }, { text: 'Motion should stand out', label: 'Motion is a main part of the design' }]);
  else if (plainWord && features.length >= 5) tension('tension:simple-features', 'A simple project with many features', `The request says “${plainWord.evidence.quote}” and names ${features.length} features.`, say(plainWord), { label: `${features.length} features`, evidence: features[features.length - 1].evidence }, [plainWord.id, features[features.length - 1].id], 'Design',
    `You mentioned “${plainWord.evidence.quote}”, and the list has ${features.length} features. Do you mean a simple look, or fewer features?`, `The request states “${plainWord.evidence.quote}” and lists ${features.length} features. Please confirm whether this describes the look or the scope.`,
    [{ text: 'A simple look, with all the features', label: 'Simple refers to the look; all listed features stay' }, listLater]);
  return out;
}
