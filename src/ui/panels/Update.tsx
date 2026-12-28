import { useState } from 'react';
import type { PanelProps } from '../Workspace';
import type { Change } from '../../engine/types';
import { addReply, decide } from '../../engine/replies';
import { ledger } from '../../engine/ledger';
import { Section } from '../kit';

const KIND = { answers: 'Answers an open point', 'new-scope': 'New scope', contradiction: 'Contradicts an earlier point' };
export function Update({ session, a, change }: PanelProps) {
  const [text, setText] = useState(''), [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  const pending = session.changes.filter((c) => c.status === 'pending'), last = session.replies.at(-1);
  const read = () => {
    if (!/[\p{L}\p{N}]/u.test(text)) { setError('Paste the client’s reply first.'); return; }
    if (text.length > 8000) { setError('This reply is longer than 8,000 characters. Paste it in two parts.'); return; }
    change(addReply(session, text)); setText(''); setError('');
  };
  const log = ledger(session), kinds = ['All', 'Original', 'Client reply', 'Proposed', 'Approved', 'Rejected', 'New scope', 'Contradiction'];
  const rows = log.filter((e) => filter === 'All' || e.type === filter || e.tags.includes(filter as 'New scope'));
  const example = a.questions.length > 1 ? `${a.questions[0].number}${a.questions[0].options[0].letter}, ${a.questions[1].number}: 15 January` : '1B, 2: 15 January';
  return (
    <>
      <Section title="Answer-by-Number" note={`Paste the reply as it is. Numbered answers such as “${example}” and ordinary sentences both work.`}>
        <form className="reply" onSubmit={(e) => { e.preventDefault(); read(); }}><label className="sr" htmlFor="reply">Client reply</label>
          <textarea id="reply" rows={4} value={text} placeholder="Client reply" aria-invalid={!!error} onChange={(e) => { setText(e.target.value); setError(''); }} />
          <div className="row"><button type="submit" className="btn small">Read reply</button>{error && <p className="error" role="alert">{error}</p>}</div></form>
        {last && last.unread.length > 0 && <div className="unread"><b>Not applied from the last reply. Please review.</b><ul>{last.unread.map((u, i) => <li key={i}>{u}</li>)}</ul></div>}
        <div aria-live="polite">{last && !session.changes.some((c) => c.replyId === last.id) && <p className="empty">No changes were found in the last reply.</p>}</div>
        {pending.length > 0 && <><div className="block-head"><h3>{pending.length} proposed {pending.length === 1 ? 'change' : 'changes'}</h3><p className="hint">Nothing changes until you approve it.</p></div>
          <ul className="changes">{pending.map((c) => <Proposal key={c.id} c={c} set={(s) => change(decide(session, c.id, s))} />)}</ul></>}
      </Section>
      <Section title="Decision Ledger" note="What was asked, answered, approved and refused, in order.">
        <div className="filters"><label className="sr" htmlFor="ledger-filter">Show</label><select id="ledger-filter" value={filter} onChange={(e) => setFilter(e.target.value)}>{kinds.map((k) => <option key={k}>{k}</option>)}</select></div>
        <ol className="ledger">{rows.map((e) => <li key={e.id} className={`e-${e.type.toLowerCase().replace(' ', '-')}`}><span className="kind">{e.type}{e.tags.map((t) => <i key={t}>{t}</i>)}</span>
          <div><b>{e.type === 'Client reply' ? <q>{e.title}</q> : e.title}</b>{e.before !== undefined ? <p><s>{e.before}</s> <span>{e.after}</span></p> : e.after && <p>{e.after}</p>}{e.quote && <small>“{e.quote}”</small>}</div>
          {(e.type === 'Approved' || e.type === 'Rejected') && <button type="button" className="plain" onClick={() => change(decide(session, e.id, 'pending'))}>Reopen</button>}
          <time dateTime={e.at}>{Number.isNaN(+new Date(e.at)) ? '' : new Date(e.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time></li>)}</ol>
        {!rows.length && <p className="empty">No entries of this kind.</p>}
      </Section>
    </>
  );
}
const Proposal = ({ c, set }: { c: Change; set: (s: Change['status']) => void }) => (
  <li className={`c-${c.type}`}><div><span className="ctype">{KIND[c.type]}</span><h4>{c.title}</h4><dl><div><dt>Now</dt><dd>{c.before}</dd></div><div><dt>After</dt><dd>{c.after}</dd></div></dl><p className="from">Client: “{c.quote}”</p></div>
    <div className="row"><button type="button" className="btn small" aria-label={`Approve ${c.title}`} onClick={() => set('approved')}>Approve</button><button type="button" className="btn ghost small" aria-label={`Reject ${c.title}`} onClick={() => set('rejected')}>Reject</button></div></li>
);
