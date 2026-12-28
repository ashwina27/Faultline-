import { describe, expect, it } from 'vitest';
import { analyse, analyseText, newSession, syncNumbers } from '../src/engine/analyse';
import { extract, parseDate } from '../src/engine/extract';
import { verify } from '../src/engine/evidence';
import { score, level } from '../src/engine/risk';
import { WEIGHTS, defaultGate } from '../src/engine/readiness';
import { addReply, decide, parseNumbered } from '../src/engine/replies';
import { guard } from '../src/engine/guard';
import { ledger } from '../src/engine/ledger';
import { buildBrief, compile, toJson, toMarkdown, toText } from '../src/engine/brief';
import { TBC, doneTest } from '../src/engine/acceptance';
import { messageText } from '../src/engine/questions';
import { classify, model } from '../src/engine/classify';
import { cohensKappa } from '../src/engine/train';
import { SAMPLES, BAKERY } from '../src/engine/samples';
import { SCENARIOS, WORKFLOWS, runScenario } from '../src/engine/scorecard';

const CLEAR = SAMPLES.find((s) => s.id === 'clear')!.text;
const find = (t: string, key: string) => extract(t).items.filter((i) => i.key === key);

describe('evidence', () => {
  it('every quote in every sample and scenario is an exact slice of the request', () => {
    for (const text of [...SAMPLES.map((s) => s.text), ...SCENARIOS.map((s) => s.request)]) {
      const a = analyseText(text);
      for (const r of a.requirements) {
        if (r.status === 'Confirmed') expect(r.evidence).not.toBeNull();
        if (r.status === 'Missing') expect(r.evidence).toBeNull();
        if (r.evidence) expect(verify(text, r.evidence)).toBe(true);
      }
      for (const v of a.vague) expect(text.slice(v.start, v.end)).toBe(v.quote);
    }
  });
  it('keeps offsets right with emoji, curly quotes and accents', () => {
    const t = '🎂🎂 Olá! We don’t need a blog — but we need a “photo gallery” for our café.';
    const g = find(t, 'feature:gallery')[0];
    expect(t.slice(g.evidence.start, g.evidence.end)).toBe('photo gallery');
    expect(find(t, 'feature:blog')[0].excluded).toBe(true);
  });
});

describe('input edge cases', () => {
  it('empty, spaces and symbols give no items and never crash', () => {
    for (const t of ['', '   \n\t ', '!!! ??? ...', '1234', '🙂']) { const a = analyseText(t); expect(a.items).toHaveLength(0); expect(a.gate.ready).toBe(false); expect(a.completeness.total).toBe(0); }
  });
  it('long requests finish quickly', () => {
    const long = Array.from({ length: 300 }, (_, i) => `We need a website with a contact form and item ${i}.`).join(' ');
    const t = performance.now(); const a = analyseText(long);
    expect(performance.now() - t).toBeLessThan(3000);
    expect(a.items.filter((i) => i.key === 'feature:contact-form')).toHaveLength(1);
  });
  it('repeated requirements merge and keep every quote', () => {
    const f = find('We need a contact form. Please add a contact form. The contact form matters.', 'feature:contact-form');
    expect(f).toHaveLength(1); expect(f[0].also).toHaveLength(2);
  });
  it('HTML stays inert text', () => {
    const t = 'We need a website <img src=x onerror=alert(1)> with a contact form<script>alert(1)</script> by 5 May.';
    const s = newSession(t), a = analyse(s);
    expect(a.decisions['timeline.deadline']).toBe('Confirmed');
    s.brief.added.push({ id: 'x', section: 'features', text: '<script>alert(2)</script>' });
    expect(toMarkdown(compile(s, a))).not.toMatch(/<script|<img/);
  });
  it('says so when the text is not English', () => { expect(analyseText('எங்களுக்கு ஒரு வலைத்தளம் வேண்டும், விரைவில் தயாராக வேண்டும்').notices).toHaveLength(1); });
});

