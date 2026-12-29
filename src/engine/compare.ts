/** Version Compare: what changed between two analyses. Points are matched by the decision they speak to. */
import type { Analysis, Requirement, Status } from './types';

export interface Side { label: string; status: Status; quote: string | null }
export interface Difference { key: string; kind: 'added' | 'removed' | 'status' | 'wording'; category: Requirement['category']; before: Side | null; after: Side | null }
export interface Comparison { differences: Difference[]; same: number; score: [number, number]; ready: [boolean, boolean]; open: [number, number]; vague: [number, number] }

const RANK: Record<Status, number> = { Missing: 0, Unclear: 1, Confirmed: 2 };
function sides(a: Analysis) {
  const out = new Map<string, Side & { category: Requirement['category']; excluded: boolean }>();
  for (const r of a.requirements) {
    const old = out.get(r.key), quote = r.evidence?.quote ?? null;
    if (!old) out.set(r.key, { label: r.label, status: r.status, quote, category: r.category, excluded: r.excluded });
    else out.set(r.key, { ...old, label: old.label === r.label ? old.label : `${old.label}; ${r.label}`, status: RANK[r.status] < RANK[old.status] ? r.status : old.status, quote: old.quote ?? quote });
  }
  return out;
}
export function compareVersions(a: Analysis, b: Analysis): Comparison {
  const A = sides(a), B = sides(b), differences: Difference[] = [];
  let same = 0;
  for (const key of new Set([...A.keys(), ...B.keys()])) {
    const x = A.get(key) ?? null, y = B.get(key) ?? null, category = (y ?? x)!.category;
    const side = (s: typeof x): Side | null => (s ? { label: s.label, status: s.status, quote: s.quote } : null);
    const add = (kind: Difference['kind']) => differences.push({ key, kind, category, before: side(x), after: side(y) });
    if (!x) add('added'); else if (!y) add('removed'); else if (x.status !== y.status) add('status'); else if (x.label !== y.label) add('wording'); else same++;
  }
  const order = { added: 0, removed: 1, status: 2, wording: 3 };
  differences.sort((p, q) => order[p.kind] - order[q.kind]);
  const open = (x: Analysis) => x.requirements.filter((r) => r.status !== 'Confirmed').length, vague = (x: Analysis) => x.vague.filter((v) => !v.clarifiedBy).length;
  return { differences, same, score: [a.completeness.total, b.completeness.total], ready: [a.gate.ready, b.gate.ready], open: [open(a), open(b)], vague: [vague(a), vague(b)] };
}
