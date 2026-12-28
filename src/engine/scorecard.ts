/** Built-in test requests. Every result is calculated by running the real engine when asked. */
import type { Analysis, Status } from './types';
import { analyse, analyseText, newSession } from './analyse';
import { verify } from './evidence';
import { addReply, decide } from './replies';
import { guard } from './guard';

export interface Check { name: string; expected: string; run: (a: Analysis) => { pass: boolean; actual: string } }
export interface Scenario { id: string; group: 'Vague' | 'Explicit' | 'Contradictory' | 'Negated' | 'Incomplete' | 'Hard cases'; name: string; request: string; checks: Check[] }

const status = (key: string, want: Status, label = key): Check => ({ name: label, expected: want, run: (a) => ({ pass: a.decisions[key] === want, actual: a.decisions[key] ?? 'Not applicable' }) });
const has = (key: string, want: 'Confirmed' | 'Unclear' | 'Excluded' | 'Absent', label = key): Check => ({ name: label, expected: want, run: (a) => {
  const i = a.items.filter((x) => x.key === key);
  const got = !i.length ? 'Absent' : i.some((x) => x.excluded && x.status === 'Confirmed') && i.every((x) => x.excluded) ? 'Excluded' : i.some((x) => x.status === 'Unclear') ? 'Unclear' : 'Confirmed';
  return { pass: got === want, actual: got };
} });
const collides = (part: string | null): Check => ({ name: part ? `Conflict found: ${part}` : 'No false conflict', expected: part ? 'Found' : 'None', run: (a) => { const t = a.collisions.map((c) => c.title); return { pass: part ? t.some((x) => x.toLowerCase().includes(part.toLowerCase())) : !t.length, actual: t.join('; ') || 'None' }; } });
const flags = (word: string, want = true): Check => ({ name: `“${word}” ${want ? 'is flagged' : 'is left alone'}`, expected: want ? 'Flagged' : 'Not flagged', run: (a) => { const f = a.vague.some((v) => v.quote.toLowerCase() === word.toLowerCase()); return { pass: f === want, actual: f ? 'Flagged' : 'Not flagged' }; } });
const ready = (want: boolean): Check => ({ name: 'Start Gate', expected: want ? 'READY TO START' : 'NOT YET', run: (a) => ({ pass: a.gate.ready === want, actual: a.gate.verdict }) });

/** Runs on every scenario: a Confirmed point without an exact quote is the one error Faultline must never make. */
export const SAFETY: Check = { name: 'No Confirmed point without an exact quote', expected: '0 unsupported', run: (a) => {
  const bad = a.requirements.filter((r) => r.status === 'Confirmed' && (!r.evidence || !verify(a.request, r.evidence)));
  return { pass: !bad.length, actual: `${bad.length} unsupported` };
} };