describe('extraction', () => {
  it('reads negation by clause', () => {
    const e = extract("No blog, but we need booking. We don't want login or live chat.").items;
    const x = (k: string) => e.find((i) => i.key === k)!;
    expect(x('feature:blog').excluded).toBe(true); expect(x('feature:booking').excluded).toBeUndefined();
    expect(x('feature:login').excluded).toBe(true); expect(x('feature:chat').excluded).toBe(true);
  });
  it('does not treat “not only”, “don’t forget” or “no later than” as negation', () => {
    expect(find('Not only a gallery but also search.', 'feature:gallery')[0].excluded).toBeUndefined();
    expect(find("Don't forget the map.", 'feature:map')[0].excluded).toBeUndefined();
    expect(find('It is due no later than 5 April.', 'timeline.deadline')[0].status).toBe('Confirmed');
  });
  it('hedges and questions are never Confirmed', () => {
    for (const t of ['Maybe a blog.', 'Do we need a blog?', 'A blog would be nice.', 'We are thinking about a blog.', 'A blog if possible.']) expect(find(t, 'feature:blog')[0].status).toBe('Unclear');
    expect(find('Can you add a blog?', 'feature:blog')[0].status).toBe('Confirmed');
  });
  it('ignores dates and prices about the business', () => {
    const e = extract('We opened on 3 April 2010. Our cakes cost ₹500. We need a website.').items;
    expect(e.some((i) => i.kind === 'date' || i.kind === 'budget')).toBe(false);
  });
  it('checks that dates exist and flags ambiguous ones', () => {
    expect(parseDate('31 February')!.value).toBeNull();
    expect(parseDate('03/04/2027')!.problem).toContain('day/month');
    expect(parseDate('25/04/2027')!.value).toMatchObject({ id: '4-25' });
    expect(parseDate('March 5th, 2027')!.value).toMatchObject({ id: '3-5' });
  });
  it('approximate amounts stay Unclear', () => { expect(find('Our budget is around $500.', 'budget.amount')[0].status).toBe('Unclear'); expect(find('Our budget is $500-800.', 'budget.amount')[0].status).toBe('Confirmed'); });
  it('never assigns an owner that is not stated', () => {
    const a = analyseText('We need a website. The photos will be provided.');
    expect(a.owners.Client).toHaveLength(0); expect(a.owners.Builder).toHaveLength(0); expect(a.owners.Unassigned.length).toBeGreaterThan(0);
  });
  it('reads “set up” as a job, but only with a real object', () => {
    const r = find('You will set up the hosting.', 'responsibility.hosting')[0]; expect(r.status).toBe('Confirmed'); expect(r.label).toContain('Builder');
    expect(find('You will set up the hosting later maybe.', 'responsibility.hosting')[0]?.status).not.toBe('Confirmed');
  });
  it('splits owners between both sides', () => {
    const a = analyseText('We need a website. We will send the photos. You will write the text.');
    expect(a.owners.Client).toHaveLength(1); expect(a.owners.Builder).toHaveLength(1); expect(a.decisions['responsibility.content']).toBe('Confirmed');
  });
});

describe('scoring', () => {
  it('risk follows +2 +2 +1 with the stated levels', () => {
    const yes = ['a', 'b'];
    expect(score(true, { blocks: true, cost: true, cross: true }, yes).points).toBe(5);
    expect(score(true, { blocks: true, cost: true, cross: true }, ['a']).points).toBe(4);
    expect(score(true, { blocks: false, cost: true, cross: false }, yes).level).toBe('Medium');
    expect(score(false, { blocks: true, cost: true, cross: true }, yes).points).toBe(0);
    expect([0, 1, 2, 3, 4, 5].map(level)).toEqual(['Low', 'Low', 'Medium', 'Medium', 'High', 'High']);
  });
  it('completeness weights add to 100 and match full, half and zero marks', () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b)).toBe(100);
    for (const s of SAMPLES) { const c = analyseText(s.text).completeness; for (const x of c.categories) expect(x.earned).toBe({ Confirmed: 1, Unclear: 0.5, Missing: 0 }[x.status] * x.weight); expect(c.total).toBe(c.categories.reduce((n, x) => n + x.earned, 0)); }
    expect(analyseText(CLEAR).completeness.total).toBe(100);
  });
  it('model confidence cannot confirm anything', () => {
    const a = analyseText('We need a website. Farmers must see the rain for tomorrow before breakfast.');
    const i = a.items.find((x) => x.key.startsWith('clause:'))!;
    expect(i.status).toBe('Unclear'); expect(i.classification.model).toBeDefined();
    expect(classify('the budget is 500 dollars', 'Design').category).toBe('Design');
  });
  it('the shipped model says it was trained on synthetic text', () => expect(model.meta).toMatchObject({ synthetic: true }));
  it('kappa is 1 for full agreement and 0 for chance', () => { expect(cohensKappa(['a', 'b'], ['a', 'b'])).toBe(1); expect(cohensKappa(['a', 'a', 'b', 'b'], ['a', 'b', 'a', 'b'])).toBe(0); });
});

