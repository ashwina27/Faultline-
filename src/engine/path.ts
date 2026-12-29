/** Shortest Path to Start: the fewest questions that open the gate. Each step runs the real reply reader and engine. */
import type { Analysis, Question, Session } from './types';
import { analyse } from './analyse';
import { addReply, decide } from './replies';

export interface PathStep { number: number; key: string; question: Question; clears: string[]; total: number }
export interface Path { steps: PathStep[]; ready: boolean; start: number }

const EPOCH = '1970-01-01T00:00:00.000Z', MAX_STEPS = 15;

/** Which open question speaks to a failing rule. */
function pickQuestion(a: Analysis, tried: Set<string>): Question | undefined {
  const free = a.questions.filter((q) => !tried.has(q.key));
  for (const r of a.gate.reasons) {
    const hit = r.key === 'contradictions' ? free.find((q) => q.collisionId && a.collisions.find((c) => c.id === q.collisionId)?.type === 'contradiction')
      : r.key === 'tensions' ? free.find((q) => q.collisionId && a.collisions.find((c) => c.id === q.collisionId)?.type === 'tension')
      : r.key === 'high-risk' ? free.find((q) => q.risk.level === 'High') : r.key === 'completeness' ? free[0] : free.find((q) => q.key === r.key);
    if (hit) return hit;
  }
  /* A decision tied up in a contradiction has no question of its own until that is settled. */
  return free.find((q) => q.collisionId);
}
const answer = (s: Session, q: Question, letter: string) => { const n = s.changes.length, next = addReply(s, `${q.number}${letter}`, EPOCH); return next.changes.slice(n).reduce((x, c) => decide(x, c.id, 'approved', EPOCH), next); };

export function shortestPath(session: Session): Path {
  let s = session, a = analyse(s);
  const steps: PathStep[] = [], tried = new Set<string>(), start = a.completeness.total;
  while (!a.gate.ready && steps.length < MAX_STEPS) {
    const q = pickQuestion(a, tried); if (!q) break;
    tried.add(q.key);
    const was = new Set(a.gate.reasons.map((r) => r.key));
    let best: { s: Session; a: Analysis } | null = null;
    for (const o of q.options) {
      if (o.status === 'Unclear') continue;
      const ns = answer(s, q, o.letter), na = analyse(ns);
      if (!best || na.gate.reasons.length < best.a.gate.reasons.length) best = { s: ns, a: na };
    }
    if (!best) break;
    s = best.s; a = best.a;
    const left = new Set(a.gate.reasons.map((r) => r.key));
    steps.push({ number: q.number, key: q.key, question: q, clears: [...was].filter((k) => !left.has(k)), total: a.completeness.total });
  }
  return { steps, ready: a.gate.ready, start };
}
