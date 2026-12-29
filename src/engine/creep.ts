/** Scope Creep Meter: what the client added or changed after the first message. Hours and rate always come from the user. */
import type { Session } from './types';
import type { Translate } from '../i18n';

export interface Meter { rate: number; currency: string; hours: Record<string, number> }
export const CURRENCIES = ['₹', '$', '€', '£'];
export const defaultMeter = (): Meter => ({ rate: 0, currency: '₹', hours: {} });
export interface CreepRow { id: string; type: 'new-scope' | 'contradiction'; status: 'pending' | 'approved'; title: string; before: string; after: string; quote: string; hours: number }
export interface Creep { rows: CreepRow[]; added: number; moved: number; hours: number; cost: number; unpriced: number }

export function creep(session: Session): Creep {
  const m = session.meter ?? defaultMeter();
  const rows = session.changes.filter((c) => c.type !== 'answers' && c.status !== 'rejected' && !c.resolvesCollision)
    .map((c): CreepRow => ({ id: c.id, type: c.type as CreepRow['type'], status: c.status as CreepRow['status'], title: c.title, before: c.before, after: c.after, quote: c.quote, hours: m.hours[c.id] ?? 0 }));
  const hours = rows.reduce((n, r) => n + r.hours, 0);
  return { rows, added: rows.filter((r) => r.type === 'new-scope').length, moved: rows.filter((r) => r.type === 'contradiction').length, hours, cost: Math.round(hours * m.rate * 100) / 100, unpriced: rows.filter((r) => !r.hours).length };
}
export const money = (n: number, currency: string) => `${currency}${n.toLocaleString(currency === '₹' ? 'en-IN' : 'en-US')}`;

/** A polite note to the client. Lists only what the client wrote and the hours the user typed. */
export function changeNote(session: Session, tr: Translate): string {
  const c = creep(session), m = session.meter ?? defaultMeter();
  return [tr('Hi! These points came up after your first message, so they are not part of the original plan:'), '',
    ...c.rows.flatMap((r, i) => [`${i + 1}. ${tr(r.title)}`, `   ${tr('You wrote')}: “${r.quote}”`, `   ${tr('Before')}: ${tr(r.before)}`, `   ${tr('After')}: ${tr(r.after)}`, `   ${tr('Effect on price and date')}: ${r.hours ? tr('{n} hours', { n: r.hours }) : tr('To be confirmed').toLowerCase()}`, '']),
    ...(c.hours ? [tr('Extra time: {n} hours', { n: c.hours }) + (c.cost ? `. ${tr('Extra cost: {cost}', { cost: money(c.cost, m.currency) })}` : '')] : []),
    tr('Shall we add them, or keep them for a later version?')].join('\n');
}
