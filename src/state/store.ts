/** Local persistence. Everything stays in this browser. Stored data is checked before use. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '../engine/types';
import { defaultGate } from '../engine/readiness';
import { MAX_LENGTH } from '../engine/analyse';
import { CURRENCIES } from '../engine/creep';

const LIST = 'faultline:v2:analyses', CURRENT = 'faultline:v2:current', LIMIT = 30;
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x: unknown, d = '') => (typeof x === 'string' ? x : d);
const strings = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : []);
const dict = <T,>(x: unknown, ok: (v: unknown) => v is T): Record<string, T> => (obj(x) ? (Object.fromEntries(Object.entries(x).filter(([, v]) => ok(v))) as Record<string, T>) : {});
const isStr = (v: unknown): v is string => typeof v === 'string', isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v), isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const item = (i: unknown) => obj(i) && isStr(i.id) && isStr(i.key) && isStr(i.label) && (i.status === 'Confirmed' || i.status === 'Unclear') && isStr(i.category) && obj(i.evidence) && isStr(i.evidence.quote) && isStr(i.evidence.sentence) && isNum(i.evidence.start) && Array.isArray(i.also) && obj(i.classification);

/** Returns a clean session, or null when the data cannot be trusted. */
export function readSession(x: unknown): Session | null {
  if (!obj(x) || x.version !== 2 || !isStr(x.id) || !isStr(x.request) || x.request.length > MAX_LENGTH) return null;
  const b = obj(x.brief) ? x.brief : {}, d = obj(x.done) ? x.done : {}, g = obj(x.gate) ? x.gate : {}, m = obj(x.meter) ? x.meter : null;
  const amount = (v: unknown): v is number => isNum(v) && v >= 0 && v <= 1e7;
  const added = <K extends string>(v: unknown, k: K) => (Array.isArray(v) ? v.filter((y) => obj(y) && isStr(y.id) && isStr(y.text) && isStr(y[k])) as ({ id: string; text: string } & Record<K, string>)[] : []);
  return {
    version: 2, id: x.id, title: str(x.title), request: x.request, createdAt: str(x.createdAt), updatedAt: str(x.updatedAt),
    replies: (Array.isArray(x.replies) ? x.replies : []).filter((r) => obj(r) && isStr(r.id) && isStr(r.text)).map((r) => ({ id: r.id, text: r.text, at: str(r.at), unread: strings(r.unread) })),
    changes: (Array.isArray(x.changes) ? x.changes : []).filter((c) => obj(c) && isStr(c.id) && isStr(c.replyId) && Array.isArray(c.items) && c.items.every(item) && ['pending', 'approved', 'rejected'].includes(c.status as string) && ['answers', 'new-scope', 'contradiction'].includes(c.type as string))
      .map((c) => ({ ...c, title: str(c.title), before: str(c.before), after: str(c.after), quote: str(c.quote), supersedes: strings(c.supersedes) })) as Session['changes'],
    numbering: dict(x.numbering, isNum), categoryOverrides: dict(x.categoryOverrides, isStr) as Session['categoryOverrides'],
    brief: { edits: dict(b.edits, isStr), removed: strings(b.removed), added: added(b.added, 'section') },
    done: { checked: dict(d.checked, isBool), edits: dict(d.edits, isStr), removed: strings(d.removed), added: added(d.added, 'group') },
    tone: x.tone === 'formal' ? 'formal' : 'friendly', gate: { blockers: { ...defaultGate().blockers, ...dict(g.blockers, isBool) }, minCompleteness: isNum(g.minCompleteness) ? Math.min(100, Math.max(0, g.minCompleteness)) : 0 },
    ...(isStr(x.previous) && x.previous.length <= MAX_LENGTH ? { previous: x.previous } : {}),
    ...(m ? { meter: { rate: amount(m.rate) ? m.rate : 0, currency: CURRENCIES.includes(m.currency as string) ? (m.currency as string) : CURRENCIES[0], hours: dict(m.hours, amount) } } : {}),
  };
}
export function load(): { list: Session[]; current: string | null; ok: boolean } {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(LIST) ?? '[]');
    return { list: (Array.isArray(raw) ? raw : []).map(readSession).filter((s): s is Session => !!s), current: localStorage.getItem(CURRENT), ok: true };
  } catch { return { list: [], current: null, ok: false }; }
}
function write(list: Session[], current: string | null): boolean {
  try { localStorage.setItem(LIST, JSON.stringify(list)); if (current) localStorage.setItem(CURRENT, current); else localStorage.removeItem(CURRENT); return true; } catch { return false; }
}
export function useStore() {
  const [state, set] = useState(load);
  const [saved, setSaved] = useState(true);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } setSaved(write(state.list, state.current)); }, [state]);
  const update = useCallback((s: Session) => set((v) => ({ ...v, list: v.list.map((x) => (x.id === s.id ? { ...s, updatedAt: new Date().toISOString() } : x)) })), []);
  const add = useCallback((s: Session) => set((v) => ({ ...v, current: s.id, list: [s, ...v.list.filter((x) => x.id !== s.id)].slice(0, LIMIT) })), []);
  const open = useCallback((id: string | null) => set((v) => ({ ...v, current: id })), []);
  const remove = useCallback((id: string) => set((v) => ({ ...v, current: v.current === id ? null : v.current, list: v.list.filter((x) => x.id !== id) })), []);
  return { list: state.list, session: state.list.find((s) => s.id === state.current) ?? null, saved, update, add, open, remove };
}
