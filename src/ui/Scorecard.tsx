import { useEffect, useState } from 'react';
import { SCENARIOS, WORKFLOWS, runScenario } from '../engine/scorecard';
import type { ScenarioResult } from '../engine/scorecard';
import { evaluate, evaluateYesNo, isTest, parseDataset, predictor } from '../engine/train';
import type { Metrics, YesNo } from '../engine/train';
import { extract } from '../engine/extract';
import { model, ruleCategory, saysYes } from '../engine/classify';
import { locale, t, useLang } from '../i18n';
import dataset from '../../data/requirements.txt?raw';

interface Run { results: ScenarioResult[]; flows: { id: string; name: string; expected: string; pass: boolean; actual: string }[]; model: Metrics; rules: Metrics; finds: { name: string; model: YesNo; rules: YesNo }[]; ms: number; at: Date }
function runAll(): Run {
  const from = performance.now(), held = parseDataset(dataset).filter(isTest);
  const results = SCENARIOS.map(runScenario), flows = WORKFLOWS.map(({ run, ...w }) => ({ ...w, ...run() }));
  return { results, flows, model: evaluate(held, predictor(model)), rules: evaluate(held, ruleCategory), finds: [
    { name: 'Finds requirements', model: evaluateYesNo(held, 'requirement', (x) => saysYes('requirement', x)), rules: evaluateYesNo(held, 'requirement', (x) => extract(x).items.length > 0) },
    { name: 'Spots vague wording', model: evaluateYesNo(held, 'vague', (x) => saysYes('vague', x)), rules: evaluateYesNo(held, 'vague', (x) => extract(x).vague.length > 0) },
  ], ms: performance.now() - from, at: new Date() };
}
const pc = (n: number) => `${Math.round(n * 100)}%`;
const of = (n: number, m: number) => t('{n} of {m}', { n, m });
export function Scorecard() {
  const lang = useLang();
  const [run, setRun] = useState<Run | null>(null), [busy, setBusy] = useState(true), [failed, setFailed] = useState(false);
  useEffect(() => { if (!busy) return; const timer = setTimeout(() => { setRun(runAll()); setBusy(false); }, 60); return () => clearTimeout(timer); }, [busy]);
  const total = run ? run.results.reduce((n, r) => n + r.results.length, 0) + run.flows.length : 0, passed = run ? run.results.reduce((n, r) => n + r.passed, 0) + run.flows.filter((f) => f.pass).length : 0;
  const groups = [...new Set(SCENARIOS.map((s) => s.group))];
  const meta = model.meta as { trainRequests: number; testRequests: number; trainSentences: number; testSentences: number };
  return (
    <div className="score">
      <div className="intro"><h1>{t('Scorecard')}</h1><p>{t('Test requests: {n}. Workflow checks: {m}. They ran in your browser just now, and failures stay on the page.', { n: SCENARIOS.length, m: WORKFLOWS.length })}</p>{lang !== 'en' && <p>{t('The test requests and their results are in English, because Faultline reads English.')}</p>}</div>
      <div className="tally"><p className="big" role="status">{busy || !run ? t('Running…') : t('{n} of {m} checks pass', { n: passed, m: total })}</p>{run && <p className="hint">{t('Took {n} ms at {time}. We wrote these tests ourselves, so they show known behaviour, not accuracy on real client requests.', { n: Math.round(run.ms), time: run.at.toLocaleTimeString(locale()) })}</p>}
        <div className="row"><button type="button" className="btn" disabled={busy} onClick={() => setBusy(true)}>{t('Run again')}</button><label className="check"><input type="checkbox" checked={failed} onChange={(e) => setFailed(e.target.checked)} />{t('Only show failures')}</label></div></div>
      {run && groups.map((g) => { const rs = run.results.filter((r) => r.scenario.group === g && (!failed || r.passed < r.results.length)), all = run.results.filter((r) => r.scenario.group === g); return (
        <section key={g} className="group"><h2>{t(g)}<span>{of(all.reduce((n, r) => n + r.passed, 0), all.reduce((n, r) => n + r.results.length, 0))}</span></h2>
          {rs.map((r) => <details key={r.scenario.id} open={r.passed < r.results.length}><summary><b className={r.passed === r.results.length ? 'pass' : 'fail'}>{t(r.passed === r.results.length ? 'Pass' : 'Fail')}</b>{r.scenario.name}<span>{of(r.passed, r.results.length)}</span></summary><blockquote>“{r.scenario.request}”</blockquote><Checks rows={r.results.filter((x) => !failed || !x.pass).map((x) => ({ name: x.check.name, expected: x.check.expected, actual: x.actual, pass: x.pass }))} /></details>)}
          {!rs.length && <p className="hint">{t('No failures in this group.')}</p>}</section>); })}
      {run && (!failed || run.flows.some((f) => !f.pass)) && <section className="group"><h2>{t('Workflow')}<span>{of(run.flows.filter((f) => f.pass).length, run.flows.length)}</span></h2><Checks rows={run.flows.filter((f) => !failed || !f.pass)} /></section>}
      {run && <section className="group"><h2>{t('Trained models')}</h2>
        <p>{t('Three small TF-IDF and logistic regression models suggest a category, find sentences the rules missed and spot vague wording. They never change a status. They were trained on {a} sentences from {b} requests and are tested here on {c} sentences from {d} other requests. All of them are synthetic: an AI assistant wrote them. Results on real requests may differ.', { a: meta.trainSentences, b: meta.trainRequests, c: meta.testSentences, d: meta.testRequests })}</p>
        <div className="scroll"><table><thead><tr><th scope="col">{t('Category')}</th><th scope="col">{t('Precision')}</th><th scope="col">{t('Recall')}</th><th scope="col">{t('F1')}</th><th scope="col">{t('Keyword rules F1')}</th><th scope="col">{t('Sentences')}</th></tr></thead><tbody>{run.model.perClass.map((c, i) => <tr key={c.category}><th scope="row">{t(c.category)}</th><td>{pc(c.precision)}</td><td>{pc(c.recall)}</td><td>{pc(c.f1)}</td><td>{pc(run.rules.perClass[i].f1)}</td><td>{c.support}</td></tr>)}</tbody><tfoot><tr><th scope="row">{t('Macro-F1')}</th><td /><td /><td>{pc(run.model.macroF1)}</td><td>{pc(run.rules.macroF1)}</td><td>{run.model.n}</td></tr></tfoot></table></div>
        <div className="scroll"><table><thead><tr><th scope="col">{t('Task')}</th><th scope="col">{t('Precision')}</th><th scope="col">{t('Recall')}</th><th scope="col">{t('F1')}</th><th scope="col">{t('Macro-F1')}</th><th scope="col">{t('App rules macro-F1')}</th><th scope="col">{t('Yes sentences')}</th></tr></thead><tbody>{run.finds.map((f) => <tr key={f.name}><th scope="row">{t(f.name)}</th><td>{pc(f.model.precision)}</td><td>{pc(f.model.recall)}</td><td>{pc(f.model.f1)}</td><td>{pc(f.model.macroF1)}</td><td>{pc(f.rules.macroF1)}</td><td>{of(f.model.positives, f.model.n)}</td></tr>)}</tbody></table></div>
        <p className="hint">{t('Macro-F1 averages the yes and the no answers, so a model that always says yes scores badly.')}</p></section>}
    </div>
  );
}
const Checks = ({ rows }: { rows: { name: string; expected: string; actual: string; pass: boolean }[] }) => <ul className="checks">{rows.map((r) => <li key={r.name} className={r.pass ? '' : 'bad'}><b className={r.pass ? 'pass' : 'fail'}>{t(r.pass ? 'Pass' : 'Fail')}</b><span>{r.name}</span><small>{t('Expected')}: {r.expected}</small><small>{t('Got')}: {r.actual}</small></li>)}</ul>;
