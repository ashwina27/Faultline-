import { useEffect, useMemo, useState } from 'react';
import { analyse, newSession, syncNumbers } from '../engine/analyse';
import { addReply, decide } from '../engine/replies';
import { BAKERY } from '../engine/samples';
import { findDecision } from '../engine/catalog';
import type { Analysis, Change } from '../engine/types';
import { Dial, StatusTag } from './kit';

interface Step { label: string; from: string; text: string; a: Analysis; changes: Change[]; unread: string[] }
/** Each step runs the real reply reader and engine. Only the words of the story are written in advance. */
function story(): Step[] {
  const at = (n: number) => new Date(Date.UTC(2027, 0, 4 + n * 3, 9, 30)).toISOString();
  let s = syncNumbers(newSession(BAKERY.request, at(0)));
  const out: Step[] = [{ label: 'The first message', from: 'Request', text: BAKERY.request, a: analyse(s), changes: [], unread: [] }];
  BAKERY.replies.forEach((r, n) => {
    s = addReply(s, r.text, at(n + 1));
    const reply = s.replies.at(-1)!;
    for (const c of s.changes.filter((x) => x.replyId === reply.id)) s = decide(s, c.id, 'approved', at(n + 1));
    out.push({ label: r.label, from: r.from, text: r.text, a: analyse(s), changes: s.changes.filter((x) => x.replyId === reply.id), unread: reply.unread });
  });
  return out;
}
const KIND = { answers: 'Answer', 'new-scope': 'New scope', contradiction: 'Contradiction' };

export function Replay() {
  const steps = useMemo(story, []);
  const [i, setI] = useState(0), [playing, setPlaying] = useState(false), [speed, setSpeed] = useState(1);
  const end = steps.length - 1;
  useEffect(() => { if (!playing) return; if (i >= end) { setPlaying(false); return; } const t = setTimeout(() => setI(i + 1), 3600 / speed); return () => clearTimeout(t); }, [playing, i, speed, end]);
  const s = steps[i], prev = steps[i - 1];
  const go = (n: number) => { setPlaying(false); setI(Math.min(end, Math.max(0, n))); };
  const keys = [...new Set(steps.flatMap((x) => Object.keys(x.a.decisions)))];
  return (
    <div className="replay">
      <div className="intro"><h1>Replay the Drift</h1><p>A fictional bakery sends one message and four replies. Every step runs the real engine, with each change approved.</p></div>
      <div className="player">
        <div className="row"><button type="button" className="btn" onClick={() => { if (i >= end) setI(0); setPlaying(!playing); }}>{playing ? 'Pause' : i >= end ? 'Play again' : 'Play'}</button>
          <button type="button" className="btn ghost" disabled={i === 0} onClick={() => go(i - 1)}>Back</button><button type="button" className="btn ghost" disabled={i === end} onClick={() => go(i + 1)}>Next</button>
          <label>Speed <select value={speed} onChange={(e) => setSpeed(+e.target.value)}><option value={0.5}>Slow</option><option value={1}>Normal</option><option value={2}>Fast</option></select></label></div>
        <ol className="timeline">{steps.map((x, n) => <li key={x.label} className={n <= i ? 'past' : ''}><button type="button" aria-current={n === i ? 'step' : undefined} onClick={() => go(n)}><span className="col" aria-hidden="true"><i style={{ height: `${x.a.completeness.total}%` }} /></span><b>{x.a.completeness.total}</b><span>{x.from}</span></button></li>)}</ol>
        <p className="hint">Bar height is completeness out of 100.</p>
      </div>
      <div className="drift">
        <section className="chat" aria-label="Messages"><h2>Messages</h2>{steps.slice(0, i + 1).map((x, n) => <blockquote key={x.label} className={n === i ? 'now' : ''}><small>{x.from}</small>{x.text}</blockquote>)}</section>
        <section className="effect" aria-live="polite"><h2>{s.label}</h2>
          <div className="effect-top"><Dial total={s.a.completeness.total} parts={s.a.completeness.categories} size={112} /><p className={`verdict ${s.a.gate.ready ? 'yes' : 'no'}`}><strong>{s.a.gate.verdict}</strong><span>{s.a.gate.ready ? 'No blocker is left.' : s.a.gate.reasons.map((r) => r.text).join(' ')}</span></p></div>
          {s.changes.length > 0 ? <ul className="moves">{s.changes.map((c) => <li key={c.id} className={`c-${c.type}`}><span className="ctype">{KIND[c.type]}</span><div><b>{c.after}</b><small>Before: {c.before}</small></div></li>)}</ul> : <p className="hint">No replies yet. {s.a.requirements.filter((r) => r.status === 'Missing').length} decisions are missing and {s.a.vague.filter((v) => !v.clarifiedBy).length} words are vague.</p>}
        </section>
        <section className="states"><h2>Decisions</h2><ul>{keys.filter((k) => s.a.decisions[k]).map((k) => { const was = prev?.a.decisions[k], now = s.a.decisions[k]; return <li key={k} className={prev && was !== now ? 'moved' : ''}><span>{findDecision(k)!.label}</span><StatusTag status={now} /></li>; })}</ul></section>
      </div>
    </div>
  );
}
