import { useState } from 'react';
import type { PanelProps } from '../Workspace';
import type { Change } from '../../engine/types';
import { addReply, decide } from '../../engine/replies';
import { ledger } from '../../engine/ledger';
import { CURRENCIES, changeNote, creep, defaultMeter, money } from '../../engine/creep';
import { CopyButton, Fold, Section } from '../kit';
import { locale, t } from '../../i18n';

const KIND = { answers: 'Answers an open point', 'new-scope': 'New scope', contradiction: 'Contradicts an earlier point' };
export function Update({ session, a, change, go }: PanelProps) {
  const [text, setText] = useState(''), [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  const pending = session.changes.filter((c) => c.status === 'pending'), last = session.replies.at(-1);
  const read = () => {
    if (!/[\p{L}\p{N}]/u.test(text)) { setError(t('Paste the client’s reply first.')); return; }
    if (text.length > 8000) { setError(t('This reply is longer than 8,000 characters. Paste it in two parts.')); return; }
    change(addReply(session, text)); setText(''); setError('');
  };
  const c = creep(session), m = session.meter ?? defaultMeter(), meter = (x: Partial<typeof m>) => change({ ...session, meter: { ...m, ...x } });
  const log = ledger(session), kinds = ['All', 'Original', 'Client reply', 'Proposed', 'Approved', 'Rejected', 'New scope', 'Contradiction'];
  const rows = log.filter((e) => filter === 'All' || e.type === filter || e.tags.includes(filter as 'New scope'));
  const example = a.questions.length > 1 ? `${a.questions[0].number}${a.questions[0].options[0].letter}, ${a.questions[1].number}: 15 January` : '1B, 2: 15 January';
  return (
    <>
      <Section id="at-answer" title={t('Answer-by-Number')}>
        <form className="reply" onSubmit={(e) => { e.preventDefault(); read(); }}><label className="sr" htmlFor="reply">{t('Client reply')}</label>
          <textarea id="reply" rows={4} value={text} placeholder={t('For example: {x}', { x: example })} aria-invalid={!!error} onChange={(e) => { setText(e.target.value); setError(''); }} />
          <div className="row"><button type="submit" className="btn small">{t('Read reply')}</button>{error && <p className="error" role="alert">{error}</p>}</div></form>
        {last && last.unread.length > 0 && <div className="unread"><b>{t('Not applied from the last reply. Please review.')}</b><ul>{last.unread.map((u, i) => <li key={i}>{t(u)}</li>)}</ul></div>}
        <div aria-live="polite">{last && !session.changes.some((c) => c.replyId === last.id) && <p className="empty">{t('No changes were found in the last reply.')}</p>}</div>
        {pending.length > 0 && <><div className="block-head"><h3>{t('Proposed changes: {n}', { n: pending.length })}</h3><p className="hint">{t('Nothing changes until you approve it.')}</p>{pending.length > 1 && <button type="button" className="btn small" onClick={() => change(pending.reduce((x, c) => decide(x, c.id, 'approved'), session))}>{t('Approve all {n}', { n: pending.length })}</button>}</div>
          <ul className="changes">{pending.map((c) => <Proposal key={c.id} c={c} set={(s) => change(decide(session, c.id, s))} />)}</ul></>}
        {!pending.length && session.changes.length > 0 && <button type="button" className="btn small next" onClick={() => go('start')}>{t('Check if you can start')}</button>}
      </Section>
      <Fold id="at-creep" title={t('Scope Creep Meter')} count={c.rows.length} actions={c.rows.length > 0 ? <CopyButton text={() => changeNote(session, t)}>{t('Copy change note')}</CopyButton> : undefined}>
        {c.rows.length ? <><ul className="creep">{c.rows.map((r) => <li key={r.id}><div><span className="ctype">{t(KIND[r.type])}</span><b>{t(r.after)}</b><q>{r.quote}</q>{r.status === 'pending' && <small>{t('Waiting for approval')}</small>}</div><label>{t('Extra hours')}<input type="number" min={0} max={9999} step={0.5} inputMode="decimal" value={r.hours || ''} placeholder="0" aria-label={t('Extra hours for {x}', { x: t(r.after) })} onChange={(e) => meter({ hours: { ...m.hours, [r.id]: Math.min(9999, Math.max(0, +e.target.value || 0)) } })} /></label></li>)}</ul>
          <div className="total"><p><b>{t('{n} hours', { n: c.hours })}</b>{c.cost > 0 && <strong>{money(c.cost, m.currency)}</strong>}</p><label>{t('Rate per hour')}<span><select aria-label={t('Currency')} value={m.currency} onChange={(e) => meter({ currency: e.target.value })}>{CURRENCIES.map((x) => <option key={x}>{x}</option>)}</select><input id="rate" type="number" min={0} max={1000000} inputMode="decimal" value={m.rate || ''} placeholder="0" onChange={(e) => meter({ rate: Math.min(1e6, Math.max(0, +e.target.value || 0)) })} /></span></label></div>
          {c.unpriced > 0 && <p className="hint">{t('Points without hours: {n}. The change note says “to be confirmed” for them.', { n: c.unpriced })}</p>}</> : <p className="empty">{t('Nothing has been added since the first message.')}</p>}
      </Fold>
      <Fold id="at-ledger" title={t('Decision Ledger')} count={log.length}>
        <div className="filters"><label className="sr" htmlFor="ledger-filter">{t('Show')}</label><select id="ledger-filter" value={filter} onChange={(e) => setFilter(e.target.value)}>{kinds.map((k) => <option key={k} value={k}>{t(k)}</option>)}</select></div>
        <ol className="ledger">{rows.map((e) => <li key={e.id} className={`e-${e.type.toLowerCase().replace(' ', '-')}`}><span className="kind">{t(e.type)}{e.tags.map((x) => <i key={x}>{t(x)}</i>)}</span>
          <div><b>{e.type === 'Client reply' ? <q>{e.title}</q> : t(e.title)}</b>{e.before !== undefined ? <p><s>{t(e.before)}</s> <span>{t(e.after!)}</span></p> : e.after && <p>{t(e.after)}</p>}{e.quote && <small>“{e.quote}”</small>}</div>
          {(e.type === 'Approved' || e.type === 'Rejected') && <button type="button" className="plain" onClick={() => change(decide(session, e.id, 'pending'))}>{t('Reopen')}</button>}
          <time dateTime={e.at}>{Number.isNaN(+new Date(e.at)) ? '' : new Date(e.at).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time></li>)}</ol>
        {!rows.length && <p className="empty">{t('No entries of this kind.')}</p>}
      </Fold>
    </>
  );
}
const Proposal = ({ c, set }: { c: Change; set: (s: Change['status']) => void }) => (
  <li className={`c-${c.type}`}><div><span className="ctype">{t(KIND[c.type])}</span><h4>{t(c.title)}</h4><dl><div><dt>{t('Now')}</dt><dd>{t(c.before)}</dd></div><div><dt>{t('After')}</dt><dd>{t(c.after)}</dd></div></dl><p className="from">{t('Client')}: “{c.quote}”</p></div>
    <div className="row"><button type="button" className="btn small" aria-label={t('Approve {x}', { x: t(c.title) })} onClick={() => set('approved')}>{t('Approve')}</button><button type="button" className="btn ghost small" aria-label={t('Reject {x}', { x: t(c.title) })} onClick={() => set('rejected')}>{t('Reject')}</button></div></li>
);
