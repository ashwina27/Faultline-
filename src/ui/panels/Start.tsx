import { useState } from 'react';
import type { PanelProps } from '../Workspace';
import { GATE_RULES, defaultGate } from '../../engine/readiness';
import { guard } from '../../engine/guard';
import type { GuardFinding } from '../../engine/guard';
import { Fold, Section, StatusTag } from '../kit';
import { t } from '../../i18n';

export function Start({ session, a, change, go }: PanelProps) {
  const g = session.gate;
  const set = (x: Partial<typeof g>) => change({ ...session, gate: { ...g, ...x } });
  const [text, setText] = useState(''), [found, setFound] = useState<GuardFinding[] | null>(null), [error, setError] = useState('');
  return (
    <>
      <Section id="at-gate" title={t('Start Gate')}>
        <div className={`gate ${a.gate.ready ? 'yes' : 'no'}`}><strong>{t(a.gate.verdict)}</strong>
          <div>{a.gate.reasons.length > 0 && <><h3>{t('Still blocking')}</h3><ul>{a.gate.reasons.map((r) => <li key={r.key}>{t(r.text)}</li>)}</ul></>}<h3>{t('Settled')}</h3>{a.gate.passed.length ? <ul className="ok">{a.gate.passed.map((r) => <li key={r.key}>{t(r.text)}</li>)}</ul> : <p>{t('Nothing yet.')}</p>}</div></div>
        {a.gate.ready ? <button type="button" className="btn small" onClick={() => go('brief')}>{t('Open the brief')}</button> : <button type="button" className="btn small" onClick={() => go('ask')}>{t('Ask the client')}</button>}
        <details className="rules"><summary>{t('Choose what blocks the start')}</summary>
          <fieldset><legend className="sr">{t('Blocking rules')}</legend>{GATE_RULES.map((r) => <label key={r.key}><input type="checkbox" checked={!!g.blockers[r.key]} onChange={(e) => set({ blockers: { ...g.blockers, [r.key]: e.target.checked } })} />{t(r.label)}</label>)}
            <label className="min" htmlFor="min">{t('Minimum completeness')}: {g.minCompleteness || t('off')}<input id="min" type="range" min={0} max={100} step={5} value={g.minCompleteness} onChange={(e) => set({ minCompleteness: +e.target.value })} /></label></fieldset>
          <button type="button" className="btn ghost small" onClick={() => change({ ...session, gate: defaultGate() })}>{t('Restore the default rules')}</button></details>
      </Section>
      <Fold id="at-checkers" title={t('Five Checkers and a Judge')}>
        <ul className="checkers">{a.checkers.map((c) => <li key={c.name} className={`k-${c.state.toLowerCase()}`}><h3>{t(c.name)}</h3><b className="kstate">{t(c.state === 'Clear' ? 'Clear' : c.state === 'Open' ? 'Open, not blocking' : 'Blocked')}</b><ul>{c.findings.map((f) => <li key={f.text}><span>{t(f.text)}</span><StatusTag status={f.status} /></li>)}</ul></li>)}
          <li className={`judge ${a.gate.ready ? 'k-clear' : 'k-blocked'}`}><h3>{t('Judge')}</h3><b className="kstate">{t(a.gate.verdict)}</b><p>{a.gate.ready ? t('No rule you switched on is failing.') : t('Failing rules: {n} of {m}.', { n: a.gate.reasons.length, m: a.gate.reasons.length + a.gate.passed.length })}</p></li></ul>
      </Fold>
      <Fold id="at-guard" title={t('Assumption Guard')} note={t('Finds promises in your proposal that the client never confirmed.')}>
        <form className="reply" onSubmit={(e) => { e.preventDefault(); if (!/[\p{L}]{2}/u.test(text)) { setError(t('Paste your proposal first.')); return; } setError(''); setFound(guard(a, text.slice(0, 20000))); }}>
          <label className="sr" htmlFor="proposal">{t('Your proposal')}</label><textarea id="proposal" rows={5} maxLength={20000} value={text} placeholder={t('We will build a website with…')} onChange={(e) => { setText(e.target.value); setFound(null); }} />
          <div className="row"><button type="submit" className="btn small">{t('Check my proposal')}</button>{error && <p className="error" role="alert">{error}</p>}</div></form>
        <div aria-live="polite">{found && (found.length ? <><p className="hint">{t('Promises that need attention: {n} of {m}.', { n: found.filter((f) => f.verdict !== 'Supported').length, m: found.length })}</p><ul className="guard">{found.map((f) => <li key={f.id} className={`g-${f.verdict.toLowerCase().replace(' ', '-')}`}><b>{t(f.verdict)}</b><div><q>{f.quote}</q><p>{t(f.why)}</p>{f.clientQuote && <small>{t('Client')}: “{f.clientQuote}”</small>}</div></li>)}</ul></> : <p className="empty">{t('No promises were recognised in this text.')}</p>)}</div>
      </Fold>
    </>
  );
}
