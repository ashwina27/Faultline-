import { describe, expect, it } from 'vitest';
import { analyse, newSession, syncNumbers } from '../src/engine/analyse';
import { addReply, decide } from '../src/engine/replies';
import { shortestPath } from '../src/engine/path';
import { changeNote, creep, money } from '../src/engine/creep';
import { PREFIX, decodeSheet, encodeSheet, replyText, toSheet } from '../src/engine/link';
import { compareVersions } from '../src/engine/compare';
import { reviewSheet } from '../src/engine/sheet';
import { SAMPLES } from '../src/engine/samples';
import { hi } from '../src/i18n/hi';
import { translate } from '../src/i18n';
import { readSession } from '../src/state/store';
import type { Session } from '../src/engine/types';

const same = (s: string, v?: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => String(v?.[k] ?? m));
const start = (t: string) => syncNumbers(newSession(t));
const approveAll = (s: Session) => s.changes.reduce((x, c) => decide(x, c.id, 'approved'), s);
const HOSTILE = 'We need a website </script><script>alert(1)</script> with a contact form <img src=x onerror=alert(1)>.';

describe('Shortest Path to Start', () => {
  it('reaches ready for every sample, using each question once, and leaves the session alone', () => {
    for (const { text } of SAMPLES) {
      const s = start(text), before = JSON.stringify(s), p = shortestPath(s);
      expect(p.ready).toBe(true); expect(new Set(p.steps.map((x) => x.number)).size).toBe(p.steps.length); expect(JSON.stringify(s)).toBe(before);
      expect(p.steps.length === 0).toBe(analyse(s).gate.ready);
    }
  });
  it('starts at the score the engine gives and ends higher', () => { const s = start(SAMPLES[0].text), p = shortestPath(s); expect(p.start).toBe(analyse(s).completeness.total); expect(p.steps.at(-1)!.total).toBeGreaterThan(p.start); });
});

describe('Scope Creep Meter', () => {
  const base = approveAll(addReply(start('We need a website with a contact form.'), 'We also want a photo gallery.'));
  it('lists only later additions, and adds up the user’s own numbers', () => {
    const c = creep(base); expect(c.rows).toHaveLength(1); expect(c.hours).toBe(0); expect(c.unpriced).toBe(1);
    const priced = creep({ ...base, meter: { rate: 500, currency: '₹', hours: { [c.rows[0].id]: 2.5 } } }); expect(priced.hours).toBe(2.5); expect(priced.cost).toBe(1250); expect(priced.unpriced).toBe(0);
    expect(creep(start('We need a blog.')).rows).toEqual([]);
  });
  it('drops rejected changes', () => expect(creep(decide(base, base.changes[0].id, 'rejected')).rows).toEqual([]));
  it('the change note quotes the client and invents no price', () => {
    const note = changeNote(base, same); expect(note).toContain(`“${base.changes[0].quote}”`); expect(note).toContain('to be confirmed'); expect(note).not.toMatch(/[₹$€£]|Extra (time|cost)/);
  });
  it('writes rupees in the Indian style', () => expect(money(125000, '₹')).toBe('₹1,25,000'));
});

