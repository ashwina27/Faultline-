import { useEffect, useState } from 'react';
import { SCENARIOS, WORKFLOWS, runScenario } from '../engine/scorecard';
import type { ScenarioResult } from '../engine/scorecard';
import { evaluate, isTest, parseDataset, predictor } from '../engine/train';
import type { Metrics } from '../engine/train';
import { model, ruleCategory } from '../engine/classify';
import dataset from '../../data/requirements.txt?raw';

interface Run { results: ScenarioResult[]; flows: { id: string; name: string; expected: string; pass: boolean; actual: string }[]; model: Metrics; rules: Metrics; ms: number; at: Date }
function runAll(): Run {
  const t = performance.now(), held = parseDataset(dataset).filter(isTest);
  const results = SCENARIOS.map(runScenario), flows = WORKFLOWS.map(({ run, ...w }) => ({ ...w, ...run() }));
  return { results, flows, model: evaluate(held, predictor(model)), rules: evaluate(held, ruleCategory), ms: performance.now() - t, at: new Date() };
}
const pc = (n: number) => `${Math.round(n * 100)}%`;
export function Scorecard() {
  const [run, setRun] = useState<Run | null>(null), [busy, setBusy] = useState(true), [failed, setFailed] = useState(false);
  useEffect(() => { if (!busy) return; const t = setTimeout(() => { setRun(runAll()); setBusy(false); }, 60); return () => clearTimeout(t); }, [busy]);
  const total = run ? run.results.reduce((n, r) => n + r.results.length, 0) + run.flows.length : 0, passed = run ? run.results.reduce((n, r) => n + r.passed, 0) + run.flows.filter((f) => f.pass).length : 0;
  const groups = [...new Set(SCENARIOS.map((s) => s.group))];
  const meta = model.meta as { trainRequests: number; testRequests: number; trainSentences: number; testSentences: number };
  return (
    <div className="score">
      <div className="intro"><h1>Scorecard</h1><p>{SCENARIOS.length} test requests and {WORKFLOWS.length} workflow checks, run in your browser just now. Failures stay on the page.</p></div>
      <div className="tally"><p className="big" role="status">{busy || !run ? 'Running…' : <><b>{passed}</b> of {total} checks pass</>}</p>{run && <p className="hint">Took {Math.round(run.ms)} ms at {run.at.toLocaleTimeString()}. We wrote these tests ourselves, so they show known behaviour, not accuracy on real client requests.</p>}
        <div className="row"><button type="button" className="btn" disabled={busy} onClick={() => setBusy(true)}>Run again</button><label className="check"><input type="checkbox" checked={failed} onChange={(e) => setFailed(e.target.checked)} />Only show failures</label></div></div>
      {run && groups.map((g) => { const rs = run.results.filter((r) => r.scenario.group === g && (!failed || r.passed < r.results.length)), all = run.results.filter((r) => r.scenario.group === g); return (
        <section key={g} className="group"><h2>{g}<span>{all.reduce((n, r) => n + r.passed, 0)} of {all.reduce((n, r) => n + r.results.length, 0)}</span></h2>
          {rs.map((r) => <details key={r.scenario.id} open={r.passed < r.results.length}><summary><b className={r.passed === r.results.length ? 'pass' : 'fail'}>{r.passed === r.results.length ? 'Pass' : 'Fail'}</b>{r.scenario.name}<span>{r.passed} of {r.results.length}</span></summary><blockquote>“{r.scenario.request}”</blockquote><Checks rows={r.results.filter((x) => !failed || !x.pass).map((x) => ({ name: x.check.name, expected: x.check.expected, actual: x.actual, pass: x.pass }))} /></details>)}
          {!rs.length && <p className="hint">No failures in this group.</p>}</section>); })}
      {run && (!failed || run.flows.some((f) => !f.pass)) && <section className="group"><h2>Workflow<span>{run.flows.filter((f) => f.pass).length} of {run.flows.length}</span></h2><Checks rows={run.flows.filter((f) => !failed || !f.pass)} /></section>}
      {run && <section className="group"><h2>Category model</h2>
        <p>A TF-IDF and logistic regression model suggests a category when no extraction rule applies. It was trained on {meta.trainSentences} sentences from {meta.trainRequests} requests and is tested here on {meta.testSentences} sentences from {meta.testRequests} other requests. All of them are synthetic: an AI assistant wrote them. Results on real requests may differ.</p>
        <div className="scroll"><table><thead><tr><th scope="col">Category</th><th scope="col">Precision</th><th scope="col">Recall</th><th scope="col">F1</th><th scope="col">Keyword rules F1</th><th scope="col">Sentences</th></tr></thead><tbody>{run.model.perClass.map((c, i) => <tr key={c.category}><th scope="row">{c.category}</th><td>{pc(c.precision)}</td><td>{pc(c.recall)}</td><td>{pc(c.f1)}</td><td>{pc(run.rules.perClass[i].f1)}</td><td>{c.support}</td></tr>)}</tbody><tfoot><tr><th scope="row">Macro-F1</th><td /><td /><td>{pc(run.model.macroF1)}</td><td>{pc(run.rules.macroF1)}</td><td>{run.model.n}</td></tr></tfoot></table></div></section>}
    </div>
  );
}
const Checks = ({ rows }: { rows: { name: string; expected: string; actual: string; pass: boolean }[] }) => <ul className="checks">{rows.map((r) => <li key={r.name} className={r.pass ? '' : 'bad'}><b className={r.pass ? 'pass' : 'fail'}>{r.pass ? 'Pass' : 'Fail'}</b><span>{r.name}</span><small>Expected: {r.expected}</small><small>Got: {r.actual}</small></li>)}</ul>;
