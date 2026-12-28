import { useEffect, useMemo, useRef, useState } from 'react';
import { MAX_LENGTH, analyse, newSession, syncNumbers } from '../engine/analyse';
import { SAMPLES } from '../engine/samples';
import type { Analysis, Session } from '../engine/types';
import { compile, toJson, toMarkdown, toText } from '../engine/brief';
import { useStore } from '../state/store';
import { CopyButton, Dial, Marked, Poster, download } from './kit';
import { Review } from './panels/Review';
import { Brief } from './panels/Brief';
import { Ask } from './panels/Ask';
import { Update } from './panels/Update';
import { Start } from './panels/Start';

export interface PanelProps { session: Session; a: Analysis; change: (s: Session) => void; pick: (id: string | null) => void; picked: string | null; go: (t: Tab) => void }
const TABS = [['review', 'Review'], ['brief', 'Brief'], ['ask', 'Ask'], ['update', 'Update'], ['start', 'Start check']] as const;
export type Tab = (typeof TABS)[number][0];

export function Workspace() {
  const store = useStore();
  const [undo, setUndo] = useState<{ text: string; session: Session } | null>(null);
  const timer = useRef(0);
  const forget = (s: Session, text: string) => { store.remove(s.id); setUndo({ text, session: s }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setUndo(null), 9000); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="work">
      {!store.saved && <p className="warn" role="alert">This browser is blocking storage or is full, so this work will be lost when you close the tab. Export the brief to keep it.</p>}
      {store.session ? <Open key={store.session.id} session={store.session} change={store.update} close={() => store.open(null)} clear={() => forget(store.session!, 'Analysis cleared.')} />
        : <Paste list={store.list} start={(t) => store.add(syncNumbers(newSession(t)))} open={store.open} remove={(s) => forget(s, 'Saved analysis deleted.')} />}
      <div className="toast-area" role="status">{undo && <div className="toast">{undo.text}<button type="button" onClick={() => { store.add(undo.session); setUndo(null); }}>Undo</button></div>}</div>
    </div>
  );
}

const nameOf = (s: Session) => s.title || s.request.replace(/\s+/g, ' ').slice(0, 64);
const when = (iso: string) => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); };

function Paste({ list, start, open, remove }: { list: Session[]; start: (t: string) => void; open: (id: string) => void; remove: (s: Session) => void }) {
  const [text, setText] = useState(''), [error, setError] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const submit = () => {
    if (!/[\p{L}]{2}/u.test(text)) { setError('Paste a request with some words in it first.'); box.current?.focus(); return; }
    if (text.length > MAX_LENGTH) { setError(`This is ${(text.length - MAX_LENGTH).toLocaleString()} characters over the limit. Remove part of it, then try again.`); box.current?.focus(); return; }
    start(text);
  };
  return (
    <div className="paste">
      <Poster back />
      <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <h1><label htmlFor="request">Paste the client’s request</label></h1>
        <textarea id="request" ref={box} value={text} rows={11} placeholder="An email, a chat message or meeting notes. English only for now." aria-invalid={!!error} aria-describedby="request-note" onChange={(e) => { setText(e.target.value); setError(''); }} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(); }} />
        <div className="paste-foot"><button type="submit" className="btn">Analyse request</button>{text && <button type="button" className="btn ghost" onClick={() => { setText(''); setError(''); box.current?.focus(); }}>Clear text</button>}
          <p id="request-note" className={error ? 'error' : ''} role={error ? 'alert' : undefined}>{error || `${text.length.toLocaleString()} of ${MAX_LENGTH.toLocaleString()} characters. The text stays in this browser.`}</p></div>
      </form>
      <aside>
        <h2>Or try a sample</h2>
        <ul className="samples">{SAMPLES.map((s) => <li key={s.id}><button type="button" onClick={() => { setText(s.text); setError(''); box.current?.focus(); }}><b>{s.name}</b><span>{s.text}</span></button></li>)}</ul>
        {list.length > 0 && <><h2>Saved in this browser</h2><ul className="saved">{list.map((s) => <li key={s.id}><button type="button" onClick={() => open(s.id)}><b>{nameOf(s)}</b><span>{when(s.updatedAt)}</span></button><button type="button" className="plain" aria-label={`Delete ${nameOf(s)}`} onClick={() => remove(s)}>Delete</button></li>)}</ul></>}
      </aside>
    </div>
  );
}

