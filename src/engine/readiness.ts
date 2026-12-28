/** Completeness, the five checkers and the Start Gate. Every rule is plain and explained. */
import type { Analysis, Category, CategoryScore, CheckerName, CheckerResult, Collision, GateConfig, GateResult, Item, Status } from './types';
import { CATEGORIES } from './types';
import { DECISIONS, findDecision } from './catalog';

export const WEIGHTS: Record<Category, number> = { Scope: 20, Functionality: 20, Timeline: 15, Content: 15, Design: 10, Budget: 10, Responsibility: 10 };

/** Status of one decision, from the items that speak to it. */
export function decisionStatus(key: string, items: Item[]): Status {
  if (key === 'scope.deliverable') {
    const d = items.filter((i) => i.kind === 'deliverable' && !i.excluded || i.key === key);
    return d.some((i) => i.status === 'Confirmed') ? 'Confirmed' : d.length ? 'Unclear' : 'Missing';
  }
  if (key === 'functionality.features') {
    const f = items.filter((i) => (i.kind === 'feature' && !i.excluded) || i.key === key);
    return f.some((i) => i.status === 'Confirmed') ? 'Confirmed' : f.length ? 'Unclear' : 'Missing';
  }
  const own = items.filter((i) => i.key === key);
  if (!own.length) return 'Missing';
  if (key === 'responsibility.content') {
    const firm = own.filter((i) => i.status === 'Confirmed');
    const have = new Set(firm.flatMap((i) => i.covers ?? []));
    return own.every((i) => i.status === 'Confirmed') && have.has('text') && have.has('images') ? 'Confirmed' : 'Unclear';
  }
  return own.every((i) => i.status === 'Confirmed') ? 'Confirmed' : 'Unclear';
}

export function completeness(items: Item[], decisions: Record<string, Status>): { total: number; categories: CategoryScore[] } {
  const categories = CATEGORIES.map((category): CategoryScore => {
    const weight = WEIGHTS[category];
    const core = DECISIONS.filter((d) => d.core && d.category === category);
    const open = core.filter((d) => decisions[d.key] !== 'Confirmed');
    const coreKeys = new Set(core.map((d) => d.key));
    const loose = items.filter((i) => i.category === category && i.status === 'Unclear' && !coreKeys.has(i.key));
    const touchedAtAll = core.some((d) => decisions[d.key] !== 'Missing') || items.some((i) => i.category === category);
    const status: Status = !touchedAtAll ? 'Missing' : open.length || loose.length ? 'Unclear' : 'Confirmed';
    const earned = status === 'Confirmed' ? weight : status === 'Unclear' ? weight / 2 : 0;
    const gaps = [...open.map((d) => `${d.label.toLowerCase()} is ${decisions[d.key].toLowerCase()}`), ...loose.slice(0, 3).map((i) => `${i.label} needs review`)];
    const why = status === 'Confirmed' ? `Every key decision is confirmed with a quote: ${core.map((d) => d.label.toLowerCase()).join(', ')}.`
      : status === 'Missing' ? 'The request says nothing about this.' : `Half marks, because ${gaps.join('; ')}.`;
    return { category, weight, status, earned, why, toFull: status === 'Confirmed' ? null : [...open.map((d) => d.label), ...loose.slice(0, 3).map((i) => i.label)].join('; ') };
  });
  return { total: categories.reduce((n, c) => n + c.earned, 0), categories };
}

/** Rules a user can switch on and off in the Start Gate. */
export const GATE_RULES: { key: string; label: string; on: boolean }[] = [
  ...DECISIONS.map((d) => ({ key: d.key, label: d.label, on: d.blocks })),
  { key: 'contradictions', label: 'No unresolved contradictions', on: true },
  { key: 'tensions', label: 'No unresolved tensions, such as a short deadline with a large scope', on: false },
  { key: 'high-risk', label: 'No open point is rated High', on: false },
];
export const defaultGate = (): GateConfig => ({ blockers: Object.fromEntries(GATE_RULES.map((r) => [r.key, r.on])), minCompleteness: 0 });

export function gate(cfg: GateConfig, decisions: Record<string, Status>, collisions: Collision[], total: number, high: number): GateResult {
  const reasons: GateResult['reasons'] = [], passed: GateResult['passed'] = [];
  const put = (ok: boolean, key: string, good: string, bad: string) => (ok ? passed : reasons).push({ key, text: ok ? good : bad });
  for (const d of DECISIONS) {
    if (!cfg.blockers[d.key] || !(d.key in decisions)) continue;
    put(decisions[d.key] === 'Confirmed', d.key, `${d.label}: confirmed.`, `${d.label}: ${decisions[d.key].toLowerCase()}.`);
  }
  if (cfg.blockers.contradictions) { const c = collisions.filter((x) => x.type === 'contradiction'); put(!c.length, 'contradictions', 'No unresolved contradictions.', `Unresolved contradictions: ${c.map((x) => x.title.toLowerCase()).join('; ')}.`); }
  if (cfg.blockers.tensions) { const c = collisions.filter((x) => x.type === 'tension'); put(!c.length, 'tensions', 'No unresolved tensions.', `Unresolved tensions: ${c.map((x) => x.title.toLowerCase()).join('; ')}.`); }
  if (cfg.blockers['high-risk']) put(high === 0, 'high-risk', 'No open point is rated High.', `Open points rated High: ${high}.`);
  if (cfg.minCompleteness > 0) put(total >= cfg.minCompleteness, 'completeness', `Completeness is ${total}, at or above ${cfg.minCompleteness}.`, `Completeness is ${total}, below your minimum of ${cfg.minCompleteness}.`);
  const ready = reasons.length === 0;
  if (ready && !passed.length) passed.push({ key: 'none', text: 'Every rule is switched off, so nothing can block this project.' });
  return { ready, verdict: ready ? 'READY TO START' : 'NOT YET', reasons, passed };
}

const NAMES: CheckerName[] = ['Scope', 'Time', 'Content', 'Owner', 'Done'];
export function checkers(a: Pick<Analysis, 'decisions' | 'collisions'>, cfg: GateConfig): CheckerResult[] {
  return NAMES.map((name) => {
    const findings: CheckerResult['findings'] = Object.entries(a.decisions).flatMap(([key, status]) => {
      const d = findDecision(key)!;
      return d.checker === name ? [{ text: d.label, status, blocking: status !== 'Confirmed' && !!cfg.blockers[key] }] : [];
    });
    const area: Record<CheckerName, Category[]> = { Scope: ['Scope', 'Functionality', 'Design', 'Budget'], Time: ['Timeline'], Content: ['Content'], Owner: ['Responsibility'], Done: [] };
    for (const c of a.collisions) if (area[name].includes(c.category)) findings.push({ text: c.title, status: 'Unclear', blocking: !!cfg.blockers[c.type === 'contradiction' ? 'contradictions' : 'tensions'] });
    return { name, findings, state: findings.some((f) => f.blocking) ? 'Blocked' : findings.some((f) => f.status !== 'Confirmed') ? 'Open' : 'Clear' };
  });
}