describe('gate and checkers', () => {
  it('agree with each other and obey the user’s rules', () => {
    const s = newSession('We need a 3-page website with a contact form.');
    let a = analyse(s); expect(a.gate.ready).toBe(false); expect(a.checkers.some((c) => c.state === 'Blocked')).toBe(true);
    s.gate = { ...defaultGate(), blockers: { 'scope.deliverable': true } };
    a = analyse(s); expect(a.gate.ready).toBe(true); expect(a.checkers.every((c) => c.state !== 'Blocked')).toBe(true);
    s.gate.minCompleteness = 90; expect(analyse(s).gate.ready).toBe(false);
  });
  it('a contradiction downgrades both sides and blocks', () => {
    const a = analyseText(CLEAR + ' Actually the site must be live by 1 March 2027.');
    expect(a.requirements.filter((r) => r.key === 'timeline.deadline').every((r) => r.status === 'Unclear')).toBe(true);
    expect(a.gate.reasons.some((r) => r.key === 'contradictions')).toBe(true);
  });
});

describe('questions and replies', () => {
  const base = () => syncNumbers(newSession('We need a website.'));
  const num = (s: ReturnType<typeof base>, k: string) => analyse(s).questions.find((q) => q.key === k)!.number;
  it('orders by risk, has both tones and lettered options', () => {
    const q = analyse(base()).questions; expect(q[0].risk.level).toBe('High');
    for (const x of q) { expect(x.options.length).toBeGreaterThan(1); expect(x.friendly).not.toBe(x.formal); expect(x.why).toBeTruthy(); }
    expect(messageText(q, 'formal')).toContain('Other: write your own answer');
  });
  it('parses the format from the brief', () => {
    const p = parseNumbered('1B, 2: 15 January', [1, 2]); expect(p.answers.map((a) => [a.number, a.letter, a.text])).toEqual([[1, 'B', ''], [2, undefined, '15 January']]);
    expect(parseNumbered('1 Other: contact form, 2) a', [1, 2]).answers).toHaveLength(2);
    expect(parseNumbered('1A, 1B', [1]).problems).toHaveLength(1);
    expect(parseNumbered('99C', [1]).problems).toHaveLength(1);
    expect(parseNumbered('I need 5 a week and 30k total', [5]).answers).toHaveLength(0);
  });
  it('nothing applies before approval, rejecting keeps it out, and approval can be undone', () => {
    let s = base(); s = addReply(s, `${num(s, 'timeline.deadline')}: 15 January`);
    expect(analyse(s).decisions['timeline.deadline']).toBe('Missing');
    const id = s.changes[0].id;
    expect(analyse(decide(s, id, 'rejected')).decisions['timeline.deadline']).toBe('Missing');
    const ok = decide(s, id, 'approved'); expect(analyse(ok).decisions['timeline.deadline']).toBe('Confirmed');
    expect(analyse(decide(ok, id, 'pending')).decisions['timeline.deadline']).toBe('Missing');
  });
  it('vague or empty answers stay Unclear', () => {
    let s = base();
    for (const t of ['soon', 'not sure', 'yes']) { const r = addReply(s, `${num(s, 'timeline.deadline')}: ${t}`); expect(analyse(decide(r, r.changes[0].id, 'approved')).decisions['timeline.deadline']).toBe('Unclear'); }
    s = addReply(s, 'hello there'); expect(s.changes).toHaveLength(0); expect(s.replies[0].unread).toHaveLength(1);
  });
  it('question numbers survive later replies', () => {
    let s = base(); const n = num(s, 'budget.amount'); s = addReply(s, `${num(s, 'scope.size')}A`); s = decide(s, s.changes[0].id, 'approved'); expect(num(s, 'budget.amount')).toBe(n);
  });
  it('answering a contradiction settles it', () => {
    let s = syncNumbers(newSession('We need a website by 10 June. It must be live by 24 May.')); const q = analyse(s).questions.find((x) => x.collisionId)!;
    s = addReply(s, `${q.number}B`); s = decide(s, s.changes[0].id, 'approved');
    const a = analyse(s); expect(a.collisions).toHaveLength(0); expect(a.items.find((i) => i.key === 'timeline.deadline')!.label).toContain('24 May');
  });
  it('every option of every question in every sample can be applied', () => {
    for (const x of SAMPLES) { const s = syncNumbers(newSession(x.text)); for (const q of analyse(s).questions) for (const o of q.options) {
      const r = addReply(s, `${q.number}${o.letter}`); expect(r.replies[0].unread, `${x.id} ${q.key} ${o.letter}`).toEqual([]); expect(r.changes).toHaveLength(1);
      const a = analyse(decide(r, r.changes[0].id, 'approved')); if (o.status !== 'Unclear') expect(a.questions.some((z) => z.key === q.key), `${x.id} ${q.key} ${o.letter}`).toBe(false);
    } }
  });
  it('the bakery story ends ready, with every step in the ledger', () => {
    let s = syncNumbers(newSession(BAKERY.request)); const totals = [analyse(s).completeness.total];
    for (const r of BAKERY.replies) { s = addReply(s, r.text); const id = s.replies.at(-1)!.id; for (const c of s.changes.filter((c) => c.replyId === id)) s = decide(s, c.id, 'approved'); totals.push(analyse(s).completeness.total); }
    expect(analyse(s).gate.ready).toBe(true); expect(totals.at(-1)!).toBeGreaterThan(totals[0]);
    const l = ledger(s); expect(l.some((e) => e.tags.includes('New scope'))).toBe(true); expect(l.some((e) => e.tags.includes('Contradiction'))).toBe(true); expect(l.filter((e) => e.type === 'Client reply')).toHaveLength(4);
  });
});