function Open({ session, change, close, clear }: { session: Session; change: (s: Session) => void; close: () => void; clear: () => void }) {
  const a = useMemo(() => analyse(session), [session]);
  const [tab, setTab] = useState<Tab>('review'), [picked, setPicked] = useState<string | null>(null), [editing, setEditing] = useState<string | null>(null), [format, setFormat] = useState('md'), [error, setError] = useState('');
  const source = useRef<HTMLDivElement>(null), tabs = useRef<HTMLDivElement>(null);
  const row = a.requirements.find((r) => r.id === picked);
  const active = row?.evidence?.source === 'request' ? [row.evidence, ...row.also.filter((e) => e.source === 'request')].map(({ start, end }) => ({ start, end })) : [];
  const spans = useMemo(() => [
    ...a.requirements.filter((r) => r.evidence?.source === 'request' && r.kind !== 'vague').map((r) => ({ id: r.id, start: r.evidence!.start, end: r.evidence!.end, kind: r.status === 'Confirmed' ? 'q-confirmed' : 'q-unclear' })),
    ...a.vague.map((v) => ({ id: a.requirements.find((r) => r.kind === 'vague' && r.key === v.key && r.evidence?.start === v.start)?.id ?? '', start: v.start, end: v.end, kind: v.clarifiedBy ? 'q-settled' : 'q-vague' })),
  ], [a]);
  useEffect(() => { if (picked) source.current?.querySelector('mark.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [picked]);
  const pick = (id: string | null) => setPicked(id || null);
  const go = (t: Tab) => { setTab(t); tabs.current?.scrollIntoView({ block: 'start' }); };
  const pickFromSource = (id: string) => { if (!id) return; setPicked(id); setTab('review'); requestAnimationFrame(() => document.getElementById(`req-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })); };
  const save = () => {
    const files = { md: ['md', toMarkdown(compile(session, a)), 'text/markdown'], txt: ['txt', toText(compile(session, a)), 'text/plain'], json: ['json', toJson(session, a), 'application/json'] } as Record<string, [string, string, string]>;
    const [ext, text, type] = files[format];
    download(`${(session.title || 'project-brief').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project-brief'}.${ext}`, text, type);
  };
  const reanalyse = () => {
    if (editing === null) return;
    if (!/[\p{L}]{2}/u.test(editing)) { setError('The request needs some words in it.'); return; }
    if (editing.length > MAX_LENGTH) { setError(`Keep it under ${MAX_LENGTH.toLocaleString()} characters.`); return; }
    /* Quotes point at the old text, so replies and edits start again with the new one. */
    const fresh = syncNumbers(newSession(editing));
    change({ ...fresh, id: session.id, createdAt: session.createdAt, title: session.title, tone: session.tone, gate: session.gate }); setEditing(null); setError(''); setPicked(null);
  };
  const work = session.changes.length > 0 || Object.keys(session.brief.edits).length > 0 || session.brief.added.length > 0;
  const pending = session.changes.filter((c) => c.status === 'pending').length;
  const badge: Partial<Record<Tab, number>> = { ask: a.questions.length, update: pending };
  const props: PanelProps = { session, a, change, pick, picked, go };
  return (
    <>
      <div className="summary">
        <Dial total={a.completeness.total} parts={a.completeness.categories} size={104} />
        <div className="sum-main">
          <label className="sr" htmlFor="title">Project name</label>
          <input id="title" className="title" value={session.title} placeholder="Name this project" maxLength={90} onChange={(e) => change({ ...session, title: e.target.value })} />
          <p className={`verdict ${a.gate.ready ? 'yes' : 'no'}`}><strong>{a.gate.verdict}</strong><span>{a.gate.ready ? 'Every blocker you chose is settled.' : `${a.gate.reasons.length} ${a.gate.reasons.length === 1 ? 'thing blocks' : 'things block'} the start.`}</span></p>
        </div>
        <div className="sum-actions">
          <CopyButton className="btn small" text={() => toText(compile(session, a))}>Copy whole brief</CopyButton>
          <span className="export"><label className="sr" htmlFor="format">Export format</label><select id="format" value={format} onChange={(e) => setFormat(e.target.value)}><option value="md">Markdown</option><option value="txt">Plain text</option><option value="json">JSON</option></select><button type="button" className="btn ghost small" onClick={save}>Export</button></span>
          <button type="button" className="btn ghost small" onClick={close}>New request</button>
          <button type="button" className="btn ghost small" onClick={clear}>Reset</button>
        </div>
      </div>
      {a.notices.map((n) => <p key={n} className="warn">{n}</p>)}
      <div className="bench">
        <aside className="source" aria-label="Original request">
          <div className="source-head"><h2>Original request</h2>{editing === null && <button type="button" className="plain" onClick={() => setEditing(session.request)}>Edit</button>}</div>
          {editing === null ? <div className="paper" ref={source} tabIndex={0} aria-label="Request text"><Marked text={session.request} spans={spans} active={active} onPick={pickFromSource} /></div> : (
            <div className="edit-source"><label className="sr" htmlFor="edit-request">Edit the request</label><textarea id="edit-request" rows={12} value={editing} onChange={(e) => { setEditing(e.target.value); setError(''); }} />
              {error ? <p className="error" role="alert">{error}</p> : work && <p className="hint">Analysing again removes the replies and brief edits, because their quotes point at the old text.</p>}
              <div className="row"><button type="button" className="btn small" onClick={reanalyse}>Analyse again</button><button type="button" className="btn ghost small" onClick={() => { setEditing(null); setError(''); }}>Cancel</button></div></div>)}
          <ul className="key"><li><mark className="q-confirmed">Quoted</mark></li><li><mark className="q-unclear">Unclear</mark></li><li><mark className="q-vague">Vague word</mark></li></ul>
          {row?.evidence?.source === 'reply' && <p className="hint">This point comes from a client reply: “{row.evidence.quote}”</p>}
        </aside>
        <div className="desk">
          <div className="tabs" role="tablist" aria-label="Steps" ref={tabs} onKeyDown={(e) => { const i = TABS.findIndex(([t]) => t === tab), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const n = TABS[(i + d + TABS.length) % TABS.length][0]; setTab(n); document.getElementById(`tab-${n}`)?.focus(); } }}>
            {TABS.map(([id, name]) => <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls="panel" tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>{name}{badge[id] ? <span className="count">{badge[id]}</span> : null}</button>)}
          </div>
          <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {tab === 'review' && <Review {...props} />}{tab === 'brief' && <Brief {...props} />}{tab === 'ask' && <Ask {...props} />}{tab === 'update' && <Update {...props} />}{tab === 'start' && <Start {...props} />}
          </div>
        </div>
      </div>
    </>
  );
}
