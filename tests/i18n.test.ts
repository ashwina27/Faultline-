import { describe, expect, it } from 'vitest';
import { hi } from '../src/i18n/hi';
import { translate } from '../src/i18n';
import type { Translate } from '../src/i18n';
import { analyse, newSession, syncNumbers } from '../src/engine/analyse';
import { messageText } from '../src/engine/questions';
import { BAKERY, SAMPLES } from '../src/engine/samples';
import { SCENARIOS } from '../src/engine/scorecard';
import { catalogStrings, engineStrings, interfaceStrings } from './strings';

const tr: Translate = (s, vars) => translate(hi, s, vars);
const DEVANAGARI = /[\u0900-\u097F]/;
/** Words that stay in Latin letters in Hindi too: names, formats and an example the user types over. */
const LATIN = new Set(['Markdown', 'JSON', 'F1', 'We will build a website with…']);
const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('Hindi', () => {
  it('has a line for every phrase in the interface and the catalog', () => {
    expect([...interfaceStrings(), ...catalogStrings()].filter((s) => !Object.hasOwn(hi.words, s))).toEqual([]);
  });
  it('is written in Devanagari and keeps every placeholder', () => {
    for (const [en, text] of Object.entries(hi.words)) { if (!LATIN.has(en)) expect(text, en).toMatch(DEVANAGARI); expect(slots(text), en).toEqual(slots(en)); }
  });
  it('translates every sentence the engine writes, apart from the client’s own words', () => {
    /* Points and duties lifted from the request are the client's words. They stay as they were written. */
    const requests = [...SAMPLES.map((s) => s.text), ...SCENARIOS.map((s) => s.request), BAKERY.request, ...BAKERY.replies.map((r) => r.text)].join('\n').toLowerCase();
    const left = engineStrings().filter((s) => !DEVANAGARI.test(tr(s)) && !LATIN.has(s) && /[a-z]{3}/.test(s) && !requests.includes(s.toLowerCase().replace(/^[^:]+: /, '')));
    expect(left).toEqual([]);
  });
  it('never changes a quote', () => {
    const quotes = (s: string) => [...s.matchAll(/“([^“”]*)”/g)].map((m) => m[1]);
    for (const s of engineStrings()) if (/^(You wrote|The request states|You mentioned|We noticed|It conflicts)/.test(s)) expect(quotes(tr(s)), s).toEqual(quotes(s));
  });
  it('an unknown phrase falls back to the original', () => expect(tr('Zebra crossing 42')).toBe('Zebra crossing 42'));
  it('the client message has the same numbers and letters in both languages', () => {
    for (const { text } of SAMPLES) {
      const qs = analyse(syncNumbers(newSession(text))).questions, keys = (m: string) => m.match(/^\s*(?:\d+\.|[A-G]\))/gm);
      const a = messageText(qs, 'friendly', (s) => s), b = messageText(qs, 'friendly', tr);
      expect(keys(b)).toEqual(keys(a)); if (qs.length) expect(b).toMatch(DEVANAGARI);
    }
  });
});
