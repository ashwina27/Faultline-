/** Question generator: one question for each open decision, ordered by risk, with stable numbers. */
import type { Collision, Item, Question, Status, VagueHit } from './types';
import { findDecision } from './catalog';
import { WEIGHTS } from './readiness';
import { inputsFor, score, touched } from './risk';

const letters = 'ABCDEFG';
export const withLetters = (o: Omit<Question['options'][number], 'letter'>[]) => o.map((x, i) => ({ ...x, letter: letters[i] }));

export function buildQuestions(items: Item[], decisions: Record<string, Status>, collisions: Collision[], vague: VagueHit[], numbering: Record<string, number>): Question[] {
  const touches = touched(items);
  const out: (Omit<Question, 'number'> & { rank: number })[] = [];

  for (const c of collisions) {
    const risk = score(true, { blocks: c.type === 'contradiction', cost: true, cross: true }, touches);
    out.push({ key: `collision:${c.id}`, collisionId: c.id, friendly: c.friendly, formal: c.formal, why: c.type === 'contradiction' ? 'Two statements disagree, so any choice would be a guess.' : 'Two wishes pull against each other, and the client should set the priority.', options: withLetters(c.options), risk, category: c.category, rank: risk.points + 0.5 });
  }
  const clash = new Set(collisions.filter((c) => c.type === 'contradiction').flatMap((c) => items.filter((i) => c.itemIds.includes(i.id)).map((i) => i.key)));

  for (const [key, status] of Object.entries(decisions)) {
    if (status === 'Confirmed' || clash.has(key)) continue;
    const d = findDecision(key)!;
    const quotes = [...new Set(items.filter((i) => i.key === key && i.status === 'Unclear').map((i) => i.evidence.quote))].slice(0, 3);
    const named = quotes.map((q) => `“${q}”`).join(' and ');
    const words = vague.filter((h) => h.key === key && !h.clarifiedBy);
    const risk = score(true, d, touches);
    const options = words.length && key === 'design.direction'
      ? [{ text: words[0].readings[0], label: words[0].readings[0] }, { text: words[0].readings[1], label: words[0].readings[1] }, d.options[0]] : d.options;
    out.push({
      key, category: d.category, risk, why: d.why, options: withLetters(options), rank: risk.points + WEIGHTS[d.category] / 100 + (d.core ? 0.3 : 0),
      friendly: quotes.length ? `You wrote ${named}. ${d.friendly}` : d.friendly,
      formal: quotes.length ? `The request states ${named}. ${d.formal}` : d.formal,
    });
  }

  const loose = new Map<string, Item[]>();
  for (const i of items) if (i.status === 'Unclear' && !findDecision(i.key) && !clash.has(i.key)) loose.set(i.key, [...(loose.get(i.key) ?? []), i]);
  for (const [key, list] of loose) {
    const i = list[0], q = i.evidence.quote;
    const risk = score(true, inputsFor(key), touches);
    const hit = vague.find((h) => h.key === key);
    const yesNo = [{ text: 'Yes, include it', label: i.label }, { text: 'No, leave it out', label: `Not included: ${i.label.toLowerCase()}`, excluded: true }, { text: 'Later, not in the first version', label: `Not in the first version: ${i.label.toLowerCase()}`, excluded: true }];
    const base = { key, category: i.category, risk, rank: risk.points };
    if (hit) out.push({ ...base, why: 'This wording can be read in two ways.', friendly: `What does “${q}” mean for you here?`, formal: `Please define “${q}” for this project.`, options: withLetters(hit.readings.map((r) => ({ text: r, label: r }))) });
    else if (i.kind === 'feature' || i.kind === 'deliverable' || i.kind === 'constraint') out.push({ ...base, why: 'It was mentioned without a firm yes or no.', friendly: `You mentioned “${q}”. Should we include it?`, formal: `Please confirm whether “${q}” is in scope.`, options: withLetters(yesNo) });
    else if (i.kind === 'date') out.push({ ...base, why: 'A date without a clear purpose can be planned wrongly.', friendly: `What should be ready by “${q}”?`, formal: `Please confirm what “${q}” refers to.`, options: withLetters([{ text: 'The finished project', label: `Finished project due: ${q}` }, { text: 'A first version', label: `First version due: ${q}` }]) });
    else if (i.kind === 'other') out.push({ ...base, why: 'No rule could sort this sentence, so a person should decide.', friendly: `You wrote “${q}”. Is this needed in the first version?`, formal: `Please confirm whether “${q}” is required.`, options: withLetters([{ text: 'Yes, it is required', label: `Required: ${i.label}` }, { text: 'No, leave it out', label: `Not included: ${i.label}`, excluded: true }]) });
    else out.push({ ...base, why: 'The request leaves this open.', friendly: `Could you tell us more about “${q}”?`, formal: `Please clarify “${q}”.`, options: withLetters([{ text: 'Yes, as written', label: i.label }, { text: 'It no longer applies', label: `No longer applies: ${i.label.toLowerCase()}`, excluded: true }]) });
  }

  out.sort((a, b) => b.rank - a.rank);
  /* Numbers already sent to a client never change. New questions take the next free number. */
  let next = Math.max(0, ...Object.values(numbering)) + 1;
  return out.map(({ rank: _, ...q }) => ({ ...q, number: numbering[q.key] ?? next++ }));
}

export function messageText(questions: Question[], tone: 'friendly' | 'formal', tr: (s: string) => string = (s) => s): string {
  const open = tone === 'friendly' ? 'Hi! Before we start, a few quick questions so we build the right thing:' : 'Hello. Please confirm the following points before work begins:';
  const close = tone === 'friendly'
    ? 'You can reply with the number and letter, like “1B, 2: 15 January”. For anything else, write the number and your own answer. Thank you!'
    : 'Please reply with the number and letter, for example “1B, 2: 15 January”. For any other answer, write the number followed by your text. Thank you.';
  return [tr(open), '', ...questions.flatMap((q) => [`${q.number}. ${tr(q[tone])}`, ...q.options.map((o) => `   ${o.letter}) ${tr(o.text)}`), `   ${tr('Other: write your own answer')}`, '']), tr(close)].join('\n');
}
