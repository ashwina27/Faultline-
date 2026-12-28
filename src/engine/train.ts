/** TF-IDF + softmax logistic regression, trained with full-batch gradient descent. No dependencies. */
import type { Category } from './types';
import { CATEGORIES } from './types';
import { probabilities, tokens, vectorise } from './classify';
import type { Model } from './classify';

export interface Row { request: number; category: Category; text: string }
const CODE: Record<string, Category> = { S: 'Scope', F: 'Functionality', T: 'Timeline', C: 'Content', D: 'Design', B: 'Budget', R: 'Responsibility' };

export function parseDataset(raw: string): Row[] {
  const rows: Row[] = [];
  let request = 0, open = false;
  for (const line of raw.split(/\r?\n/)) {
    if (line.startsWith('#')) continue;
    const m = /^([SFTCDBR]) (.+)$/.exec(line.trim());
    if (!m) { if (open) { request++; open = false; } continue; }
    open = true;
    rows.push({ request, category: CODE[m[1]], text: m[2] });
  }
  return rows;
}
/** Every fourth request is held out. Splitting by whole request keeps related sentences together. */
export const isTest = (r: Row) => r.request % 4 === 3;

export function train(rows: Row[], { epochs = 400, rate = 4, l2 = 0.0008, minDf = 1 } = {}): Model {
  const df = new Map<string, number>();
  for (const r of rows) for (const t of new Set(tokens(r.text))) df.set(t, (df.get(t) ?? 0) + 1);
  const vocab = [...df].filter(([w, n]) => n >= (w.includes(' ') ? Math.max(2, minDf) : minDf)).map(([w]) => w).sort();
  const idf = vocab.map((w) => Math.log((1 + rows.length) / (1 + df.get(w)!)) + 1);
  const m: Model = { labels: [...CATEGORIES], vocab, idf, weights: CATEGORIES.map(() => new Array(vocab.length).fill(0)), bias: CATEGORIES.map(() => 0), meta: {} };
  const index = new Map(vocab.map((w, i) => [w, i]));
  const xs = rows.map((r) => [...vectorise(m, index, r.text)]), ys = rows.map((r) => CATEGORIES.indexOf(r.category));
  for (let e = 0; e < epochs; e++) {
    const gw = m.weights.map((w) => w.map((v) => v * l2)), gb = m.bias.map(() => 0);
    xs.forEach((x, n) => {
      const z = m.bias.map((b, k) => x.reduce((s, [i, v]) => s + m.weights[k][i] * v, b));
      const max = Math.max(...z), ex = z.map((q) => Math.exp(q - max)), sum = ex.reduce((a, b) => a + b, 0);
      ex.forEach((q, k) => { const d = (q / sum - (k === ys[n] ? 1 : 0)) / rows.length; gb[k] += d; for (const [i, v] of x) gw[k][i] += d * v; });
    });
    m.weights.forEach((w, k) => { for (let i = 0; i < w.length; i++) w[i] -= rate * gw[k][i]; m.bias[k] -= rate * gb[k]; });
  }
  return m;
}

export interface Metrics { n: number; accuracy: number; macroF1: number; perClass: { category: Category; precision: number; recall: number; f1: number; support: number }[] }
export function evaluate(rows: Row[], predict: (text: string) => Category | null): Metrics {
  const pairs = rows.map((r) => [r.category, predict(r.text)] as const);
  const perClass = CATEGORIES.map((category) => {
    const tp = pairs.filter(([y, p]) => y === category && p === category).length, fp = pairs.filter(([y, p]) => y !== category && p === category).length, support = pairs.filter(([y]) => y === category).length;
    const precision = tp + fp ? tp / (tp + fp) : 0, recall = support ? tp / support : 0;
    return { category, precision, recall, f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0, support };
  });
  return { n: rows.length, accuracy: pairs.filter(([y, p]) => y === p).length / (rows.length || 1), macroF1: perClass.reduce((s, c) => s + c.f1, 0) / perClass.length, perClass };
}
export const predictor = (m: Model) => { const index = new Map(m.vocab.map((w, i) => [w, i])); return (t: string) => { const p = probabilities(m, index, t); return m.labels[p.indexOf(Math.max(...p))] as Category; }; };

/** Agreement between two labellers on the same sentences, for the team's own dataset. */
export function cohensKappa(a: string[], b: string[]): number {
  const n = a.length; if (!n || n !== b.length) return NaN;
  const po = a.filter((x, i) => x === b[i]).length / n;
  const pe = [...new Set([...a, ...b])].reduce((s, k) => s + (a.filter((x) => x === k).length / n) * (b.filter((x) => x === k).length / n), 0);
  return pe === 1 ? 1 : (po - pe) / (1 - pe);
}