describe('client answer link', () => {
  it('survives the round trip and its reply is read by Answer-by-Number', async () => {
    for (const { text } of SAMPLES) {
      const s = start(text), a = analyse(s); if (!a.questions.length) continue;
      const sheet = toSheet(a.questions, 'friendly', 'Café 🎂', 'hi'), back = await decodeSheet(await encodeSheet(sheet)); expect(back).toEqual(sheet);
      const q = a.questions[0], reply = replyText(back!, { [q.number]: { letter: q.options[0].letter } }); expect(reply).toBe(`${q.number}${q.options[0].letter}`);
      const next = addReply(s, reply); expect(next.changes.length).toBeGreaterThan(0); expect(next.replies[0].unread).toEqual([]);
    }
  });
  it('refuses damaged, foreign and oversized links', async () => {
    const good = await encodeSheet(toSheet(analyse(start('Build a modern website quickly.')).questions, 'formal', '', 'en'));
    for (const bad of ['', PREFIX, `${PREFIX}%%%`, good.slice(0, -12), good.slice(PREFIX.length), PREFIX + 'A'.repeat(30000)]) expect(await decodeSheet(bad), bad.slice(0, 30)).toBeNull();
    for (const q of [[[1, 'x', [['Z', 'y']], 0]], [[0, 'x', [], 0]], [[1, 5, [], 0]], [[1, 'x', [], 0], [1, 'x', [], 0]], []]) {
      const raw = await new Response(new Blob([JSON.stringify([1, '', 'en', q])]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
      expect(await decodeSheet(PREFIX + Buffer.from(raw).toString('base64url')), JSON.stringify(q)).toBeNull();
    }
  });
  it('a typed answer stays on one line', () => { const s = toSheet(analyse(start('Build a website.')).questions, 'friendly', '', 'en'), n = s.questions[0].n; expect(replyText(s, { [n]: { text: 'one\n 2B two' } })).toBe(`${n}: one 2B two`); });
});

describe('Client Review Sheet', () => {
  it('escapes everything the client or the user wrote and allows no network', () => {
    const s = start(HOSTILE), a = analyse(s), html = reviewSheet(toSheet(a.questions, 'friendly', '"><script>alert(2)</script>', 'en'), a, same);
    expect(html.match(/<script/g)).toHaveLength(1); expect(html).not.toMatch(/<img/); expect(html).toContain("default-src 'none'"); expect(html).not.toMatch(/(?:src|href)="?https?:/);
    for (const q of a.questions.slice(0, 3)) expect(html).toContain(`data-n="${q.number}"`);
  });
});

describe('Client Review Sheet in both languages', () => {
  it('offers the same numbers and letters, and its reply is read back', () => {
    for (const { text } of SAMPLES) {
      const s = start(text), a = analyse(s), values = (lang: 'en' | 'hi', tr: typeof same) => [...reviewSheet(toSheet(a.questions, 'friendly', '', lang), a, tr).matchAll(/data-n="(\d+)"|value="([A-G])"/g)].map((m) => m[1] ?? m[2]);
      const en = values('en', same), inHindi = values('hi', (x, v) => translate(hi, x, v)); expect(inHindi).toEqual(en);
      if (a.questions.length) { const next = addReply(s, `${en[0]}${en[1]}`); expect(next.replies[0].unread).toEqual([]); expect(next.changes.length).toBeGreaterThan(0); }
    }
  });
});

describe('what an answer link carries', () => {
  it('holds the questions but not the rest of the request', async () => {
    const s = start('We need a website with a contact form. My private number is 555 0199. Please launch soon.'), back = await decodeSheet(await encodeSheet(toSheet(analyse(s).questions, 'friendly', 'Shop', 'en')));
    expect(JSON.stringify(back)).not.toContain('555 0199'); expect(Object.keys(back!).sort()).toEqual(['lang', 'questions', 'title']);
  });
});

describe('Version Compare', () => {
  const a = analyse(start('We need a website with a contact form.')), b = analyse(start('We need a website with a photo gallery. Please launch by 10 June 2027.'));
  it('finds nothing between equal versions', () => expect(compareVersions(a, a).differences).toEqual([]));
  it('reports what was added, removed and settled, and mirrors when swapped', () => {
    const kinds = (x: typeof a, y: typeof a) => Object.fromEntries(compareVersions(x, y).differences.map((d) => [d.key, d.kind])), f = kinds(a, b), r = kinds(b, a);
    expect(f['feature:gallery']).toBe('added'); expect(f['feature:contact-form']).toBe('removed'); expect(f['timeline.deadline']).toBe('status');
    expect(r['feature:gallery']).toBe('removed'); expect(r['feature:contact-form']).toBe('added'); expect(Object.keys(r).sort()).toEqual(Object.keys(f).sort());
  });
});

describe('saved work', () => {
  it('keeps a good meter and earlier version, and drops damaged ones', () => {
    const s = { ...start('We need a blog.'), previous: 'We need a site.', meter: { rate: 10, currency: '$', hours: { a: 2 } } }, copy = JSON.parse(JSON.stringify(s));
    expect(readSession(copy)).toMatchObject({ previous: s.previous, meter: s.meter });
    const bad = readSession({ ...copy, previous: 7, meter: { rate: 'x', currency: '<b>', hours: 3 } }); expect(bad).not.toBeNull(); expect(typeof (bad!.previous ?? '')).toBe('string');
    const m = bad!.meter; if (m) { expect(typeof m.rate).toBe('number'); expect(['₹', '$', '€', '£']).toContain(m.currency); expect(typeof m.hours).toBe('object'); }
  });
});
