import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Film } from '../scene/film';
import { detectTier, savedTier, saveTier } from '../scene/quality';
import type { Tier } from '../scene/quality';
import { analyse, analyseText, newSession, syncNumbers } from '../engine/analyse';
import { addReply } from '../engine/replies';
import { BAKERY, SAMPLES } from '../engine/samples';
import type { Analysis, CheckerName } from '../engine/types';
import { Marked, Poster, RiskTag, StatusTag } from './kit';
import { stop, t } from '../i18n';

const LINE = SAMPLES[0].text;
const CHECKS: [CheckerName, string][] = [['Scope', 'What is being built?'], ['Time', 'When is it due?'], ['Content', 'Who has the photos?'], ['Owner', 'Who does what?'], ['Done', 'When is it finished?']];

/** Every panel shows what the engine really returns for these requests. Nothing here is typed in by hand. */
function demo() {
  const a = analyseText(LINE);
  const s = syncNumbers(newSession(LINE, '1970-01-01T00:00:00.000Z')), qs = analyse(s).questions;
  const first = qs[0], due = qs.find((q) => q.key === 'timeline.deadline')!, answer = `${first.number}B, ${due.number}: 15 January 2027`;
  const after = addReply(s, answer, '1970-01-01T00:00:00.000Z');
  const bakery = analyseText(BAKERY.request);
  return { a, first, answer, changes: after.changes, bakery, quoted: bakery.requirements.filter((r) => r.status === 'Confirmed' && r.evidence) };
}
/** `shot` is where the camera rests in the film. It flies past the shots in between without stopping. */
interface Chapter { id: string; shot: number; name: string; title: string; text: string; panel?: ReactNode; buttons?: boolean }
const chapters = ({ a, first, answer, changes, bakery, quoted }: ReturnType<typeof demo>): Chapter[] => {
  const tree = a.tree[0];
  return [
    { id: 'start', shot: 0, name: 'Start', title: 'Other tools summarize requests. Faultline finds where they’ll crack.', text: 'Paste a client message. See what is confirmed, what is vague and what nobody has said.', buttons: true },
    { id: 'words', shot: 2, name: 'Vague words', title: 'How modern? How quickly?', text: 'Each vague word gets two readings. Neither is picked for you.', panel: <><p className="said"><Marked text={LINE} spans={a.vague.map((v) => ({ id: v.term, start: v.start, end: v.end, kind: 'q-vague' }))} /></p>
      <ul className="p-words">{a.vague.map((v) => <li key={v.start}><b>“{v.quote}”</b><span>{t(v.readings[0])}</span><i>{t('or')}</i><span>{t(v.readings[1])}</span></li>)}</ul></> },
    { id: 'checkers', shot: 3, name: 'Five checkers', title: 'Five checkers, one judge.', text: 'Each ring of the machine is one check. This is the result for that one line.', panel: <><ul className="p-checks">{CHECKS.map(([name, ask]) => { const c = a.checkers.find((x) => x.name === name)!; return <li key={name} data-ring={name}><b>{t(name)}</b><span>{t(ask)}</span><em className={c.state === 'Clear' ? 'ok' : ''}>{t(c.state === 'Clear' ? 'Clear' : c.state === 'Open' ? 'Open, not blocking' : 'Blocked')}</em></li>; })}</ul>
      <p className="p-judge"><b>{t('Judge')}</b><strong>{t(a.gate.verdict)}</strong><span>{t('Failing rules: {n} of {m}.', { n: a.gate.reasons.length, m: a.gate.reasons.length + a.gate.passed.length })}</span></p></> },
    { id: 'answers', shot: 6, name: 'Answer-by-Number', title: 'The client answers in one line.', text: 'Numbered questions go out. A short reply comes back. You approve each change.', panel: <><p className="p-q"><b>{first.number}</b>{t(first.friendly)}</p><ul className="p-opts">{first.options.map((o) => <li key={o.letter}><b>{o.letter}</b>{t(o.text)}</li>)}</ul>
      <p className="p-reply"><small>{t('Client reply')}</small>{answer}</p><ul className="p-props">{changes.map((c) => <li key={c.id}><span>{t(c.title)}</span><b>{t(c.after)}</b><em>{t('Waiting for approval')}</em></li>)}</ul></> },
    { id: 'tree', shot: 11, name: 'Assumption Tree', title: 'One missing answer spreads.', text: 'The Assumption Tree shows what each open question could affect.', panel: <><p className="p-node"><b>{t(tree.label)}</b><StatusTag status={tree.status} /><RiskTag level={tree.risk.level} /></p>
      <ul className="p-tree">{tree.impacts.map((i) => <li key={i.effect}><b>{t(i.area)}</b><span>{t(i.effect)}{stop()}</span>{i.then && <small>{t('Which could mean')}: {t(i.then)}{stop()}</small>}</li>)}</ul><p className="hint">{t('These are possible impacts, not predictions.')}</p></> },
    { id: 'evidence', shot: 12, name: 'Evidence File', title: 'No quote, no Confirmed.', text: 'Every confirmed point carries the client’s own words and where they are.', panel: <><p className="said"><Marked text={bakery.request} spans={quoted.map((r) => ({ id: r.id, start: r.evidence!.start, end: r.evidence!.end, kind: 'q-confirmed' }))} /></p>
      <ul className="p-props">{quoted.map((r) => <li key={r.id}><span>{r.ref}</span><b>{t(r.label)}</b><em>{t('characters {a} to {b}', { a: r.evidence!.start, b: r.evidence!.end })}</em></li>)}</ul></> },
    { id: 'gate', shot: 13, name: 'Start Gate', title: 'Then you know if you can start.', text: 'The gate stays shut until the answers you care about are settled.', buttons: true, panel: <><p className="p-judge"><strong>{t(a.gate.verdict)}</strong><span>{t('Completeness: {n} of 100', { n: a.completeness.total })}</span></p><ul className="p-list">{a.gate.reasons.map((r) => <li key={r.key}>{t(r.text)}</li>)}</ul></> },
  ];
};

