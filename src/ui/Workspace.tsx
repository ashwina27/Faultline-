import { useEffect, useMemo, useRef, useState } from 'react';
import { MAX_LENGTH, analyse, newSession, syncNumbers } from '../engine/analyse';
import { SAMPLES } from '../engine/samples';
import type { Analysis, Session } from '../engine/types';
import { compile, toJson, toMarkdown, toText } from '../engine/brief';
import { useStore } from '../state/store';
import { CopyButton, Dial, Marked, download } from './kit';
import { locale, t } from '../i18n';
import { Review } from './panels/Review';
import { Brief } from './panels/Brief';
import { Ask } from './panels/Ask';
import { Update } from './panels/Update';
import { Start } from './panels/Start';
import { Compare } from './panels/Compare';
import { addReply } from '../engine/replies';
import { PLACES, SAMPLE, SAMPLE_REPLY } from './places';
import type { Tab } from './places';
export type { Tab };

export interface PanelProps { session: Session; a: Analysis; change: (s: Session) => void; pick: (id: string | null) => void; picked: string | null; go: (t: Tab) => void }
const TABS: [Tab, string][] = [['review', 'Review'], ['brief', 'Brief'], ['ask', 'Ask'], ['update', 'Update'], ['start', 'Start check'], ['compare', 'Compare']];

export function Workspace({ feature }: { feature?: string }) {
  const store = useStore();
  const [undo, setUndo] = useState<{ text: string; session: Session } | null>(null);
  const timer = useRef(0);
  const forget = (s: Session, text: string) => { store.remove(s.id); setUndo({ text, session: s }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setUndo(null), 9000); };
  useEffect(() => () => clearTimeout(timer.current), []);
  /* A feature link needs a request to show. Without one it opens the sample, with a reply waiting for approval. */
  useEffect(() => {
    if (!feature || !PLACES[feature] || store.session) return;
    const old = store.list.find((s) => s.request === SAMPLE);
    if (old) store.open(old.id); else store.add(addReply({ ...syncNumbers(newSession(SAMPLE)), title: t('Sample project') }, `${SAMPLE_REPLY}. We also want a photo gallery.`));
  }, [feature]);
  return (
    <div className="work">
      {!store.saved && <p className="warn" role="alert">{t('This browser is blocking storage or is full, so this work will be lost when you close the tab. Export the brief to keep it.')}</p>}
      {store.session ? <Open key={store.session.id} feature={feature} session={store.session} list={store.list} change={store.update} close={() => store.open(null)} clear={() => forget(store.session!, t('Analysis cleared.'))} />
        : <Paste list={store.list} start={(t) => store.add(syncNumbers(newSession(t)))} open={store.open} remove={(s) => forget(s, t('Saved analysis deleted.'))} />}
      <div className="toast-area" role="status">{undo && <div className="toast">{undo.text}<button type="button" onClick={() => { store.add(undo.session); setUndo(null); }}>{t('Undo')}</button></div>}</div>
    </div>
  );
}

const nameOf = (s: Session) => s.title || s.request.replace(/\s+/g, ' ').slice(0, 64);
const when = (iso: string) => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); };

function Paste({ list, start, open, remove }: { list: Session[]; start: (t: string) => void; open: (id: string) => void; remove: (s: Session) => void }) {
  const [text, setText] = useState(''), [error, setError] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const submit = () => {
    if (!/[\p{L}]{2}/u.test(text)) { setError(t('Paste a request with some words in it first.')); box.current?.focus(); return; }
    if (text.length > MAX_LENGTH) { setError(t('This is {n} characters over the limit. Remove part of it, then try again.', { n: (text.length - MAX_LENGTH).toLocaleString() })); box.current?.focus(); return; }
    start(text);
  };
  return (
    <div className="paste">
      <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <h1><label htmlFor="request">{t('Paste the client’s request')}</label></h1>
        <textarea id="request" ref={box} value={text} rows={7} placeholder={t('An email or a chat, in English')} aria-invalid={!!error} aria-describedby="request-note" onChange={(e) => { setText(e.target.value); setError(''); }} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(); }} />
        <div className="paste-foot"><button type="submit" className="btn">{t('Analyse request')}</button>{text && <button type="button" className="btn ghost" onClick={() => { setText(''); setError(''); box.current?.focus(); }}>{t('Clear text')}</button>}
          <p id="request-note" className={error ? 'error' : ''} role={error ? 'alert' : undefined}>{error || t('Your text stays in this browser.')}</p></div>
      </form>
      <aside>
        <h2>{t('Or try a sample')}</h2>
        <ul className="samples">{SAMPLES.map((s) => <li key={s.id}><button type="button" onClick={() => { setText(s.text); setError(''); box.current?.focus(); }}>{t(s.name)}</button></li>)}</ul>
        {list.length > 0 && <><h2>{t('Saved in this browser')}</h2><ul className="saved">{list.map((s) => <li key={s.id}><button type="button" onClick={() => open(s.id)}><b>{nameOf(s)}</b><span>{when(s.updatedAt)}</span></button><button type="button" className="plain" aria-label={t('Delete {x}', { x: nameOf(s) })} onClick={() => remove(s)}>{t('Delete')}</button></li>)}</ul></>}
      </aside>
    </div>
  );
}

