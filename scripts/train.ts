/** npm run train: trains the category model on data/requirements.txt and writes src/data/model.json. */
import { readFileSync, writeFileSync } from 'node:fs';
import { evaluate, isTest, parseDataset, predictor, train } from '../src/engine/train';
import { ruleCategory } from '../src/engine/classify';

const rows = parseDataset(readFileSync('data/requirements.txt', 'utf8'));
const fit = rows.filter((r) => !isTest(r)), held = rows.filter(isTest);
const m = train(fit);
const round = (n: number) => Math.round(n * 1e4) / 1e4;
m.idf = m.idf.map(round); m.weights = m.weights.map((w) => w.map(round)); m.bias = m.bias.map(round);
m.meta = { dataset: 'data/requirements.txt', synthetic: true, trainSentences: fit.length, testSentences: held.length, trainRequests: new Set(fit.map((r) => r.request)).size, testRequests: new Set(held.map((r) => r.request)).size, vocabulary: m.vocab.length };
writeFileSync('src/data/model.json', JSON.stringify(m));
const show = (name: string, e: ReturnType<typeof evaluate>) => { console.log(`${name}: accuracy ${e.accuracy.toFixed(3)}, macro-F1 ${e.macroF1.toFixed(3)} on ${e.n} unseen sentences`); for (const c of e.perClass) console.log(`  ${c.category.padEnd(15)} P ${c.precision.toFixed(2)}  R ${c.recall.toFixed(2)}  F1 ${c.f1.toFixed(2)}  n ${c.support}`); };
console.log(m.meta);
show('TF-IDF + logistic regression', evaluate(held, predictor(m)));
show('Keyword rules', evaluate(held, ruleCategory));