const STEPS: [string, string][] = [['Paste', 'The request stays in its original wording.'], ['Extract and label', 'Deliverables, features, dates and duties are labelled.'], ['Review', 'Check the quotes and edit the brief.'], ['Ask', 'Copy a short list of questions, most important first.'], ['Update', 'Paste the reply and approve each change.'], ['Start check', 'Ready to start or not yet, with reasons.']];
const INDEX: { title: string; items: [string, string, string?][] }[] = [
  { title: 'Read the request', items: [['Vague words', 'Two readings for each'], ['Collision Detector', 'Points that disagree, with a neutral question'], ['Assumption Tree', 'What an open answer could affect'], ['Completeness score', 'Seven areas with visible weights'], ['Risk score', 'High, Medium or Low, with reasons'], ['Second look', 'Sentences the rules may have missed', 'new'], ['Fault Finder', 'A pointer that reads positions in the text', 'new']] },
  { title: 'Agree with the client', items: [['Client answer link', 'The client taps answers on a page', 'new'], ['Client Review Sheet', 'The same page as a file that works offline', 'new'], ['English and Hindi', 'For the app and for the questions you send', 'new'], ['WhatsApp and email', 'Opens your app with the message filled in', 'new'], ['Message tone', 'Friendly or formal'], ['Agreement Sheet', 'One page to print or save as PDF', 'new']] },
  { title: 'Control the changes', items: [['Shortest Path to Start', 'The fewest answers that open the gate', 'new'], ['Decision Ledger', 'What was asked, answered and approved'], ['Scope Creep Meter', 'Added work, in your own hours and rate', 'new'], ['Change note', 'Before, after and the client’s words', 'new'], ['Version Compare', 'What changed between two versions', 'new']] },
  { title: 'Finish cleanly', items: [['Project brief', 'Editable, with your own words marked'], ['Done Test', 'A checklist for each deliverable'], ['Who Owes What', 'Client, builder or unassigned'], ['Assumption Guard', 'Promises in your proposal the client never made'], ['Export', 'Markdown, plain text or JSON']] },
];