function Open({ feature, session, list, change, close, clear }: { feature?: string; session: Session; list: Session[]; change: (s: Session) => void; close: () => void; clear: () => void }) {
  const a = useMemo(() => analyse(session), [session]);
  const [tab, setTab] = useState<Tab>('review'), [picked, setPicked] = useState<string | null>(null), [editing, setEditing] = useState<string | null>(null), [format, setFormat] = useState('md'), [error, setError] = useState('');
  const source = useRef<HTMLDivElement>(null), tabs = useRef<HTMLDivElement>(null);
  const row = a.requirements.find((r) => r.id === picked);
  const active = row?.evidence?.source === 'request' ? [row.evidence, ...row.also.filter((e) => e.source === 'request')].map(({ start, end }) => ({ start, end })) : [];
  const spans = useMemo(() => [
    ...a.requirements.filter((r) => r.evidence?.source === 'request' && r.kind !== 'vague').map((r) => ({ id: r.id, start: r.evidence!.start, end: r.evidence!.end, kind: r.status === 'Confirmed' ? 'q-confirmed' : 'q-unclear', ref: r.ref, status: r.status })),
    ...a.vague.map((v) => { const r = a.requirements.find((x) => x.kind === 'vague' && x.key === v.key && x.evidence?.start === v.start); return { id: r?.id ?? '', start: v.start, end: v.end, kind: v.clarifiedBy ? 'q-settled' : 'q-vague', ref: r?.ref, status: r?.status }; }),
  ], [a]);
  useEffect(() => { if (picked) source.current?.querySelector('mark.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [picked]);
  useEffect(() => {
    const place = feature ? PLACES[feature] : undefined; if (!place) return;
    setTab(place[0]); if (feature === 'risk' || feature === 'category') setPicked(a.requirements.find((r) => (feature === 'risk' ? r.risk.level === 'High' : r.kind !== 'vague' && r.category === 'Functionality' && r.evidence) || false)?.id ?? null);
    /* Two frames: one for the new step to appear, one for its size to settle. */
    const wait = setTimeout(() => {
      const el = document.getElementById(`at-${place[1]}`) ?? document.getElementById('panel'); if (!el) return;
      if (el instanceof HTMLDetailsElement) el.open = true;
      ((feature === 'risk' || feature === 'category') && document.querySelector('.reqs .open') || el).scrollIntoView({ block: 'start', behavior: 'instant' }); el.classList.add('here'); if (feature === 'language') document.getElementById('msg-lang')?.focus({ preventScroll: true });
    }, 120);
    return () => clearTimeout(wait);
  }, [feature]);
  const pick = (id: string | null) => setPicked(id || null);
  const go = (t: Tab) => { setTab(t); tabs.current?.scrollIntoView({ block: 'start' }); };
  const pickFromSource = (id: string) => { if (!id) return; setPicked(id); setTab('review'); requestAnimationFrame(() => document.getElementById(`req-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })); };
  const save = () => {
    const files = { md: ['md', toMarkdown(compile(session, a, true, t)), 'text/markdown'], txt: ['txt', toText(compile(session, a, true, t)), 'text/plain'], json: ['json', toJson(session, a), 'application/json'] } as Record<string, [string, string, string]>;
    const [ext, text, type] = files[format];
    download(`${(session.title || 'project-brief').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project-brief'}.${ext}`, text, type);
  };
  const reanalyse = () => {
    if (editing === null) return;
    if (!/[\p{L}]{2}/u.test(editing)) { setError(t('The request needs some words in it.')); return; }
    if (editing.length > MAX_LENGTH) { setError(t('Keep it under {n} characters.', { n: MAX_LENGTH.toLocaleString() })); return; }
    /* Quotes point at the old text, so replies and edits start again with the new one. */
    const fresh = syncNumbers(newSession(editing));
    change({ ...fresh, id: session.id, createdAt: session.createdAt, title: session.title, tone: session.tone, gate: session.gate, previous: session.request }); setEditing(null); setError(''); setPicked(null);
  };
  const work = session.changes.length > 0 || Object.keys(session.brief.edits).length > 0 || session.brief.added.length > 0;
  const pending = session.changes.filter((c) => c.status === 'pending').length;
  const badge: Partial<Record<Tab, number>> = { ask: a.questions.length, update: pending };
  const props: PanelProps = { session, a, change, pick, picked, go };
  return (
    <>
      <h1 className="sr">{t('Workspace')}</h1>
      <div className="summary">
        <Dial total={a.completeness.total} parts={a.completeness.categories} size={104} />
        <div className="sum-main">
          <label className="sr" htmlFor="title">{t('Project name')}</label>
          <input id="title" className="title" value={session.title} placeholder={t('Name this project')} maxLength={90} onChange={(e) => change({ ...session, title: e.target.value })} />
          <p className={`verdict ${a.gate.ready ? 'yes' : 'no'}`}><strong>{t(a.gate.verdict)}</strong><span>{a.gate.ready ? t('Every blocker you chose is settled.') : t('Points that block the start: {n}.', { n: a.gate.reasons.length })}</span></p>
        </div>
        <div className="sum-actions">
          <CopyButton className="btn small" text={() => toText(compile(session, a, true, t))}>{t('Copy whole brief')}</CopyButton>
          <span className="export"><label className="sr" htmlFor="format">{t('Export format')}</label><select id="format" value={format} onChange={(e) => setFormat(e.target.value)}><option value="md">{t('Markdown')}</option><option value="txt">{t('Plain text')}</option><option value="json">{t('JSON')}</option></select><button type="button" className="btn ghost small" onClick={save}>{t('Export')}</button></span>
          <button type="button" className="plain" onClick={close}>{t('New request')}</button>
          <button type="button" className="plain" onClick={clear}>{t('Reset')}</button>
        </div>
      </div>
      {a.notices.map((n) => <p key={n} className="warn">{t(n)}</p>)}
      <div className="bench">
        <aside className="source" aria-label={t('Original request')}>
          <div className="source-head"><h2>{t('Original request')}</h2>{editing === null && <button type="button" className="plain" onClick={() => setEditing(session.request)}>{t('Edit')}</button>}</div>
          {editing === null ? <div className="paper" ref={source} tabIndex={0} aria-label={t('Request text')}><Marked text={session.request} spans={spans} active={active} onPick={pickFromSource} /></div> : (
            <div className="edit-source"><label className="sr" htmlFor="edit-request">{t('Edit the request')}</label><textarea id="edit-request" rows={12} value={editing} onChange={(e) => { setEditing(e.target.value); setError(''); }} />
              {error ? <p className="error" role="alert">{error}</p> : work && <p className="hint">{t('Analysing again removes the replies and brief edits, because their quotes point at the old text.')}</p>}
              <div className="row"><button type="button" className="btn small" onClick={reanalyse}>{t('Analyse again')}</button><button type="button" className="btn ghost small" onClick={() => { setEditing(null); setError(''); }}>{t('Cancel')}</button></div></div>)}
          <ul className="key"><li><mark className="q-confirmed">{t('Quoted')}</mark></li><li><mark className="q-unclear">{t('Unclear')}</mark></li><li><mark className="q-vague">{t('Vague word')}</mark></li></ul>
          {row?.evidence?.source === 'reply' && <p className="hint">This point comes from a client reply: “{row.evidence.quote}”</p>}
        </aside>
        <div className="desk">
          <div className="tabs" role="tablist" aria-label={t('Steps')} ref={tabs} onKeyDown={(e) => { const i = TABS.findIndex(([t]) => t === tab), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const n = TABS[(i + d + TABS.length) % TABS.length][0]; setTab(n); document.getElementById(`tab-${n}`)?.focus(); } }}>
            {TABS.map(([id, name]) => <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls="panel" tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>{t(name)}{badge[id] ? <span className="count">{badge[id]}</span> : null}</button>)}
          </div>
          <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {tab === 'review' && <Review {...props} />}{tab === 'brief' && <Brief {...props} />}{tab === 'ask' && <Ask {...props} />}{tab === 'update' && <Update {...props} />}{tab === 'start' && <Start {...props} />}{tab === 'compare' && <Compare {...props} list={list} />}
          </div>
        </div>
      </div>
    </>
  );
}
