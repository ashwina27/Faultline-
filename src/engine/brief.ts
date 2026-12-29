/** The editable brief and its exports. Confirmed details only; everything else reads "To be confirmed". */
import type { Analysis, Session } from './types';
import { findDecision } from './catalog';
import { TBC, doneTest } from './acceptance';
import { ledger } from './ledger';

export interface BriefLine { id: string; text: string; state: 'confirmed' | 'tbc' | 'edited' | 'added'; quote: string | null; from?: 'request' | 'reply' }
export interface BriefSection { id: string; title: string; lines: BriefLine[] }

const SECTIONS: { id: string; title: string; keys: (k: string, kind: string, excluded: boolean) => boolean; open: string[] }[] = [
  { id: 'deliverables', title: 'Deliverables', keys: (k, kind, x) => !x && (kind === 'deliverable' || kind === 'size' || k === 'scope.deliverable'), open: ['scope.deliverable', 'scope.size'] },
  { id: 'features', title: 'Features', keys: (k, kind, x) => !x && (kind === 'feature' || kind === 'constraint' || kind === 'other' || k.startsWith('detail:') || k.startsWith('vague:') || k === 'functionality.features' || k.startsWith('priority:')), open: ['functionality.features', 'detail:payment', 'detail:ordering', 'detail:login', 'detail:booking', 'detail:contact-form'] },
  { id: 'excluded', title: 'Not included', keys: (_k, _kind, x) => x, open: [] },
  { id: 'design', title: 'Design', keys: (k) => k.startsWith('design.'), open: ['design.direction'] },
  { id: 'content', title: 'Content', keys: (k, kind) => kind === 'content' || k === 'content.materials' || k === 'detail:languages', open: ['content.materials', 'detail:languages'] },
  { id: 'timeline', title: 'Timeline', keys: (k) => k.startsWith('timeline.'), open: ['timeline.deadline'] },
  { id: 'budget', title: 'Budget', keys: (k) => k === 'budget.amount', open: ['budget.amount'] },
  { id: 'responsibilities', title: 'Who does what', keys: (_k, kind) => kind === 'responsibility', open: ['responsibility.content', 'responsibility.approver', 'responsibility.hosting'] },
  { id: 'done', title: 'Finished when', keys: (k) => k === 'done.definition', open: ['done.definition'] },
];

export function buildBrief(a: Analysis, b: Session['brief']): BriefSection[] {
  const used = new Set<string>();
  return SECTIONS.map((s) => {
    const lines: BriefLine[] = [];
    const put = (id: string, text: string, state: BriefLine['state'], quote: string | null, from?: BriefLine['from']) => {
      if (b.removed.includes(id)) return;
      const edit = b.edits[id];
      lines.push(edit !== undefined && edit !== text ? { id, text: edit, state: 'edited', quote, from } : { id, text, state, quote, from });
    };
    for (const r of a.requirements) if (r.status === 'Confirmed' && !used.has(r.id) && s.keys(r.key, r.kind, r.excluded)) { used.add(r.id); put(r.id, r.label, 'confirmed', r.evidence!.quote, r.evidence!.source); }
    for (const key of s.open) if (key in a.decisions && a.decisions[key] !== 'Confirmed') put(`tbc:${key}`, `${findDecision(key)!.label}: ${TBC}`, 'tbc', null);
    for (const x of b.added) if (x.section === s.id) lines.push({ id: x.id, text: x.text, state: 'added', quote: null });
    return { id: s.id, title: s.title, lines };
  });
}

type Tr = (s: string) => string;
const same: Tr = (s) => s;
const note = (l: BriefLine, tr: Tr) => (l.state === 'added' ? ` (${tr('added by you')})` : l.state === 'edited' ? ` (${tr('edited by you')})` : '');
const words = (l: BriefLine, tr: Tr) => (l.state === 'confirmed' || l.state === 'tbc' ? tr(l.text) : l.text);
/** Client text goes into files as text: markup characters are escaped so no viewer can run them. */
export const mdSafe = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/([\\`*_[\]#|~])/g, '\\$1').replace(/\r?\n+/g, ' ');

export interface BriefDoc { title: string; sections: { title: string; lines: string[] }[] }
export function compile(session: Session, a: Analysis, extras = true, tr: Tr = same): BriefDoc {
  const sections = buildBrief(a, session.brief).filter((s) => s.lines.length).map((s) => ({ title: tr(s.title), lines: s.lines.map((l) => `${words(l, tr)}${note(l, tr)}${l.quote && l.state === 'confirmed' ? `. ${tr(l.from === 'reply' ? 'Client reply' : 'Client')}: “${l.quote}”` : ''}`) }));
  if (extras) {
    const tests = doneTest(a.requirements, session.done);
    if (tests.length) sections.push({ title: tr('Acceptance checklist'), lines: tests.flatMap((g) => g.tests.map((t) => `[${t.checked ? 'x' : ' '}] ${tr(g.title)}: ${t.added || t.edited ? t.text : tr(t.text)}${t.added ? ` (${tr('added by you')})` : t.edited ? ` (${tr('edited by you')})` : ''}`)) });
    if (a.collisions.length) sections.push({ title: tr('Unresolved conflicts'), lines: a.collisions.map((c) => `${tr(c.title)}: “${c.a.evidence.quote}”, “${c.b.evidence.quote}”`) });
    if (a.questions.length) sections.push({ title: tr('Questions for the client'), lines: a.questions.map((q) => `${q.number}. ${tr(q[session.tone])}`) });
    sections.push({ title: tr('Start check'), lines: [`${tr(a.gate.verdict)}. ${tr(`Completeness: ${a.completeness.total} of 100`)}.`, ...a.gate.reasons.map((r) => tr(r.text))] });
  }
  return { title: session.title || tr('Project brief'), sections };
}
export const toText = (d: BriefDoc) => [d.title.toUpperCase(), '', ...d.sections.flatMap((s) => [s.title.toUpperCase(), ...s.lines.map((l) => (/^(?:\d+\.|\[)/.test(l) ? l : `- ${l}`)), ''])].join('\n').trim() + '\n';
export const toMarkdown = (d: BriefDoc) => [`# ${mdSafe(d.title)}`, '', ...d.sections.flatMap((s) => [`## ${s.title}`, '', ...s.lines.map((l) => { const m = /^\[( |x)\] (.*)$/s.exec(l); return m ? `- [${m[1]}] ${mdSafe(m[2])}` : /^\d+\./.test(l) ? mdSafe(l) + '  ' : `- ${mdSafe(l)}`; }), ''])].join('\n').trim() + '\n';
export const toJson = (session: Session, a: Analysis) => JSON.stringify({
  tool: 'Faultline', request: session.request, brief: compile(session, a, false), requirements: a.requirements.map(({ ref, label, category, status, sentence, evidence, quality, reason, risk, acceptance }) => ({ ref, requirement: label, category, status, sentence, quote: evidence?.quote ?? null, evidenceQuality: quality, reason, risk: { level: risk.level, points: risk.points }, acceptance })),
  completeness: a.completeness, startGate: a.gate, conflicts: a.collisions.map(({ title, a: x, b: y }) => ({ title, quotes: [x.evidence.quote, y.evidence.quote] })), questions: a.questions.map((q) => ({ number: q.number, text: q[session.tone], options: q.options.map((o) => `${o.letter}) ${o.text}`) })), ledger: ledger(session),
}, null, 2);