export function Home() {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), film = useRef<Film | null>(null);
  const [tier, setTier] = useState<Tier>(() => savedTier() ?? detectTier());
  const [ready, setReady] = useState(false), [at, setAt] = useState(0);
  const d = useMemo(demo, []), list = chapters(d), a: Analysis = d.a;
  const shots = useRef<number[]>([]); shots.current = list.map((c) => c.shot);

  /** Where the camera is, from the chapters above and below the middle of the window. */
  const progress = () => {
    const el = stage.current; if (!el) return { chapter: 0, shot: 0 };
    const parts = el.children, mid = scrollY + innerHeight / 2, s = shots.current;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i] as HTMLElement, c = p.offsetTop + p.offsetHeight / 2 + el.offsetTop, n = parts[i + 1] as HTMLElement | undefined;
      if (!n) return { chapter: i, shot: s[i] };
      const next = n.offsetTop + n.offsetHeight / 2 + el.offsetTop;
      if (mid < next) { const f = Math.max(0, (mid - c) / (next - c)); return { chapter: i + f, shot: s[i] + (s[i + 1] - s[i]) * f }; }
    }
    return { chapter: 0, shot: 0 };
  };

  useEffect(() => {
    if (tier === 'off' || !canvas.current) { setReady(false); return; }
    let gone = false;
    const c = canvas.current;
    const lost = (e: Event) => { e.preventDefault(); setTier('off'); };
    c.addEventListener('webglcontextlost', lost);
    /* The 3D code loads after the words are on screen. */
    Promise.all([import('../scene/film'), document.fonts?.load('800 40px "Archivo Variable"').catch(() => null)]).then(([m]) => {
      if (gone) return;
      try { film.current = m.createFilm(c, tier, () => setTier((v) => (v === 'high' ? 'medium' : 'low'))); film.current.setProgress(progress().shot); setReady(true); (window as never as { __film?: Film }).__film = film.current; } catch { setTier('off'); }
    }).catch(() => !gone && setTier('off'));
    return () => { gone = true; c.removeEventListener('webglcontextlost', lost); film.current?.dispose(); film.current = null; setReady(false); };
  }, [tier]);

  useEffect(() => {
    let queued = 0;
    const run = () => { queued = 0; const p = progress(); film.current?.setProgress(p.shot); setAt(Math.round(p.chapter)); };
    const on = () => { queued ||= requestAnimationFrame(run); };
    addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); run();
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(queued); };
  }, []);
  const go = (i: number) => { const el = stage.current?.children[i] as HTMLElement | undefined; el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' }); };
  const choose = (v: Tier | 'auto') => { if (v === 'auto') { saveTier(null); setTier(detectTier()); } else { saveTier(v); setTier(v); } };

  return (
    <div className="home">
      <div className="sky" aria-hidden="true">
        <Poster hidden={ready} />
        {tier !== 'off' && <canvas key={tier === 'high' ? 'hi' : 'lo'} ref={canvas} className={ready ? 'in' : ''} />}
        <div className="veil left on" />
      </div>
      <div className="film" ref={stage}>
        {list.map((c, i) => (
          <section key={c.id} id={`ch-${c.id}`} data-name={t(c.name)} className={`chapter ${i === at ? 'now' : ''}`} aria-labelledby={`h-${c.id}`}>
            <div className="say">
              {i === 0 ? <h1 id={`h-${c.id}`}>{t(c.title)}</h1> : <h2 id={`h-${c.id}`}>{t(c.title)}</h2>}
              <p>{t(c.text)}</p>
              {c.panel && <div className="panel">{c.panel}</div>}
              {c.buttons && <div className="row"><a className="btn" href="#workspace">{t('Start checking')}</a><a className="btn ghost" href="#replay">{t('Replay the Drift')}</a></div>}
            </div>
          </section>
        ))}
      </div>
      <nav className="dots" aria-label={t('Story progress')}>
        {list.map((c, n) => <button key={c.id} type="button" aria-label={t(c.name)} aria-current={at === n ? 'step' : undefined} onClick={() => go(n)} />)}
      </nav>

      <div className="after">
        <section className="feats" id="features">
          <h2>{t('What Faultline does for you')}</h2>
          <div className="big">
            <a href="#workspace" className="f-proof"><h3>{t('Every point has its proof')}</h3><p>{t('A point is Confirmed only when it carries the client’s exact words. The rest is Unclear or Missing.')}</p>
              <ul className="mini">{a.requirements.slice(0, 3).map((r) => <li key={r.id}><b>{t(r.label)}</b><StatusTag status={r.status} /></li>)}</ul></a>
            <a href="#workspace"><h3>{t('Questions your client can answer in a minute')}</h3><p>{t('Lettered options, in English or Hindi. The reply is read by number, and nothing changes until you approve it.')}</p><p className="mono">{d.answer}</p></a>
            <a href="#workspace"><h3>{t('A clear yes or no before you start')}</h3><p>{t('The Start Gate lists what still blocks the work, by rules you choose.')}</p><p className="verdict no"><strong>{t(a.gate.verdict)}</strong></p></a>
          </div>
          <div className="index">{INDEX.map((g) => <section key={g.title}><h3>{t(g.title)}</h3><ul>{g.items.map(([name, text, fresh]) => <li key={name}><a href="#workspace"><b>{t(name)}{fresh && <i>{t('New')}</i>}</b><span>{t(text)}</span></a></li>)}</ul></section>)}</div>
        </section>
        <section className="why">
          <div><h2>{t('Small gaps become rework')}</h2><p>{t('Requests arrive as a short chat or email. Pages, dates and the meaning of “done” are often left out. The builder guesses, the client expects something else, and it shows up late.')}</p>
            <p className="cite">{t('PMI reported in 2014 that 47% of unsuccessful projects miss their goals because of inaccurate requirements management. The study covers organisations in general, not freelancers.')} <a href="https://www.pmi.org/learning/thought-leadership/pulse/core-competency-project-program-success">{t('Source: PMI')}</a></p></div>
          <ol className="how">{STEPS.map(([name, text]) => <li key={name}><b>{t(name)}</b><span>{t(text)}</span></li>)}</ol>
        </section>
        <section className="ways">
          {([['replay', 'Replay the Drift', 'A fictional bakery changes its mind four times. Press play and watch the plan move.'], ['crack', 'Try to Crack It', 'Reword a vague request and compare the two results side by side.'], ['scorecard', 'Scorecard', 'Built-in test requests, run in your browser, with the failures left in.']] as const).map(([id, name, text]) => <a key={id} href={`#${id}`}><h3>{t(name)}</h3><p>{t(text)}</p></a>)}
        </section>
        <footer>
          <p>{t('Your text stays in this browser. Faultline has no login, no server and no paid AI service. Its rules can misread language, so a person approves every change.')}</p>
          <label>{t('3D detail')} <select value={savedTier() ?? 'auto'} onChange={(e) => choose(e.target.value as Tier | 'auto')} key={tier}><option value="auto">{t('Automatic')}</option><option value="high">{t('Full')}</option><option value="medium">{t('Lighter')}</option><option value="low">{t('Still')}</option><option value="off">{t('Off')}</option></select></label>
        </footer>
      </div>
    </div>
  );
}
