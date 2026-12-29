import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyseText } from '../src/engine/analyse';
import { model, saysYes, yesNo } from '../src/engine/classify';
import { SAMPLES } from '../src/engine/samples';
import { secondLook } from '../src/engine/secondlook';
import { evaluate, evaluateYesNo, isTest, parseDataset, predictor } from '../src/engine/train';

const rows = parseDataset(readFileSync('data/requirements.txt', 'utf8')), held = rows.filter(isTest);

describe('dataset', () => {
  it('every sentence line is read and none is repeated', () => {
    const lines = readFileSync('data/requirements.txt', 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
    expect(rows).toHaveLength(lines.length); expect(new Set(rows.map((r) => r.text.toLowerCase())).size).toBe(rows.length);
  });
  it('no request is in both training and test data', () => {
    const train = new Set(rows.filter((r) => !isTest(r)).map((r) => r.request)); expect(held.some((r) => train.has(r.request))).toBe(false);
  });
  it('the shipped models were trained on this file', () => { for (const m of [model, yesNo.requirement, yesNo.vague]) expect(m.meta).toMatchObject({ synthetic: true, trainSentences: rows.length - held.length, testSentences: held.length }); });
});

describe('models on unseen requests', () => {
  it('scores are worked out correctly for a known answer', () => {
    const r = [true, true, false, false].map((vague, i) => ({ request: 0, category: 'Scope' as const, vague, text: String(i) }));
    expect(evaluateYesNo(r, 'vague', (t) => t === '0' || t === '2')).toMatchObject({ precision: 0.5, recall: 0.5, f1: 0.5, macroF1: 0.5 });
  });
  it('each model does better than always giving one answer', () => {
    expect(evaluate(held, predictor(model)).macroF1).toBeGreaterThan(evaluate(held, () => 'Functionality').macroF1 + 0.3);
    for (const t of ['requirement', 'vague'] as const) expect(evaluateYesNo(held, t, (x) => saysYes(t, x)).macroF1).toBeGreaterThan(evaluateYesNo(held, t, () => true).macroF1 + 0.1);
  });
});

describe('second look', () => {
  it('quotes the request exactly and never repeats what the rules found', () => {
    for (const s of SAMPLES) { const a = analyseText(s.text); for (const g of secondLook(a)) { expect(s.text.slice(g.start, g.end)).toBe(g.quote); if (g.kind === 'requirement') expect(a.items.some((i) => i.evidence.start < g.end && i.evidence.end > g.start)).toBe(false); } }
  });
  it('leaves the analysis alone', () => { const a = analyseText('Members check in by scanning a code at the door.'), before = JSON.stringify(a); expect(secondLook(a)[0]?.kind).toBe('requirement'); expect(JSON.stringify(a)).toBe(before); });
  it('stays quiet for an empty text and small talk', () => { expect(secondLook(analyseText(''))).toEqual([]); expect(secondLook(analyseText('Thank you for your quick answer.'))).toEqual([]); });
});
