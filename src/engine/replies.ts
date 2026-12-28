/**
 * Client replies. Reads "1B, 2: 15 January" and ordinary sentences, and turns them into
 * proposed changes. Nothing here touches the project: a person approves each change first.
 */
import type { Analysis, Change, Evidence, Item, Question, Session } from './types';
import { findDecision } from './catalog';
import { classify } from './classify';
import { analyse, newId, syncNumbers } from './analyse';
import { extract } from './extract';
import { plain, tidy } from './text';

interface Answer { number: number; letter?: string; text: string; start: number; end: number }

/** Finds numbered answers. `rest` is everything the client wrote outside them. */
export function parseNumbered(reply: string, known: number[]): { answers: Answer[]; rest: { text: string; start: number }[]; problems: string[] } {
  const s = plain(reply);
  const marks: { number: number; letter?: string; from: number; bodyAt: number }[] = [];
  const problems: string[] = [];
  const re = /(^|[\s,;(])(?:q(?:uestion)?\s*\.?\s*|#)?(\d{1,2})(\s*[).:=](?!\d{1,2}\b(?!\s*(?:st|nd|rd|th|[a-z]{3,}|,|$)))\s*|\s*-\s*(?=[A-Za-z])|\s+(?=other\b)|\s*)(?:\(?([A-Za-z])\)?(?![A-Za-z0-9'])(?!\s+(?:day|week|month|year|few|lot)\b))?/g;
  for (const m of s.matchAll(re)) {
    const from = m.index + m[1].length, sep = m[3], number = +m[2], letter = m[4]?.toUpperCase();
    const delimiter = /[).:=-]/.test(sep) || /^\s*other\b/i.test(s.slice(m.index + m[0].length));
    const lineStart = /(?:^|[\n,;.])\s*$/.test(s.slice(0, from));
    if (letter) {
      if (/^\s+$/.test(sep) && m[4] !== letter) continue; // "5 a week"
      if (m[4] !== letter && (letter > 'G' || !known.includes(number))) continue; // "30k", "9h"
      if (!known.includes(number)) { problems.push(`“${m[0].trim()}”: there is no question ${number}.`); }
      marks.push({ number, letter, from, bodyAt: m.index + m[0].length });
    } else if (delimiter && lineStart && known.includes(number)) marks.push({ number, from, bodyAt: m.index + m[0].length });
    else if (delimiter && lineStart && /^\s*\S/.test(s.slice(m.index + m[0].length)) && !/\d/.test(s[m.index + m[0].length] ?? '')) problems.push(`“${m[0].trim()}”: there is no question ${number}.`);
  }
  const answers: Answer[] = [], rest: { text: string; start: number }[] = [];
  if (!marks.length) return { answers, rest: s.trim() ? [{ text: reply, start: 0 }] : [], problems };
  if (s.slice(0, marks[0].from).trim()) rest.push({ text: reply.slice(0, marks[0].from), start: 0 });
  marks.forEach((k, n) => {
    const end = marks[n + 1]?.from ?? s.length;
    const body = s.slice(k.bodyAt, end);
    if (!known.includes(k.number)) return;
    if (k.letter) {
      answers.push({ number: k.number, letter: k.letter, text: '', start: k.from, end: k.bodyAt });
      if (/[a-z]{2}/i.test(body)) rest.push({ text: reply.slice(k.bodyAt, end), start: k.bodyAt });
    } else {
      /* A free answer ends at the first line break or full stop followed by a new sentence. */
      const stop = /\n\s*\n|\n(?=\S)|\.\s+(?=(?:Also|And|We|I|Please|By the way)\b)/.exec(body);
      const cut = stop ? k.bodyAt + stop.index : end;
      const other = /^\s*(?:other\s*[:\-]?\s*)/i.exec(s.slice(k.bodyAt, cut))?.[0].length ?? 0;
      answers.push({ number: k.number, text: reply.slice(k.bodyAt + other, cut), start: k.bodyAt + other, end: cut });
      if (stop && s.slice(cut, end).trim()) rest.push({ text: reply.slice(cut, end), start: cut });
    }
  });
  const byNumber = new Map<number, Answer[]>();
  for (const a of answers) byNumber.set(a.number, [...(byNumber.get(a.number) ?? []), a]);
  const clean: Answer[] = [];
  for (const [n, list] of byNumber) {
    if (new Set(list.map((a) => a.letter ?? a.text.trim().toLowerCase())).size > 1) problems.push(`Question ${n} was answered more than once with different answers. Please ask which one is right.`);
    else clean.push(list[0]);
  }
  return { answers: clean, rest, problems };
}

const DUNNO = /\b(?:not sure|don't know|do not know|no idea|undecided|not decided|haven't decided|to be decided|tbd|up to you|you decide|whatever|later)\b|^\s*(?:yes|no|ok(?:ay)?|sure|maybe|\?+)\s*[.!]?\s*$/i;

function at(reply: string, start: number, end: number, sentence: string, replyId: string): Evidence {
  while (start < end && /[\s,;:]/.test(reply[start])) start++;
  while (end > start && /[\s,;:.]/.test(reply[end - 1])) end--;
  return { quote: reply.slice(start, end), start, end, sentence, source: 'reply', replyId };
}

const shift = (i: Item, by: number): Item => ({ ...i, evidence: { ...i.evidence, start: i.evidence.start + by, end: i.evidence.end + by }, also: i.also.map((e) => ({ ...e, start: e.start + by, end: e.end + by })) });

export function proposeChanges(session: Session, a: Analysis, reply: string, replyId: string): { changes: Change[]; unread: string[] } {
  const { answers, rest, problems } = parseNumbered(reply, a.questions.map((q) => q.number));
  const changes: Change[] = [], unread = [...problems];
  const superseded = new Set<string>();
  const open = (key: string) => a.items.filter((i) => i.key === key && i.status === 'Unclear' && !superseded.has(i.id));
  const describe = (list: Item[]) => list.map((i) => i.label).join('; ');
  const push = (c: Omit<Change, 'id' | 'replyId' | 'status'>) => {
    changes.push({ ...c, id: newId('c'), replyId, status: 'pending' });
    c.supersedes.forEach((x) => superseded.add(x));
  };
  const beforeText = (key: string) => {
    const now = a.items.filter((i) => i.key === key || (key === 'functionality.features' && i.kind === 'feature') || (key === 'scope.deliverable' && i.kind === 'deliverable'));
    return now.length ? describe(now) : 'Missing';
  };
  let n = 0;
  const make = (key: string, label: string, ev: Evidence, ok: boolean, reason: string, extra: Partial<Item> = {}): Item => {
    const old = a.items.find((i) => i.key === key);
    const category = findDecision(key)?.category ?? old?.category ?? classify(label).category;
    return { id: `${replyId}:${key}:${n++}`, key, kind: old?.kind && old.kind !== 'vague' ? old.kind : 'other', label, category, status: ok ? 'Confirmed' : 'Unclear', evidence: ev, also: [], reason, classification: classify(label, category), ...extra };
  };

  const byOption = (q: Question, letter: string, ans: Answer) => {
    const o = q.options.find((x) => x.letter === letter);
    const ev = at(reply, ans.start, ans.end, reply.slice(ans.start, ans.end), replyId);
    if (!o) { unread.push(`“${ev.quote}”: question ${q.number} has no option ${letter}.`); return; }
    const reason = `The client chose option ${letter}: “${o.text}”.`;
    const col = q.collisionId ? a.collisions.find((c) => c.id === q.collisionId) : undefined;
    if (col?.type === 'contradiction') {
      push({ type: 'contradiction', title: col.title, before: `${col.a.label} / ${col.b.label}`, after: o.label, quote: ev.quote, items: [], supersedes: o.supersedes ?? [], resolvesCollision: col.id });
      return;
    }
    if (col) {
      const it = o.supersedes?.length && o.label === 'Online payment' ? { ...make('feature:online-payment', 'Online payment', ev, true, reason), kind: 'feature' as const } : make(`priority:${col.id}`, o.label, ev, o.status !== 'Unclear', reason, { category: col.category });
      push({ type: 'answers', title: col.title, before: 'Priority not stated', after: o.label, quote: ev.quote, items: [it], supersedes: o.supersedes ?? [], resolvesCollision: col.id });
      return;
    }
    const ok = o.status !== 'Unclear';
    let made: Item[] = [];
    if (q.key === 'scope.deliverable' || q.key === 'functionality.features') {
      const kind = q.key === 'scope.deliverable' ? 'deliverable' : 'feature';
      if (ok && !/^Information only/.test(o.label)) made = extract(o.label).items.filter((i) => i.kind === kind).map((i) => ({ ...i, id: `${replyId}:${i.key}:${n++}`, evidence: ev, status: 'Confirmed', reason }));
    }
    if (o.parts) made = o.parts.map((p) => make(q.key, p.label, ev, true, reason, { kind: 'responsibility', owner: p.owner, covers: p.covers }));
    if (!made.length) made = [make(q.key, o.label, ev, ok, reason, {
      ...(o.excluded ? { excluded: true } : {}), ...(o.owner ? { owner: o.owner, kind: 'responsibility' as const } : {}), ...(o.covers ? { covers: o.covers } : {}), ...(o.value ? { value: o.value } : {}),
    })];
    push({ type: 'answers', title: findDecision(q.key)?.label ?? a.items.find((i) => i.key === q.key)?.label ?? 'Open point', before: beforeText(q.key), after: o.label, quote: ev.quote, items: made, supersedes: open(q.key).map((i) => i.id) });
  };

  const byText = (q: Question, ans: Answer) => {
    const text = ans.text;
    const ev = at(reply, ans.start, ans.end, tidy(text), replyId);
    if (!ev.quote) { unread.push(`Question ${q.number} has no answer after it.`); return; }
    const col = q.collisionId ? a.collisions.find((c) => c.id === q.collisionId) : undefined;
    const key = col?.type === 'contradiction' ? a.items.find((i) => i.id === col.itemIds[0])!.key : q.key;
    const found = extract(text, { source: 'reply', replyId, focus: key, idPrefix: `${replyId}:${n++}:` }).items.map((i) => shift(i, ans.start));
    const d = findDecision(key);
    const relevant = found.filter((i) => i.key === key || (key === 'functionality.features' && i.kind === 'feature') || (key === 'scope.deliverable' && i.kind === 'deliverable'));
    const others = found.filter((i) => !relevant.includes(i) && ['feature', 'deliverable', 'date', 'budget', 'responsibility'].includes(i.kind) && !key.startsWith('detail:') && !key.startsWith('clause:') && !key.startsWith('feature:') && !key.startsWith('done.') && !key.startsWith('responsibility'));
    if (!relevant.length && others.length && !DUNNO.test(plain(text))) {
      unread.push(`“${ev.quote}” does not look like an answer to question ${q.number} (${d?.label ?? 'open point'}).`);
      others.forEach(free);
      return;
    }
    let made = relevant;
    if (!made.length) {
      const unsure = DUNNO.test(plain(text)), loose = found.find((i) => i.kind === 'vague');
      const ok = !unsure && !loose && !d?.needs;
      const why = unsure ? 'The reply does not settle this.' : loose ? `“${loose.evidence.quote}” can still be read in more than one way.` : d?.needs ? `The reply gives no ${d.needs === 'date' ? 'date or length of time' : d.needs === 'money' ? 'amount' : 'number'}.` : 'The client answered in their own words.';
      const owner = key.startsWith('responsibility') ? (/\b(?:we|us|our|i|me|my|client)\b/i.test(text) && !/\byou\b/i.test(text) ? 'Client' as const : /\b(?:you|builder)\b/i.test(text) && !/\b(?:we|us|i)\b/i.test(text) ? 'Builder' as const : 'Unassigned' as const) : undefined;
      const cov = key === 'responsibility.content' ? ['text', 'images'] : key === 'responsibility.approver' ? ['approval'] : key === 'responsibility.hosting' ? ['hosting'] : undefined;
      const settled = key === 'responsibility.approver' || !owner || owner !== 'Unassigned';
      made = [make(key, ev.quote, ev, ok && settled, ok && !settled ? 'The reply does not say which side is responsible.' : why, owner ? { owner, covers: cov, kind: 'responsibility' } : {})];
    }
    const solid = made.some((i) => i.status === 'Confirmed');
    push({
      type: col ? 'contradiction' : 'answers', title: col?.title ?? d?.label ?? a.items.find((i) => i.key === key)?.label ?? 'Open point', before: col ? `${col.a.label} / ${col.b.label}` : beforeText(key), after: describe(made) + (solid ? '' : ' (still unclear)'), quote: ev.quote,
      items: made, supersedes: col?.type === 'contradiction' ? (solid ? col.itemIds : []) : open(key).map((i) => i.id), ...(col && solid ? { resolvesCollision: col.id } : {}),
    });
    for (const i of others) free(i);
  };

  const free = (i: Item) => {
    const same = a.items.filter((x) => x.key === i.key && !superseded.has(x.id));
    const one = (type: Change['type'], title: string, sup: Item[]) => push({ type, title, before: sup.length ? describe(sup) : same.length ? describe(same) : 'Not in the request', after: i.label + (i.status === 'Unclear' ? ' (needs review)' : ''), quote: i.evidence.quote, items: [i], supersedes: sup.map((x) => x.id) });
    if (i.kind === 'vague') {
      if (a.decisions[i.key] === 'Missing') one('answers', findDecision(i.key)!.label, []);
      else unread.push(`“${i.evidence.quote}” is still open to interpretation, so it settles nothing yet.`);
      return;
    }
    const valueId = (x: Item) => JSON.stringify(x.value && ('id' in x.value ? x.value.id : x.value.type === 'count' ? x.value.n : x.value.days));
    if (i.value && i.status === 'Confirmed') {
      const old = same.filter((x) => x.value && x.status === 'Confirmed');
      if (old.some((x) => valueId(x) === valueId(i))) { unread.push(`“${i.evidence.quote}” repeats what is already confirmed.`); return; }
      if (old.length && i.key !== 'timeline.milestone') { one('contradiction', `${findDecision(i.key)?.label ?? 'Value'} changes`, old); return; }
      one('answers', findDecision(i.key)?.label ?? i.label, open(i.key)); return;
    }
    if (i.kind === 'feature' || i.kind === 'deliverable' || i.kind === 'constraint') {
      const flip = same.filter((x) => !!x.excluded !== !!i.excluded);
      if (flip.length) { one('contradiction', `${flip[0].label} changes`, flip); return; }
      if (i.kind === 'deliverable' && same.some((x) => x.status === 'Confirmed')) return;
      if (same.some((x) => x.status === 'Confirmed' && x.label === i.label)) { unread.push(`“${i.evidence.quote}” is already confirmed.`); return; }
      if (same.length && i.status === 'Confirmed') { one('answers', i.label, open(i.key)); return; }
      const slot = i.kind === 'feature' ? 'functionality.features' : 'scope.deliverable';
      if (i.excluded || a.decisions[slot] === 'Missing' || (a.decisions[slot] === 'Unclear' && open(slot).length)) { one('answers', i.excluded ? 'Ruled out' : findDecision(slot)!.label, i.status === 'Confirmed' && !i.excluded ? open(slot) : []); return; }
      one('new-scope', `New: ${i.label.toLowerCase()}`, []); return;
    }
    if (i.kind === 'responsibility' && i.status === 'Confirmed') {
      const clash = same.filter((x) => x.status === 'Confirmed' && x.owner !== i.owner && x.covers?.some((c) => i.covers?.includes(c)));
      one(clash.length ? 'contradiction' : 'answers', findDecision(i.key)?.label ?? i.label, clash.length ? clash : open(i.key)); return;
    }
    if (i.kind === 'design' && i.label.startsWith('Colours')) {
      const old = same.filter((x) => x.status === 'Confirmed' && x.label.startsWith('Colours') && x.label.toLowerCase() !== i.label.toLowerCase());
      if (old.length) { one('contradiction', 'Colours change', old); return; }
    }
    if (i.kind === 'other') { one('new-scope', 'New request, not recognised by a rule', []); return; }
    if (same.some((x) => x.label.toLowerCase() === i.label.toLowerCase() && x.status === i.status)) { unread.push(`“${i.evidence.quote}” is already recorded.`); return; }
    one('answers', findDecision(i.key)?.label ?? i.label, i.status === 'Confirmed' ? open(i.key) : []);
  };

  for (const ans of answers) {
    const q = a.questions.find((x) => x.number === ans.number)!;
    if (ans.letter) byOption(q, ans.letter, ans); else byText(q, ans);
  }
  for (const r of rest) {
    const found = extract(r.text, { source: 'reply', replyId, idPrefix: `${replyId}:${n++}:` }).items.map((i) => shift(i, r.start));
    if (!found.length && /[a-z]{3}/i.test(r.text)) unread.push(`Nothing recognised in: “${tidy(r.text).slice(0, 120)}”`);
    found.forEach(free);
  }
  return { changes, unread };
}

export function addReply(session: Session, text: string, now = new Date().toISOString()): Session {
  const id = `r${session.replies.length + 1}`;
  const numbered = syncNumbers(session);
  const { changes, unread } = proposeChanges(numbered, analyse(numbered), text, id);
  return { ...numbered, updatedAt: now, replies: [...session.replies, { id, text, at: now, unread }], changes: [...session.changes, ...changes] };
}

export function decide(session: Session, changeId: string, status: Change['status'], now = new Date().toISOString()): Session {
  return syncNumbers({ ...session, updatedAt: now, changes: session.changes.map((c) => (c.id === changeId ? { ...c, status, decidedAt: status === 'pending' ? undefined : now } : c)) });
}