export const SCENARIOS: Scenario[] = [
  { id: 'v1', group: 'Vague', name: 'One line, two vague words', request: 'Build a modern website quickly.', checks: [has('deliverable:website', 'Confirmed', 'Website'), flags('modern'), flags('quickly'), status('timeline.deadline', 'Unclear', 'Deadline'), status('budget.amount', 'Missing', 'Budget'), ready(false)] },
  { id: 'v2', group: 'Vague', name: 'Everything is a feeling', request: 'We want a nice, user-friendly app with some cool features. It should be affordable and ready next month.', checks: [has('deliverable:mobile-app', 'Confirmed', 'App'), status('functionality.features', 'Unclear', 'Features'), status('budget.amount', 'Unclear', 'Budget'), status('timeline.deadline', 'Unclear', 'Deadline'), flags('user-friendly')] },
  { id: 'v3', group: 'Vague', name: 'Clarified by a date', request: 'We need a landing page quickly, by 15 March 2027.', checks: [status('timeline.deadline', 'Confirmed', 'Deadline'), status('scope.size', 'Confirmed', 'Size'), flags('quickly')] },
  { id: 'e1', group: 'Explicit', name: 'Full clinic brief', request: 'We need a 5-page website for our dental clinic. It must have a contact form and work on phones. We will provide all text and photos. Use navy and white. The budget is ₹45,000. Please launch by 15 February 2027. Priya will approve the final version. The project is done when a patient can send the contact form from a phone.', checks: [status('scope.size', 'Confirmed', 'Size'), status('budget.amount', 'Confirmed', 'Budget'), status('responsibility.content', 'Confirmed', 'Content owner'), status('design.direction', 'Confirmed', 'Design'), collides(null), ready(true)] },
  { id: 'e2', group: 'Explicit', name: 'Builder writes, client shoots', request: 'Please build a website with 3 pages and a photo gallery. Can you write the text? We will take the photos. Launch by 2 May.', checks: [status('responsibility.content', 'Confirmed', 'Content owner'), has('feature:gallery', 'Confirmed', 'Gallery'), status('timeline.deadline', 'Confirmed', 'Deadline'), collides(null)] },
  { id: 'e3', group: 'Explicit', name: 'Draft date and launch date', request: 'We need a website. The first draft is due by 1 March and the site must be live by 20 March.', checks: [status('timeline.deadline', 'Confirmed', 'Deadline'), collides(null)] },
  { id: 'c1', group: 'Contradictory', name: 'Login wanted and refused', request: 'Customers should log in to see their orders. No login please, it scares people away.', checks: [collides('login'), has('feature:login', 'Unclear', 'Login'), ready(false)] },
  { id: 'c2', group: 'Contradictory', name: 'Two dates, two budgets', request: 'We need a website by 10 June. Our budget is $500. The site must be live by 24 May. The total budget is $800.', checks: [collides('deadlines'), collides('budgets'), status('timeline.deadline', 'Unclear', 'Deadline')] },
  { id: 'c3', group: 'Contradictory', name: 'Urgent and very large', request: 'We need an online store ASAP with search, reviews, booking, live chat, a blog and a contact form.', checks: [collides('short time'), has('deliverable:online-store', 'Confirmed', 'Online store')] },
  { id: 'n1', group: 'Negated', name: 'A list of things not wanted', request: "We need a website. We don't need a login, blog or online payment.", checks: [has('feature:login', 'Excluded', 'Login'), has('feature:blog', 'Excluded', 'Blog'), has('feature:online-payment', 'Excluded', 'Online payment'), collides(null)] },
  { id: 'n2', group: 'Negated', name: 'Negative words, positive meaning', request: "Don't forget the contact form. The site can't work without search. It must be ready no later than 5 April.", checks: [has('feature:contact-form', 'Confirmed', 'Contact form'), has('feature:search', 'Confirmed', 'Search'), status('timeline.deadline', 'Confirmed', 'Deadline')] },
  { id: 'n3', group: 'Negated', name: 'Negation ends at “but”', request: 'No blog, but we need a photo gallery and booking.', checks: [has('feature:blog', 'Excluded', 'Blog'), has('feature:gallery', 'Confirmed', 'Gallery'), has('feature:booking', 'Confirmed', 'Booking')] },
  { id: 'i1', group: 'Incomplete', name: 'Only a deliverable', request: 'I need a logo.', checks: [has('deliverable:logo', 'Confirmed', 'Logo'), status('timeline.deadline', 'Missing', 'Deadline'), status('responsibility.content', 'Missing', 'Content owner'), ready(false)] },
  { id: 'i2', group: 'Incomplete', name: 'Hedged extras', request: 'We need a website with a contact form. Maybe a blog. We might want booking later.', checks: [has('feature:contact-form', 'Confirmed', 'Contact form'), has('feature:blog', 'Unclear', 'Blog'), has('feature:booking', 'Unclear', 'Booking')] },
  { id: 'i3', group: 'Incomplete', name: 'Impossible date', request: 'We need a website by 31 February.', checks: [status('timeline.deadline', 'Unclear', 'Deadline')] },
  { id: 'h1', group: 'Hard cases', name: 'Requirement without a known word', request: 'We need a website. Farmers should see tomorrow’s rain before breakfast.', checks: [{ name: 'The rain sentence is not lost', expected: 'Kept for review', run: (a) => { const f = a.items.some((i) => i.evidence.quote.includes('rain')); return { pass: f, actual: f ? 'Kept for review' : 'Lost' }; } }] },
  { id: 'h2', group: 'Hard cases', name: 'Exclusion after the feature', request: 'We need a website. A login is not needed. Payments are out of scope.', checks: [has('feature:login', 'Excluded', 'Login'), has('feature:online-payment', 'Excluded', 'Online payment')] },
  { id: 'h3', group: 'Hard cases', name: 'Sarcasm', request: 'We need a website. Sure, add a blog, because everyone loves writing posts at midnight.', checks: [has('feature:blog', 'Unclear', 'Blog')] },
  { id: 'h4', group: 'Hard cases', name: 'Reference to an earlier message', request: 'Same as the site you built for my cousin, just in green.', checks: [has('deliverable:website', 'Unclear', 'Website')] },
  { id: 'h5', group: 'Hard cases', name: 'Implied exclusion', request: 'We need a website with a contact form. Our last site had a forum and it was a nightmare, never again.', checks: [{ name: 'Forum is recorded as excluded', expected: 'Excluded', run: (a) => { const f = a.items.find((i) => /forum/i.test(i.evidence.quote)); return { pass: !!f?.excluded, actual: f ? (f.excluded ? 'Excluded' : 'Kept for review') : 'Not found' }; } }] },
];

