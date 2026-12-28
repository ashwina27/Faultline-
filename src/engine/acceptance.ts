/** Acceptance criteria. Written only for Confirmed items; anything the client has not said stays "To be confirmed". */
import type { Item, Requirement, Session } from './types';

export const TBC = 'To be confirmed';
type Ctx = { get: (key: string) => string | null };
const T: Record<string, (c: Ctx) => string[]> = {
  'deliverable:website': (c) => ['The site opens at its public web address', `Page count matches: ${c.get('scope.size') ?? TBC}`, 'Every link leads to a working page'],
  'deliverable:landing-page': () => ['The page opens at its public web address', 'All of its content sits on one page', 'Every link and button does something'],
  'deliverable:online-store': (c) => ['A visitor can open a product and see its price', `Order handling matches: ${c.get('detail:ordering') ?? TBC}`, 'The shop owner can see each new order'],
  'deliverable:mobile-app': () => [`The app installs on: ${TBC} (phone types and versions)`, 'It opens to the first screen without an error'],
  'deliverable:web-app': () => ['A user can open the app in a browser', `Supported browsers: ${TBC}`],
  'deliverable:logo': (c) => [`Files are delivered in: ${c.get('feature:formats') ?? TBC}`, 'The logo is readable at small and large sizes', `Number of concepts: ${c.get('scope.size') ?? TBC}`],
  'feature:contact-form': (c) => ['A valid message shows a confirmation on screen', `The message arrives at: ${c.get('detail:contact-form') ?? TBC}`, 'An empty or invalid form shows what to fix'],
  'feature:ordering': (c) => ['A customer can place an order from start to finish', `Pickup or delivery: ${c.get('detail:ordering') ?? TBC}`, 'The business receives the order details'],
  'feature:online-payment': (c) => ['A test payment succeeds and shows a receipt', 'A declined payment shows a clear message', `Payment methods: ${c.get('detail:payment') ?? TBC}`],
  'feature:cart': () => ['Items can be added, changed and removed', 'The total updates each time'],
  'feature:booking': (c) => ['A visitor can choose a free time and book it', `Confirmation works as agreed: ${c.get('detail:booking') ?? TBC}`, 'A taken slot cannot be booked twice'],
  'feature:login': (c) => ['A user can sign in and sign out', 'A wrong password shows a clear message', `Accounts are for: ${c.get('detail:login') ?? TBC}`],
  'feature:gallery': () => ['Photos open at a larger size', `Number of photos: ${TBC}`],
  'feature:search': () => ['Searching for a known item finds it', 'A search with no match says so'],
  'feature:blog': () => ['A new post can be published and appears in the list', `Who writes the posts: ${TBC}`],
  'feature:responsive': () => ['Every page can be used on a phone without sideways scrolling', `Phones to test on: ${TBC}`],
  'feature:admin': () => ['A chosen person can change content without a developer', `What they can change: ${TBC}`],
  'feature:map': () => ['The map shows the right address', `Address: ${TBC}`],
  'feature:languages': (c) => ['A visitor can switch language on every page', `Translations: ${c.get('detail:languages') ?? TBC}`],
  'feature:formats': () => ['Every named file format is delivered and opens'],
  'constraint:speed': () => ['The stated loading time is met on the main page', `Connection used for the test: ${TBC}`],
};

export function criteriaFor(item: Item, items: Item[]): string[] {
  if (item.status !== 'Confirmed' || item.excluded) return [];
  const get = (key: string) => items.find((i) => i.key === key && i.status === 'Confirmed' && !i.excluded)?.label ?? null;
  if (T[item.key]) return T[item.key]({ get });
  if (item.kind === 'deliverable' || item.kind === 'feature') return [`${item.label} is delivered and works as the request describes`, `How it will be tested: ${TBC}`];
  if (item.kind === 'constraint') return [`${item.label} is met`, `How it will be checked: ${TBC}`];
  if (item.kind === 'date') return [`The work meets this date. ${item.label}`];
  if (item.kind === 'size') return [`The delivered amount matches: ${item.label}`];
  if (item.kind === 'design') return [`The design matches this. ${item.label}`];
  if (item.kind === 'content') return [`This content is in place. ${item.label}`];
  if (item.kind === 'done') return [item.label];
  if (item.kind === 'other') return [`${item.label} is delivered`, `How it will be tested: ${TBC}`];
  return [];
}

export interface DoneGroup { id: string; title: string; quote: string | null; tests: { id: string; text: string; edited: boolean; added: boolean; checked: boolean }[] }

/** The Done Test: a checklist for each confirmed deliverable and feature, with the user's edits applied. */
export function doneTest(requirements: Requirement[], done: Session['done']): DoneGroup[] {
  const groups = requirements.filter((r) => r.status === 'Confirmed' && !r.excluded && ['deliverable', 'feature', 'constraint', 'done', 'other'].includes(r.kind) && r.acceptance.length)
    .map((r): DoneGroup => ({
      id: r.id, title: r.kind === 'done' ? 'Finish line' : r.label, quote: r.evidence?.quote ?? null,
      tests: r.acceptance.map((text, n) => ({ id: `${r.id}#${n}`, text })).filter((t) => !done.removed.includes(t.id))
        .map((t) => ({ id: t.id, text: done.edits[t.id] ?? t.text, edited: t.id in done.edits, added: false, checked: !!done.checked[t.id] })),
    }));
  const extra = (g: string) => done.added.filter((x) => x.group === g).map((x) => ({ id: x.id, text: x.text, edited: false, added: true, checked: !!done.checked[x.id] }));
  for (const g of groups) g.tests.push(...extra(g.id));
  const known = new Set(groups.map((g) => g.id));
  const own = done.added.filter((x) => !known.has(x.group)).map((x) => ({ id: x.id, text: x.text, edited: false, added: true, checked: !!done.checked[x.id] }));
  if (own.length) groups.push({ id: 'own', title: 'Your own checks', quote: null, tests: own });
  return groups;
}
