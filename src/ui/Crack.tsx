import { useMemo, useState } from 'react';
import { MAX_LENGTH, analyseText } from '../engine/analyse';
import { SAMPLES } from '../engine/samples';
import type { Analysis } from '../engine/types';
import { CATEGORIES } from '../engine/types';
import { StatusTag } from './kit';
import { t } from '../i18n';

const STEPS: [string, string][] = [
  ['Add a date', ' Please launch by 15 March 2027.'], ['Add a size', ' We need 5 pages.'], ['Name the features', ' It must have a contact form and a photo gallery.'],
  ['Say who writes', ' We will provide all text and photos.'], ['Add a budget', ' The budget is ₹40,000.'], ['Set the finish line', ' The project is done when a customer can send the contact form from a phone.'],
];
const FIRST = SAMPLES[0].text;
export function Crack() {
  const [left, setLeft] = useState(FIRST), [right, setRight] = useState(FIRST);
  const a = useMemo(() => analyseText(left.slice(0, MAX_LENGTH)), [left]), b = useMemo(() => analyseText(right.slice(0, MAX_LENGTH)), [right]);
  const vague = (x: Analysis) => x.vague.filter((v) => !v.clarifiedBy).length;
  const rows: { name: string; a: number; b: number; max: number; up: boolean }[] = [
    { name: 'Completeness', a: a.completeness.total, b: b.completeness.total, max: 100, up: true },
    { name: 'Vague words still open', a: vague(a), b: vague(b), max: Math.max(5, vague(a), vague(b)), up: false },
    { name: 'Open points rated High', a: a.risks.high, b: b.risks.high, max: Math.max(8, a.risks.high, b.risks.high), up: false },
    { name: 'Conflicts', a: a.collisions.length, b: b.collisions.length, max: Math.max(5, a.collisions.length, b.collisions.length), up: false },
  ];
  return (
    <div className="crack">
      <div className="intro"><h1>{t('Try to Crack It')}</h1><p>{t('Reword the request until the verdict changes. Both sides are analysed as you type.')}</p></div>
      <div className="pair">
        {([['Original', left, setLeft, a], ['Your version', right, setRight, b]] as const).map(([name, text, set, x], n) => (
          <section key={name}><label htmlFor={`v${n}`}><h2>{t(name)}</h2></label><textarea id={`v${n}`} rows={7} maxLength={MAX_LENGTH} value={text} onChange={(e) => set(e.target.value)} />
            <p className={`verdict ${x.gate.ready ? 'yes' : 'no'}`}><strong>{t(x.gate.verdict)}</strong><span>{x.gate.ready ? t('Nothing blocks the start.') : t('Blocking: {n}', { n: x.gate.reasons.length })}</span></p></section>))}
      </div>
      <div className="row steps"><span>{t('Add to your version:')}</span>{STEPS.map(([n, words]) => <button key={n} type="button" className="btn ghost small" disabled={right.includes(words.trim())} onClick={() => setRight(right.trimEnd() + words)}>{t(n)}</button>)}
        <button type="button" className="plain" onClick={() => setRight(left)}>{t('Start over from the original')}</button>
        <label>{t('Original')}<select value={SAMPLES.find((s) => s.text === left)?.id ?? ''} onChange={(e) => { const s = SAMPLES.find((x) => x.id === e.target.value); if (s) { setLeft(s.text); setRight(s.text); } }}><option value="" disabled>{t('Your own text')}</option>{SAMPLES.map((s) => <option key={s.id} value={s.id}>{t(s.name)}</option>)}</select></label></div>
      <p className="swatch"><span>{t('Original')}</span><span className="mine">{t('Your version')}</span></p>
      <ul className="compare" aria-live="polite">{rows.map((r) => { const d = r.b - r.a, good = d === 0 ? '' : (d > 0) === r.up ? 'better' : 'worse'; return (
        <li key={r.name}><h3>{t(r.name)}</h3><div className="bars"><span className="sr">{t('Original')} {r.a}, {t('Your version')} {r.b}.</span><p aria-hidden="true"><i style={{ width: `${(r.a / r.max) * 100}%` }} /><b>{r.a}</b></p><p className="mine" aria-hidden="true"><i style={{ width: `${(r.b / r.max) * 100}%` }} /><b>{r.b}</b></p></div><span className={`delta ${good}`}>{d === 0 ? t('No change') : `${t(d > 0 ? 'Up' : 'Down')} ${Math.abs(d)}, ${t(good)}`}</span></li>); })}</ul>
      <div className="cats"><h2>{t('By category')}</h2><ul>{CATEGORIES.map((c) => { const x = a.completeness.categories.find((k) => k.category === c)!, y = b.completeness.categories.find((k) => k.category === c)!; return <li key={c} className={x.status !== y.status ? 'moved' : ''}><b>{t(c)}</b><StatusTag status={x.status} /><span aria-label={t('now')}>{t('to')}</span><StatusTag status={y.status} /><p>{t(y.why)}</p></li>; })}</ul></div>
    </div>
  );
}
