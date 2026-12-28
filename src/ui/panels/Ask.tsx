import { useState } from 'react';
import type { PanelProps } from '../Workspace';
import { messageText } from '../../engine/questions';
import { CopyButton, RiskTag, Section } from '../kit';

const FIRST = 6;
export function Ask({ session, a, change, go }: PanelProps) {
  const [all, setAll] = useState(false);
  const shown = all ? a.questions : a.questions.slice(0, FIRST);
  if (!a.questions.length) return <Section title="Client questions"><p className="empty">Nothing left to ask. Every decision is settled.</p></Section>;
  return (
    <Section title="Client questions" note="Most important first. Numbers never change, so the client can answer “1B, 2: 15 January”." actions={<CopyButton className="btn small" text={() => messageText(shown, session.tone)}>{`Copy message with ${shown.length}`}</CopyButton>}>
      <div className="filters"><div role="radiogroup" aria-label="Message tone" className="seg">{(['friendly', 'formal'] as const).map((t) => <label key={t}><input type="radio" name="tone" checked={session.tone === t} onChange={() => change({ ...session, tone: t })} /><span>{t === 'friendly' ? 'Friendly' : 'Formal'}</span></label>)}</div>
        {a.questions.length > FIRST && <button type="button" aria-pressed={all} onClick={() => setAll(!all)}>{all ? `Show the first ${FIRST}` : `Show all ${a.questions.length}`}</button>}</div>
      <ol className="questions">{shown.map((q) => (
        <li key={q.key}><span className="qn">{q.number}</span><div><h3>{q[session.tone]}</h3>
          <ul className="options">{q.options.map((o) => <li key={o.letter}><b>{o.letter}</b>{o.text}</li>)}<li><b>Other</b>The client writes their own answer</li></ul>
          <p className="why"><b>Why ask this first?</b> {q.why} <RiskTag level={q.risk.level} points={q.risk.points} /></p></div>
          <CopyButton label={`Copy question ${q.number}`} text={() => `${q.number}. ${q[session.tone]}\n${q.options.map((o) => `   ${o.letter}) ${o.text}`).join('\n')}\n   Other: write your own answer`}>Copy</CopyButton></li>))}</ol>
      <p className="hint">Nothing is sent from here. Copy the message, send it yourself, then paste the answer under Update.</p>
      <button type="button" className="btn ghost small" onClick={() => go('update')}>I have a reply</button>
    </Section>
  );
}
