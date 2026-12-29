import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { PanelProps } from '../Workspace';
import { buildBrief, compile, toText } from '../../engine/brief';
import type { BriefLine } from '../../engine/brief';
import { doneTest } from '../../engine/acceptance';
import { newId } from '../../engine/analyse';
import { CopyButton, Section } from '../kit';
import { locale, t } from '../../i18n';

/** Generated lines follow the interface language. Anything a person typed stays as typed. */
const show = (l: BriefLine) => (l.state === 'confirmed' || l.state === 'tbc' ? t(l.text) : l.text);
const text = (c: { text: string; edited: boolean; added: boolean }) => (c.edited || c.added ? c.text : t(c.text));
const STATE = { confirmed: 'Confirmed', edited: 'Edited by you', added: 'Added by you' };

export function Brief({ session, a, change }: PanelProps) {
  const sections = buildBrief(a, session.brief), groups = doneTest(a.requirements, session.done), b = session.brief, d = session.done;
  const setBrief = (x: Partial<typeof b>) => change({ ...session, brief: { ...b, ...x } }), setDone = (x: Partial<typeof d>) => change({ ...session, done: { ...d, ...x } });
  const all = groups.flatMap((g) => g.tests), ticked = all.filter((x) => x.checked).length;
  const edited = Object.keys(b.edits).length || b.removed.length || b.added.length;
  return (
    <>
      <Section title={t('Project brief')} note={t('Built from confirmed points only. Your own changes are labelled, so nobody mistakes them for the client’s words.')} actions={<><CopyButton text={() => toText(compile(session, a, false, t))}>Copy brief</CopyButton>{edited ? <button type="button" className="btn ghost small" onClick={() => setBrief({ edits: {}, removed: [], added: [] })}>{t('Undo my edits')}</button> : null}</>}>
        <div className="brief">{sections.map((s) => (
          <section key={s.id}><h3>{t(s.title)}</h3>
            <ul>{s.lines.map((l) => <li key={l.id} className={`l-${l.state}`}>
              <Line value={show(l)} label={`${t(s.title)}: ${show(l)}`} save={(v) => (l.state === 'added' ? setBrief({ added: b.added.map((x) => (x.id === l.id ? { ...x, text: v } : x)) }) : setBrief({ edits: { ...b.edits, [l.id]: v } }))} />
              {l.state !== 'tbc' && <span className="state" title={l.quote ? `${t('Client')}: “${l.quote}”` : undefined}>{t(STATE[l.state])}</span>}
              <button type="button" className="plain" aria-label={t('Remove {x}', { x: show(l) })} onClick={() => (l.state === 'added' ? setBrief({ added: b.added.filter((x) => x.id !== l.id) }) : setBrief({ removed: [...b.removed, l.id] }))}>{t('Remove')}</button></li>)}
              {!s.lines.length && <li className="none">{t('Nothing here yet.')}</li>}</ul>
            <Add label={t('Add to {x}', { x: t(s.title) })} add={(text) => setBrief({ added: [...b.added, { id: newId('u'), section: s.id, text }] })} />
          </section>))}</div>
      </Section>
      <Section title={t('Done Test')} note={all.length ? t('A checklist for each confirmed deliverable. {n} of {m} done.', { n: ticked, m: all.length }) : t('A checklist appears here once a deliverable is confirmed.')} actions={all.length ? <CopyButton text={() => groups.map((g) => `${t(g.title)}\n${g.tests.map((x) => `[${x.checked ? 'x' : ' '}] ${text(x)}`).join('\n')}`).join('\n\n')}>Copy checklist</CopyButton> : undefined}>
        <div className="done">{groups.map((g) => (
          <section key={g.id}><h3>{t(g.title)}</h3>{g.quote && <p className="from">{t('Client')}: “{g.quote}”</p>}
            <ul>{g.tests.map((c) => <li key={c.id}><input type="checkbox" id={`t-${c.id}`} checked={c.checked} aria-label={t('Done: {x}', { x: text(c) })} onChange={(e) => setDone({ checked: { ...d.checked, [c.id]: e.target.checked } })} />
              <Line value={text(c)} label={t('Test: {x}', { x: text(c) })} save={(x) => (c.added ? setDone({ added: d.added.map((y) => (y.id === c.id ? { ...y, text: x } : y)) }) : setDone({ edits: { ...d.edits, [c.id]: x } }))} />
              {(c.added || c.edited) && <span className="state">{t(c.added ? STATE.added : STATE.edited)}</span>}
              <button type="button" className="plain" aria-label={t('Remove test {x}', { x: text(c) })} onClick={() => (c.added ? setDone({ added: d.added.filter((y) => y.id !== c.id) }) : setDone({ removed: [...d.removed, c.id] }))}>{t('Remove')}</button></li>)}</ul>
            <Add label={t('Add a test for {x}', { x: t(g.title) })} add={(text) => setDone({ added: [...d.added, { id: newId('t'), group: g.id, text }] })} /></section>))}
          {!groups.length && <Add label={t('Add your own check')} add={(text) => setDone({ added: [...d.added, { id: newId('t'), group: 'own', text }] })} />}</div>
      </Section>
      <Section title={t('Who Owes What')} note={t('Only what the client said. If nobody is named, it stays Unassigned.')}>
        <div className="owes">{(['Client', 'Builder', 'Unassigned'] as const).map((o) => <section key={o} className={`o-${o.toLowerCase()}`}><h3>{t(o)}</h3><ul>{a.owners[o].map((x) => <li key={x.id}>{t(x.text)}{x.quote && <q>{x.quote}</q>}</li>)}{!a.owners[o].length && <li className="none">{t(o === 'Unassigned' ? 'Everything has an owner.' : 'Nothing agreed yet.')}</li>}</ul></section>)}</div>
      </Section>
      <Section title={t('Agreement Sheet')} note={t('One page with what is agreed, what is left out and what is still open, with space for two signatures.')} actions={<button type="button" className="btn small" onClick={() => window.print()}>{t('Print or save as PDF')}</button>}>
        <p className="hint">{t('This is a summary of what was said, not a legal contract.')}{a.gate.ready ? '' : ` ${t('Some points are still open, and the sheet says so.')}`}</p>
      </Section>
      {createPortal(<Agreement session={session} a={a} />, document.body)}
    </>
  );
}
/** Only visible on paper. */
function Agreement({ session, a }: Pick<PanelProps, 'session' | 'a'>) {
  const doc = compile(session, a, false, t), tests = doneTest(a.requirements, session.done);
  return (
    <article className="paper-sheet"><h1>{session.title || t('Project brief')}</h1><p>{new Date().toLocaleDateString(locale(), { dateStyle: 'long' })}</p>
      <p><b>{t(a.gate.verdict)}</b>. {t('Completeness: {n} of 100', { n: a.completeness.total })}</p>
      {doc.sections.map((s) => <section key={s.title}><h2>{s.title}</h2><ul>{s.lines.map((l, i) => <li key={i}>{l}</li>)}</ul></section>)}
      {tests.length > 0 && <section><h2>{t('Acceptance checklist')}</h2><ul>{tests.flatMap((g) => g.tests.map((x) => <li key={x.id}>☐ {t(g.title)}: {text(x)}</li>))}</ul></section>}
      {a.questions.length > 0 && <section><h2>{t('Still open')}</h2><ul>{a.questions.map((q) => <li key={q.key}>{q.number}. {t(q[session.tone])}</li>)}</ul></section>}
      <p>{t('This is a summary of what was said, not a legal contract.')}</p>
      <div className="sign">{['Client', 'Builder'].map((x) => <p key={x}><span>{t(x)}</span><span>{t('Date')}</span></p>)}</div></article>
  );
}
function Line({ value, label, save }: { value: string; label: string; save: (t: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  const done = () => { if (text !== null && text.trim() && text.trim() !== value) save(text.trim()); setText(null); };
  return <span className="grow" data-value={text ?? value}><textarea rows={1} aria-label={label} value={text ?? value} maxLength={600} onChange={(e) => setText(e.target.value.replace(/\n/g, ' '))} onBlur={done} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } if (e.key === 'Escape') { e.preventDefault(); setText(null); } }} /></span>;
}
function Add({ label, add }: { label: string; add: (t: string) => void }) {
  const [v, setV] = useState('');
  return <form className="add" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { add(v.trim()); setV(''); } }}><input aria-label={label} placeholder={label} value={v} maxLength={600} onChange={(e) => setV(e.target.value)} /><button type="submit" className="btn ghost small" disabled={!v.trim()}>{t('Add')}</button></form>;
}
