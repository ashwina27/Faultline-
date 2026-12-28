/** Runs the whole pipeline. Pure: the same session always gives the same analysis. */
import type { Analysis, Item, Owner, Requirement, Session, Status, TreeNode } from './types';
import { DECISIONS, DETAILS, WEB, findDecision } from './catalog';
import { extract } from './extract';
import { quality } from './evidence';
import { detect } from './collisions';
import { checkers, completeness, decisionStatus, defaultGate, gate } from './readiness';
import { inputsFor, score, tally, touched } from './risk';
import { buildQuestions } from './questions';
import { criteriaFor } from './acceptance';

export const MAX_LENGTH = 20000;
let uid = 0;
export const newId = (p: string) => `${p}${Date.now().toString(36)}${(uid++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function newSession(request: string, now = new Date().toISOString()): Session {
  return {
    version: 2, id: newId('s'), title: '', request, createdAt: now, updatedAt: now, replies: [], changes: [], numbering: {}, categoryOverrides: {},
    brief: { edits: {}, removed: [], added: [] }, done: { checked: {}, edits: {}, removed: [], added: [] }, tone: 'friendly', gate: defaultGate(),
  };
}

export function analyse(session: Session): Analysis {
  const base = extract(session.request);
  const approved = session.changes.filter((c) => c.status === 'approved');
  const gone = new Set(approved.flatMap((c) => c.supersedes));
  const items: Item[] = [...base.items, ...approved.flatMap((c) => c.items)].filter((i) => !gone.has(i.id))
    .map((i) => {
      const o = session.categoryOverrides[i.id];
      return o ? { ...i, category: o, classification: { ...i.classification, category: o, by: 'user' as const } } : { ...i };
    });
  const vague = base.vague.map((h) => {
    if (h.clarifiedBy) return h;
    const still = items.some((i) => i.key === h.key && i.kind === 'vague');
    return still ? h : { ...h, clarifiedBy: 'the client’s reply' };
  });

  const resolved = new Set(approved.map((c) => c.resolvesCollision).filter(Boolean));
  const collisions = detect(items, vague).filter((c) => !resolved.has(c.id));
  for (const c of collisions) if (c.type === 'contradiction') for (const id of c.itemIds) {
    const i = items.find((x) => x.id === id)!;
    const other = c.a.label === i.label && c.itemIds[0] === id ? c.b : c.a;
    i.status = 'Unclear';
    i.conflictsWith = [...(i.conflictsWith ?? []), ...c.itemIds.filter((x) => x !== id)];
    i.reason = `It conflicts with “${other.evidence.quote}”, so it cannot be Confirmed.`;
  }

  /* Which decisions apply, and where each one stands. */
  const present = new Set(items.filter((i) => !i.excluded).map((i) => i.key));
  const firm = new Set(items.filter((i) => !i.excluded && i.status === 'Confirmed').map((i) => i.key));
  const isWeb = WEB.some((k) => present.has(k));
  const applicable = [...DECISIONS.filter((d) => d.key !== 'responsibility.hosting' || isWeb), ...DETAILS.filter((d) => d.when.some((k) => firm.has(k)))];
  const decisions: Record<string, Status> = Object.fromEntries(applicable.map((d) => [d.key, decisionStatus(d.key, items)]));

  const touches = touched(items);
  const requirements: Requirement[] = [];
  const order = (i: Item) => (i.evidence.source === 'request' ? i.evidence.start : 1e6 + i.evidence.start);
  const push = (r: Omit<Requirement, 'ref'>) => requirements.push({ ...r, ref: `R${String(requirements.length + 1).padStart(2, '0')}` });
  for (const i of [...items].sort((a, b) => order(a) - order(b))) {
    const q = quality(i);
    push({
      id: i.id, key: i.key, label: i.label, category: i.category, status: i.status, kind: i.kind, sentence: i.evidence.sentence, evidence: i.evidence, also: i.also, quality: q.quality, qualityWhy: q.why,
      reason: i.reason, risk: i.conflictsWith ? score(true, { blocks: true, cost: true, cross: true }, touches) : score(i.status !== 'Confirmed', inputsFor(i.key), touches), acceptance: criteriaFor(i, items), classification: i.classification, excluded: !!i.excluded, owner: i.owner,
    });
  }
  const owned = new Set(items.filter((i) => i.status === 'Confirmed' && i.owner && i.owner !== 'Unassigned').flatMap((i) => i.covers ?? []));
  const missing = (key: string, id: string, label: string, reason: string) => {
    const d = findDecision(key)!, q = quality(null);
    push({ id, key, label, category: d.category, status: 'Missing', kind: 'missing', sentence: null, evidence: null, also: [], quality: q.quality, qualityWhy: q.why, reason, risk: score(true, d, touches), acceptance: [], classification: { category: d.category, by: 'rule' }, excluded: false });
  };
  for (const d of applicable) {
    if (decisions[d.key] === 'Missing') missing(d.key, `missing:${d.key}`, d.label, `The request does not say. ${d.why}`);
    else if (d.key === 'responsibility.content' && decisions[d.key] === 'Unclear' && (owned.has('text') !== owned.has('images'))) {
      const gap = owned.has('text') ? 'images' : 'text';
      missing(d.key, `missing:owner-${gap}`, `Who supplies ${gap}`, `The request names someone for ${gap === 'text' ? 'images' : 'text'} but not for ${gap}.`);
    }
  }

  const score_ = completeness(items, decisions);
  const risks = tally(requirements);
  const gateResult = gate(session.gate, decisions, collisions, score_.total, risks.high);
  const questions = buildQuestions(items, decisions, collisions, vague, session.numbering);

  const tree: TreeNode[] = applicable.filter((d) => decisions[d.key] !== 'Confirmed').map((d) => ({
    key: d.key, label: d.label, status: decisions[d.key] as TreeNode['status'], risk: score(true, d, touches), impacts: d.impacts, touches: d.cross ? touches : [],
  })).sort((a, b) => b.risk.points - a.risk.points);

  const owners: Record<Owner, { text: string; quote: string | null; id: string }[]> = { Client: [], Builder: [], Unassigned: [] };
  for (const i of items) if (i.kind === 'responsibility' || i.owner) owners[i.status === 'Confirmed' && i.owner ? i.owner : 'Unassigned'].push({ id: i.id, quote: i.evidence.quote, text: i.status === 'Confirmed' ? i.label.replace(/^(?:Client|Builder):?\s*/, '').replace(/^./, (c) => c.toUpperCase()) : `${i.label} (please review)` });
  const gaps: [string, string][] = [['text', 'Text for the project'], ['images', 'Photos and images'], ['approval', 'Final approval'], ...(isWeb ? [['hosting', 'Domain and hosting'] as [string, string]] : [])];
  const spoken = new Set(items.filter((i) => i.kind === 'responsibility').flatMap((i) => i.covers ?? []));
  for (const [cover, text] of gaps) if (!owned.has(cover) && !spoken.has(cover)) owners.Unassigned.push({ id: `gap:${cover}`, quote: null, text: `${text}: nobody is named` });

  return {
    request: session.request, items, requirements, vague, collisions, questions, completeness: score_, checkers: checkers({ decisions, collisions }, session.gate), gate: gateResult, tree, owners, decisions, risks, notices: base.notices,
  };
}

/** Convenience for one-off checks, such as the Scorecard and Try to Crack It. */
export const analyseText = (request: string) => analyse(newSession(request, '1970-01-01T00:00:00.000Z'));

/** Fixes the numbers of questions the client may already have seen. */
export function syncNumbers(session: Session): Session {
  const a = analyse(session);
  const numbering = { ...session.numbering };
  for (const q of a.questions) numbering[q.key] ??= q.number;
  return { ...session, numbering };
}
