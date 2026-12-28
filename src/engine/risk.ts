import type { Item, Level, Requirement, Risk } from './types';
import { findDecision } from './catalog';

export interface RiskInput { blocks: boolean; cost: boolean; cross: boolean }

/** +2 blocks starting, +2 cost or deadline, +1 several deliverables. High 4 to 5, Medium 2 to 3, Low 0 to 1. */
export function score(open: boolean, r: RiskInput, touches: string[]): Risk {
  const several = r.cross && touches.length > 1;
  const closed = 'Nothing about this point is still open.';
  const factors = [
    { label: 'Blocks starting work', points: 2, applies: open && r.blocks, why: !open ? closed : r.blocks ? 'Work cannot begin sensibly until this is answered.' : 'Work can begin while this is open.' },
    { label: 'Affects cost or deadline', points: 2, applies: open && r.cost, why: !open ? closed : r.cost ? 'The answer could change the price or the date.' : 'The answer should not change the price or the date.' },
    { label: 'Affects several deliverables', points: 1, applies: open && several, why: !open ? closed : several ? `It touches ${touches.length} requested items.` : r.cross ? 'Fewer than two items are requested so far.' : 'It touches one item only.' },
  ];
  const points = factors.reduce((n, f) => n + (f.applies ? f.points : 0), 0);
  return { points, level: level(points), factors };
}
export const level = (p: number): Level => (p >= 4 ? 'High' : p >= 2 ? 'Medium' : 'Low');

export function inputsFor(key: string): RiskInput {
  const d = findDecision(key);
  if (d) return d;
  if (key.startsWith('feature:') || key.startsWith('deliverable:') || key.startsWith('clause:')) return { blocks: false, cost: true, cross: false };
  if (key.startsWith('vague:')) return { blocks: false, cost: false, cross: true };
  if (key.startsWith('timeline.') || key.startsWith('responsibility:')) return { blocks: false, cost: true, cross: false };
  return { blocks: false, cost: false, cross: false };
}

export const touched = (items: Item[]) => items.filter((i) => (i.kind === 'deliverable' || i.kind === 'feature') && !i.excluded).map((i) => i.label);

export const tally = (rs: Requirement[]) => ({
  high: rs.filter((r) => r.status !== 'Confirmed' && r.risk.level === 'High').length,
  medium: rs.filter((r) => r.status !== 'Confirmed' && r.risk.level === 'Medium').length,
  low: rs.filter((r) => r.status !== 'Confirmed' && r.risk.level === 'Low').length,
});
