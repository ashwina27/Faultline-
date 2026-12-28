import { useState } from 'react';
import type { PanelProps } from '../Workspace';
import { GATE_RULES, defaultGate } from '../../engine/readiness';
import { guard } from '../../engine/guard';
import type { GuardFinding } from '../../engine/guard';
import { Section, StatusTag } from '../kit';

export function Start({ session, a, change, go }: PanelProps) {
  const g = session.gate;
  const set = (x: Partial<typeof g>) => change({ ...session, gate: { ...g, ...x } });
  const [text, setText] = useState(''), [found, setFound] = useState<GuardFinding[] | null>(null), [error, setError] = useState('');
  return (
    <>
      <Section title="Start Gate">
        <div className={`gate ${a.gate.ready ? 'yes' : 'no'}`}><strong>{a.gate.verdict}</strong>
          <div>{a.gate.reasons.length > 0 && <><h3>Still blocking</h3><ul>{a.gate.reasons.map((r) => <li key={r.key}>{r.text}</li>)}</ul></>}<h3>Settled</h3>{a.gate.passed.length ? <ul className="ok">{a.gate.passed.map((r) => <li key={r.key}>{r.text}</li>)}</ul> : <p>Nothing yet.</p>}</div></div>
        {!a.gate.ready && <button type="button" className="btn small" onClick={() => go('ask')}>Ask the client</button>}
        <details className="rules"><summary>Choose what blocks the start</summary>
          <fieldset><legend className="sr">Blocking rules</legend>{GATE_RULES.map((r) => <label key={r.key}><input type="checkbox" checked={!!g.blockers[r.key]} onChange={(e) => set({ blockers: { ...g.blockers, [r.key]: e.target.checked } })} />{r.label}</label>)}
            <label className="min" htmlFor="min">Minimum completeness: {g.minCompleteness || 'off'}<input id="min" type="range" min={0} max={100} step={5} value={g.minCompleteness} onChange={(e) => set({ minCompleteness: +e.target.value })} /></label></fieldset>
          <button type="button" className="btn ghost small" onClick={() => change({ ...session, gate: defaultGate() })}>Restore the default rules</button></details>
      </Section>
      <Section title="Five Checkers and a Judge" note="Each checker reports on its own area. The judge says ready only when no checker is blocked.">
        <ul className="checkers">{a.checkers.map((c) => <li key={c.name} className={`k-${c.state.toLowerCase()}`}><h3>{c.name}</h3><b className="kstate">{c.state === 'Clear' ? 'Clear' : c.state === 'Open' ? 'Open, not blocking' : 'Blocked'}</b><ul>{c.findings.map((f) => <li key={f.text}><span>{f.text}</span><StatusTag status={f.status} /></li>)}</ul></li>)}
          <li className={`judge ${a.gate.ready ? 'k-clear' : 'k-blocked'}`}><h3>Judge</h3><b className="kstate">{a.gate.verdict}</b><p>{a.gate.ready ? 'No rule you switched on is failing.' : `${a.gate.reasons.length} of ${a.gate.reasons.length + a.gate.passed.length} rules are failing.`}</p></li></ul>
      </Section>
      <Section title="Assumption Guard" note="Paste your own proposal. Faultline lists each promise the client never confirmed.">
        <form className="reply" onSubmit={(e) => { e.preventDefault(); if (!/[\p{L}]{2}/u.test(text)) { setError('Paste your proposal first.'); return; } setError(''); setFound(guard(a, text.slice(0, 20000))); }}>
          <label className="sr" htmlFor="proposal">Your proposal</label><textarea id="proposal" rows={5} maxLength={20000} value={text} placeholder="We will build a website with…" onChange={(e) => { setText(e.target.value); setFound(null); }} />
          <div className="row"><button type="submit" className="btn small">Check my proposal</button>{error && <p className="error" role="alert">{error}</p>}</div></form>
        <div aria-live="polite">{found && (found.length ? <><p className="hint">{found.filter((f) => f.verdict !== 'Supported').length} of {found.length} promises need attention.</p><ul className="guard">{found.map((f) => <li key={f.id} className={`g-${f.verdict.toLowerCase().replace(' ', '-')}`}><b>{f.verdict}</b><div><q>{f.quote}</q><p>{f.why}</p>{f.clientQuote && <small>Client: “{f.clientQuote}”</small>}</div></li>)}</ul></> : <p className="empty">No promises were recognised in this text.</p>)}</div>
      </Section>
    </>
  );
}
