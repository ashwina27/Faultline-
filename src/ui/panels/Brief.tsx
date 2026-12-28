import { useState } from 'react';
import type { PanelProps } from '../Workspace';
import { buildBrief, compile, toText } from '../../engine/brief';
import { doneTest } from '../../engine/acceptance';
import { newId } from '../../engine/analyse';
import { CopyButton, Section } from '../kit';

const STATE = { confirmed: 'Confirmed', edited: 'Edited by you', added: 'Added by you' };

export function Brief({ session, a, change }: PanelProps) {
  const sections = buildBrief(a, session.brief), groups = doneTest(a.requirements, session.done), b = session.brief, d = session.done;
  const setBrief = (x: Partial<typeof b>) => change({ ...session, brief: { ...b, ...x } }), setDone = (x: Partial<typeof d>) => change({ ...session, done: { ...d, ...x } });
  const all = groups.flatMap((g) => g.tests), ticked = all.filter((t) => t.checked).length;
  const edited = Object.keys(b.edits).length || b.removed.length || b.added.length;
  return (
    <>
      <Section title="Project brief" note="Built from confirmed points only. Your own changes are labelled, so nobody mistakes them for the client’s words." actions={<><CopyButton text={() => toText(compile(session, a, false))}>Copy brief</CopyButton>{edited ? <button type="button" className="btn ghost small" onClick={() => setBrief({ edits: {}, removed: [], added: [] })}>Undo my edits</button> : null}</>}>
        <div className="brief">{sections.map((s) => (
          <section key={s.id}><h3>{s.title}</h3>
            <ul>{s.lines.map((l) => <li key={l.id} className={`l-${l.state}`}>
              <Line value={l.text} label={`${s.title}: ${l.text}`} save={(t) => (l.state === 'added' ? setBrief({ added: b.added.map((x) => (x.id === l.id ? { ...x, text: t } : x)) }) : setBrief({ edits: { ...b.edits, [l.id]: t } }))} />
              {l.state !== 'tbc' && <span className="state" title={l.quote ? `Client: “${l.quote}”` : undefined}>{STATE[l.state]}</span>}
              <button type="button" className="plain" aria-label={`Remove ${l.text}`} onClick={() => (l.state === 'added' ? setBrief({ added: b.added.filter((x) => x.id !== l.id) }) : setBrief({ removed: [...b.removed, l.id] }))}>Remove</button></li>)}
              {!s.lines.length && <li className="none">Nothing here yet.</li>}</ul>
            <Add label={`Add to ${s.title}`} add={(text) => setBrief({ added: [...b.added, { id: newId('u'), section: s.id, text }] })} />
          </section>))}</div>
      </Section>
      <Section title="Done Test" note={all.length ? `A checklist for each confirmed deliverable. ${ticked} of ${all.length} done.` : 'A checklist appears here once a deliverable is confirmed.'} actions={all.length ? <CopyButton text={() => groups.map((g) => `${g.title}\n${g.tests.map((t) => `[${t.checked ? 'x' : ' '}] ${t.text}`).join('\n')}`).join('\n\n')}>Copy checklist</CopyButton> : undefined}>
        <div className="done">{groups.map((g) => (
          <section key={g.id}><h3>{g.title}</h3>{g.quote && <p className="from">Client: “{g.quote}”</p>}
            <ul>{g.tests.map((t) => <li key={t.id}><input type="checkbox" id={`t-${t.id}`} checked={t.checked} aria-label={`Done: ${t.text}`} onChange={(e) => setDone({ checked: { ...d.checked, [t.id]: e.target.checked } })} />
              <Line value={t.text} label={`Test: ${t.text}`} save={(x) => (t.added ? setDone({ added: d.added.map((y) => (y.id === t.id ? { ...y, text: x } : y)) }) : setDone({ edits: { ...d.edits, [t.id]: x } }))} />
              {(t.added || t.edited) && <span className="state">{t.added ? STATE.added : STATE.edited}</span>}
              <button type="button" className="plain" aria-label={`Remove test ${t.text}`} onClick={() => (t.added ? setDone({ added: d.added.filter((y) => y.id !== t.id) }) : setDone({ removed: [...d.removed, t.id] }))}>Remove</button></li>)}</ul>
            <Add label={`Add a test for ${g.title}`} add={(text) => setDone({ added: [...d.added, { id: newId('t'), group: g.id, text }] })} /></section>))}
          {!groups.length && <Add label="Add your own check" add={(text) => setDone({ added: [...d.added, { id: newId('t'), group: 'own', text }] })} />}</div>
      </Section>
      <Section title="Who Owes What" note="Only what the client said. If nobody is named, it stays Unassigned.">
        <div className="owes">{(['Client', 'Builder', 'Unassigned'] as const).map((o) => <section key={o} className={`o-${o.toLowerCase()}`}><h3>{o}</h3><ul>{a.owners[o].map((x) => <li key={x.id}>{x.text}{x.quote && <q>{x.quote}</q>}</li>)}{!a.owners[o].length && <li className="none">{o === 'Unassigned' ? 'Everything has an owner.' : 'Nothing agreed yet.'}</li>}</ul></section>)}</div>
      </Section>
    </>
  );
}
function Line({ value, label, save }: { value: string; label: string; save: (t: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  const done = () => { if (text !== null && text.trim() && text.trim() !== value) save(text.trim()); setText(null); };
  return <span className="grow" data-value={text ?? value}><textarea rows={1} aria-label={label} value={text ?? value} maxLength={600} onChange={(e) => setText(e.target.value.replace(/\n/g, ' '))} onBlur={done} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } if (e.key === 'Escape') { e.preventDefault(); setText(null); } }} /></span>;
}
function Add({ label, add }: { label: string; add: (t: string) => void }) {
  const [t, setT] = useState('');
  return <form className="add" onSubmit={(e) => { e.preventDefault(); if (t.trim()) { add(t.trim()); setT(''); } }}><input aria-label={label} placeholder={label} value={t} maxLength={600} onChange={(e) => setT(e.target.value)} /><button type="submit" className="btn ghost small" disabled={!t.trim()}>Add</button></form>;
}