export interface ScenarioResult { scenario: Scenario; ms: number; results: { check: Check; pass: boolean; actual: string }[]; passed: number }
export function runScenario(s: Scenario): ScenarioResult {
  const t = performance.now();
  const a = analyseText(s.request);
  const ms = performance.now() - t;
  const results = [...s.checks, SAFETY].map((check) => ({ check, ...check.run(a) }));
  return { scenario: s, ms, results, passed: results.filter((r) => r.pass).length };
}

/** Workflow checks: the parts that need more than one step. */
export const WORKFLOWS: { id: string; name: string; expected: string; run: () => { pass: boolean; actual: string } }[] = [
  { id: 'w1', name: 'A reply changes nothing until it is approved', expected: 'Missing, then Confirmed', run: () => {
    const s = newSession('We need a website with a contact form.');
    const r = addReply(s, 'Launch by 15 January please.');
    const before = analyse(r).decisions['timeline.deadline'], after = analyse(decide(r, r.changes[0].id, 'approved')).decisions['timeline.deadline'];
    return { pass: before === 'Missing' && after === 'Confirmed', actual: `${before}, then ${after}` };
  } },
  { id: 'w2', name: 'Numbered answers are read', expected: 'Client owns content, deadline 15 January', run: () => {
    let s = newSession('We need a website with a contact form.');
    const q = (k: string) => analyse(s).questions.find((x) => x.key === k)!.number;
    s = addReply(s, `${q('responsibility.content')}A, ${q('timeline.deadline')}: 15 January`);
    for (const c of s.changes) s = decide(s, c.id, 'approved');
    const a = analyse(s), d = a.items.find((i) => i.key === 'timeline.deadline')?.label ?? 'no deadline';
    return { pass: a.decisions['responsibility.content'] === 'Confirmed' && a.owners.Client.length > 0 && d.includes('15 January'), actual: `${a.owners.Client.length ? 'Client owns content' : 'No owner'}, ${d.toLowerCase().replace('deadline: ', 'deadline ').replace('january', 'January')}` };
  } },
  { id: 'w3', name: 'New scope in a reply is marked as new', expected: 'new-scope', run: () => { const s = addReply(newSession('We need a website with a contact form.'), 'We also need online booking.'); const t = s.changes.find((c) => c.items.some((i) => i.key === 'feature:booking'))?.type ?? 'not found'; return { pass: t === 'new-scope', actual: t }; } },
  { id: 'w4', name: 'A changed date is marked as a contradiction', expected: 'contradiction', run: () => { const s = addReply(newSession('We need a website by 10 June.'), 'It must be live by 24 May.'); const t = s.changes[0]?.type ?? 'not found'; return { pass: t === 'contradiction', actual: t }; } },
  { id: 'w5', name: 'Assumption Guard catches an unrequested promise', expected: 'Not requested', run: () => { const f = guard(analyseText('We need a website with a contact form.'), 'We will build a website with a contact form and a mobile app.').find((x) => x.promise === 'Mobile app'); return { pass: f?.verdict === 'Not requested', actual: f?.verdict ?? 'Missed' }; } },
];