describe('brief, Done Test and guard', () => {
  it('the brief contains confirmed points only, and marks the rest', () => {
    const s = newSession('We need a modern website. Maybe a blog.'), a = analyse(s);
    const lines = buildBrief(a, s.brief).flatMap((x) => x.lines);
    expect(lines.some((l) => /blog/i.test(l.text))).toBe(false); expect(lines.filter((l) => l.state === 'tbc').every((l) => l.text.endsWith(TBC))).toBe(true);
    s.brief.added.push({ id: 'n1', section: 'features', text: 'Site map' });
    expect(toText(compile(s, a))).toContain('Site map (added by you)'); expect(() => JSON.parse(toJson(s, a))).not.toThrow();
  });
  it('acceptance criteria exist for confirmed points only', () => {
    for (const x of SAMPLES) for (const r of analyseText(x.text).requirements) if (r.status !== 'Confirmed' || r.excluded) expect(r.acceptance).toHaveLength(0);
    const s = newSession(CLEAR); expect(doneTest(analyse(s).requirements, s.done).some((g) => g.title === 'Contact form')).toBe(true);
  });
  it('the guard sorts promises', () => {
    const f = guard(analyseText(CLEAR), 'We will build a website with 8 pages and a contact form and a blog. We will write all the text.');
    const v = (p: RegExp) => f.find((x) => p.test(x.promise))?.verdict;
    expect(v(/8 pages/)).toBe('Contradicts'); expect(v(/^Contact form/)).toBe('Supported'); expect(v(/^Blog/)).toBe('Not requested'); expect(v(/write all the text/)).toBe('Contradicts');
    expect(guard(analyseText(CLEAR), '')).toHaveLength(0);
  });
});

describe('scorecard', () => {
  it('has no unsupported Confirmed points in any scenario', () => { for (const s of SCENARIOS) expect(runScenario(s).results.at(-1)!.pass).toBe(true); });
  it('passes every scenario outside the hard cases', () => { for (const s of SCENARIOS.filter((x) => x.group !== 'Hard cases')) expect(runScenario(s).results.filter((r) => !r.pass).map((r) => `${s.id} ${r.check.name}: ${r.actual}`)).toEqual([]); });
  it('passes every workflow', () => { for (const w of WORKFLOWS) expect(w.run(), w.name).toMatchObject({ pass: true }); });
});
