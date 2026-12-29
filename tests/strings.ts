/** Collects every string the interface can ask the translator for: from the UI source, and from the engine's real output. */
import { readFileSync, readdirSync } from 'node:fs';
import { DECISIONS, DETAILS } from '../src/engine/catalog';
import { CONSTRAINTS, CONTENT, DELIVERABLES, FEATURES, VAGUE } from '../src/engine/lexicon';
import { GATE_RULES } from '../src/engine/readiness';
import { BAKERY, SAMPLES } from '../src/engine/samples';
import { SCENARIOS } from '../src/engine/scorecard';
import { analyse, newSession, syncNumbers } from '../src/engine/analyse';
import { addReply, decide } from '../src/engine/replies';
import { doneTest } from '../src/engine/acceptance';
import { buildBrief } from '../src/engine/brief';
import { guard } from '../src/engine/guard';
import { CATEGORIES } from '../src/engine/types';
import type { OptionDef } from '../src/engine/catalog';
import type { Session } from '../src/engine/types';

const NOT_WORDS = /^(?:Enter|Escape|ArrowRight|ArrowLeft|English|Poppins|X|[A-Z]\)?|Faultline)$|^(?:\d+px|http|M\d)|^ (?:Please launch|We |It must|The )|^We need a modern/;

export function interfaceStrings(): string[] {
  const out = new Set<string>(), root = new URL('../src/ui/', import.meta.url);
  const files = [...readdirSync(root), ...readdirSync(new URL('panels/', root)).map((f) => `panels/${f}`)].filter((f) => f.endsWith('.tsx'));
  for (const f of files) {
    const src = readFileSync(new URL(f, root), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^import .*$/gm, '');
    /* Everything passed straight to t(), and every other quoted phrase that starts with a capital letter. */
    for (const m of src.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) out.add(m[1].replace(/\\'/g, "'"));
    for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) if (/^[A-Z][A-Za-z’, -]*[a-z .?’]/.test(m[1]) && !NOT_WORDS.test(m[1])) out.add(m[1].replace(/\\'/g, "'"));
  }
  for (const s of ['better', 'worse']) out.add(s);
  for (const s of SCENARIOS) out.add(s.group);
  return [...out];
}
/** Client-facing wording that must exist in full: questions, options, reasons, readings, impacts and labels. */
export function catalogStrings(): string[] {
  const out = new Set<string>(), opt = (o: OptionDef) => [o.text, o.label, ...(o.parts ?? []).map((p) => p.label)].forEach((s) => out.add(s));
  for (const d of [...DECISIONS, ...DETAILS]) { [d.label, d.why, d.friendly, d.formal].forEach((s) => out.add(s)); d.options.forEach(opt); d.impacts.forEach((i) => [i.area, i.effect, i.then].forEach((s) => s && out.add(s))); }
  for (const v of VAGUE) v.readings.forEach((s) => out.add(s));
  for (const x of [...FEATURES, ...DELIVERABLES, ...CONSTRAINTS, ...CONTENT]) out.add(x.label);
  for (const r of GATE_RULES) out.add(r.label);
  for (const c of CATEGORIES) out.add(c);
  return [...out];
}
/** Runs the engine on every built-in request and collects what the interface would show. */
export function engineStrings(): string[] {
  const out = new Set<string>(), put = (...s: (string | null | undefined)[]) => s.forEach((x) => x && out.add(x));
  const show = (s: Session) => {
    const a = analyse(s);
    for (const r of a.requirements) { put(r.label, r.reason, r.quality, r.qualityWhy, r.status, r.risk.level, ...r.acceptance); r.risk.factors.forEach((f) => put(f.label, f.why)); }
    for (const c of a.collisions) { put(c.title, c.explanation, c.friendly, c.formal); c.options.forEach((o) => put(o.text, o.label)); }
    for (const q of a.questions) { put(q.friendly, q.formal, q.why); q.options.forEach((o) => put(o.text)); }
    a.completeness.categories.forEach((c) => put(c.why)); [...a.gate.reasons, ...a.gate.passed].forEach((r) => put(r.text)); put(a.gate.verdict);
    a.checkers.forEach((c) => { put(c.name); c.findings.forEach((f) => put(f.text)); });
    Object.values(a.owners).flat().forEach((o) => put(o.text)); put(...a.notices);
    doneTest(a.requirements, s.done).forEach((g) => put(g.title, ...g.tests.map((t) => t.text)));
    buildBrief(a, s.brief).forEach((b) => { put(b.title); b.lines.forEach((l) => put(l.text)); });
    s.changes.forEach((c) => put(c.title, c.before, c.after)); s.replies.forEach((r) => put(...r.unread));
    guard(a, 'We will build a modern website with a contact form, a blog and a mobile app by 10 June for $900. You will write the text.').forEach((f) => put(f.verdict, f.why));
  };
  for (const text of [...SAMPLES.map((s) => s.text), ...SCENARIOS.map((s) => s.request)]) {
    let s = syncNumbers(newSession(text)); show(s);
    const qs = analyse(s).questions; s = addReply(s, qs.map((q) => `${q.number}${q.options[0].letter}`).join(', ') + '. We also want live chat.'); show(s);
    for (const c of s.changes) s = decide(s, c.id, 'approved'); show(s);
  }
  let b = syncNumbers(newSession(BAKERY.request)); for (const r of BAKERY.replies) { b = addReply(b, r.text); for (const c of b.changes) b = decide(b, c.id, 'approved'); show(b); put(r.label, r.from); }
  return [...out];
}
