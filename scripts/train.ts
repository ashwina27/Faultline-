/** npm run train: trains the three models on data/requirements.txt and writes them to src/data. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Model } from '../src/engine/classify';

/* classify.ts imports the model files, so a first run needs something to import. */
for (const f of ['model', 'model-requirement', 'model-vague']) if (!existsSync(`src/data/${f}.json`)) writeFileSync(`src/data/${f}.json`, '{"labels":[],"vocab":[],"idf":[],"weights":[],"bias":[],"meta":{}}');
const { probabilities, ruleCategory, tokens } = await import('../src/engine/classify');
const { evaluate, evaluateYesNo, isTest, parseDataset, predictor, train } = await import('../src/engine/train');
const { extract } = await import('../src/engine/extract');

const rows = parseDataset(readFileSync('data/requirements.txt', 'utf8'));
const fit = rows.filter((r) => !isTest(r)), held = rows.filter(isTest);
const round = (n: number) => Math.round(n * 1e3) / 1e3, count = (r: typeof rows) => new Set(r.map((x) => x.request)).size;
const save = (name: string, m: Model, extra = {}) => {
  m.idf = m.idf.map(round); m.weights = m.weights.map((w) => w.map(round)); m.bias = m.bias.map(round);
  m.meta = { dataset: 'data/requirements.txt', synthetic: true, trainSentences: fit.length, testSentences: held.length, trainRequests: count(fit), testRequests: count(held), vocabulary: m.vocab.length, ...extra };
  writeFileSync(`src/data/${name}.json`, JSON.stringify(m)); return m;
};
/* A sentence with no known word gets 0, as it does in the app. */
const chance = (m: Model) => { const index = new Map(m.vocab.map((w, i) => [w, i])); return (t: string) => (tokens(t).some((w) => index.has(w)) ? probabilities(m, index, t)[1] : 0); };

/** Picks the cut-off by cross-validation inside the training requests. The held-out requests play no part. */
function threshold(task: 'requirement' | 'vague'): number {
  const ids = [...new Set(fit.map((r) => r.request))], fold = new Map(ids.map((id, i) => [id, i % 4])), seen: { p: number; row: (typeof fit)[number] }[] = [];
  for (let k = 0; k < 4; k++) { const p = chance(train(fit.filter((r) => fold.get(r.request) !== k), task)); for (const row of fit) if (fold.get(row.request) === k) seen.push({ p: p(row.text), row }); }
  let best = 0.5, top = -1;
  for (let t = 0.2; t <= 0.8; t += 0.05) { const by = new Map(seen.map((s) => [s.row.text, s.p])), f = evaluateYesNo(fit, task, (x) => by.get(x)! >= t).macroF1; if (f > top + 1e-9) { top = f; best = t; } }
  return round(best);
}

console.log({ sentences: rows.length, requests: count(rows), training: fit.length, heldOut: held.length });
const category = save('model', train(fit));
const show = (name: string, e: ReturnType<typeof evaluate>) => { console.log(`${name}: accuracy ${e.accuracy.toFixed(3)}, macro-F1 ${e.macroF1.toFixed(3)} on ${e.n} unseen sentences`); for (const c of e.perClass) console.log(`  ${c.category.padEnd(15)} P ${c.precision.toFixed(2)}  R ${c.recall.toFixed(2)}  F1 ${c.f1.toFixed(2)}  n ${c.support}`); };
show('Category model', evaluate(held, predictor(category)));
show('Category keyword rules', evaluate(held, ruleCategory));
const rules = { requirement: (t: string) => extract(t).items.length > 0, vague: (t: string) => extract(t).vague.length > 0 };
for (const task of ['requirement', 'vague'] as const) {
  const cut = threshold(task), m = save(`model-${task}`, train(fit, task), { threshold: cut }), p = chance(m);
  for (const [name, e] of [[`${task} model (cut-off ${cut})`, evaluateYesNo(held, task, (t) => p(t) >= cut)], [`${task} rules in the app`, evaluateYesNo(held, task, rules[task])], [`${task} rules or model`, evaluateYesNo(held, task, (t) => rules[task](t) || p(t) >= cut)], [`${task} always yes`, evaluateYesNo(held, task, () => true)]] as const) console.log(`${name}: P ${e.precision.toFixed(3)}  R ${e.recall.toFixed(3)}  F1 ${e.f1.toFixed(3)}  macro-F1 ${e.macroF1.toFixed(3)}  (${e.positives} of ${e.n} are yes)`);
}
