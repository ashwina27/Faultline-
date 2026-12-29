import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import type { Film } from '../scene/film';
import { detectTier, savedTier, saveTier } from '../scene/quality';
import type { Tier } from '../scene/quality';
import { analyse, analyseText, newSession, syncNumbers } from '../engine/analyse';
import { addReply, decide } from '../engine/replies';
import { SAMPLES } from '../engine/samples';
import type { CheckerName } from '../engine/types';
import { Poster, StatusTag } from './kit';
import { SAMPLE, SAMPLE_REPLY } from './places';
import { t } from '../i18n';

const LINE = SAMPLES[0].text;
const CHECKS: [CheckerName, string][] = [['Scope', 'What is being built?'], ['Time', 'When is it due?'], ['Content', 'Who has the photos?'], ['Owner', 'Who does what?'], ['Done', 'When is it finished?']];

/** Every panel shows what the engine really returns for these requests. Nothing here is typed in by hand. */
function demo() {
  const a = analyseText(LINE);
  const s = syncNumbers(newSession(LINE, '1970-01-01T00:00:00.000Z')), qs = analyse(s).questions;
  const first = qs[0], due = qs.find((q) => q.key === 'timeline.deadline')!, answer = `${first.number}B, ${due.number}: 15 January 2027`;
  return { a, first, answer };
}
/** `shot` is where the camera rests in the film. It flies past the shots in between without stopping. */
interface Chapter { id: string; shot: number; name: string; title: string; text?: string; panel?: ReactNode; buttons?: boolean }
const chapters = ({ a, first, answer }: ReturnType<typeof demo>): Chapter[] => [
  { id: 'start', shot: 0, name: 'Start', title: 'Other tools summarize requests. Faultline finds where they’ll crack.', buttons: true },
  { id: 'words', shot: 2, name: 'Vague words', title: 'How modern? How quickly?', panel: <ul className="p-words">{a.vague.map((v) => <li key={v.start}><b>“{v.quote}”</b><span>{t(v.readings[0])}</span><i>{t('or')}</i><span>{t(v.readings[1])}</span></li>)}</ul> },
  { id: 'checkers', shot: 3, name: 'Five checkers', title: 'Five checkers, one judge.', panel: <ul className="p-checks">{CHECKS.map(([name, ask]) => { const c = a.checkers.find((x) => x.name === name)!; return <li key={name} className={c.state === 'Clear' ? 'ok' : ''}><b>{t(name)}</b><span>{t(ask)}</span><em>{t(c.state === 'Clear' ? 'Clear' : c.state === 'Open' ? 'Open, not blocking' : 'Blocked')}</em></li>; })}</ul> },
  { id: 'answers', shot: 6, name: 'Answer-by-Number', title: 'The client answers in one line.', panel: <><p className="p-q"><b>{first.number}</b>{t(first.friendly)}</p><ul className="p-opts">{first.options.map((o) => <li key={o.letter}><b>{o.letter}</b>{t(o.text)}</li>)}</ul><p className="p-reply">{answer}</p></> },
  { id: 'gate', shot: 13, name: 'Start Gate', title: 'Then you know if you can start.', buttons: true, panel: <p className="p-judge"><strong>{t(a.gate.verdict)}</strong><span>{t('Completeness: {n} of 100', { n: a.completeness.total })}</span></p> },
];

/** One sample request goes through the whole product. Every value on the way comes from the engine. */
function journey() {
  const time = '1970-01-01T00:00:00.000Z', s = syncNumbers(newSession(SAMPLE, time)), before = analyse(s);
  let next = addReply(s, SAMPLE_REPLY, time); for (const c of next.changes) next = decide(next, c.id, 'approved', time);
  const quoted = before.requirements.filter((r) => r.status === 'Confirmed' && r.evidence);
  return { before, after: analyse(next), proof: quoted.at(-1)!, clash: before.collisions[0], agreed: next.changes[0] };
}
interface Step { verb: string; name: string; icon: string; line: string; live: ReactNode; helpers: [string, string][] }
const steps = ({ before, after, proof, clash, agreed }: ReturnType<typeof journey>): Step[] => [
  { verb: 'Read', name: 'Evidence File', icon: 'evidence', line: 'Proves each point with the client’s own words.', live: <><q>{proof.evidence!.quote}</q><StatusTag status={proof.status} /></>, helpers: [['Vague words', 'vague'], ['Second look', 'second'], ['Completeness score', 'completeness']] },
  { verb: 'Check', name: 'Collision Detector', icon: 'collision', line: 'Catches points that disagree.', live: <><b>{clash.a.evidence.quote}</b><i className="split" aria-hidden="true" /><b>{clash.b.evidence.quote}</b></>, helpers: [['Five Checkers and a Judge', 'checkers'], ['Assumption Tree', 'tree'], ['Risk score', 'risk']] },
  { verb: 'Ask', name: 'Answer-by-Number', icon: 'answer', line: 'The client answers in one line.', live: <b>{SAMPLE_REPLY}</b>, helpers: [['Shortest Path to Start', 'path'], ['Client answer link', 'link'], ['English and Hindi', 'language']] },
  { verb: 'Approve', name: 'Decision Ledger', icon: 'ledger', line: 'Nothing changes until you approve it.', live: <><b>{t(agreed.after)}</b><em>{t('Approved')}</em></>, helpers: [['Scope Creep Meter', 'creep'], ['Change note', 'change'], ['Version Compare', 'compare']] },
  { verb: 'Start', name: 'Start Gate', icon: 'gate', line: 'Says yes only when nothing blocks the work.', live: <><s>{t(before.gate.verdict)}</s><strong>{t(after.gate.verdict)}</strong></>, helpers: [['Assumption Guard', 'guard'], ['Done Test', 'done'], ['Who Owes What', 'owes']] },
];

/** A box lifts off the page and leans towards the mouse or finger. */
const lean = (e: PointerEvent<HTMLElement>) => { const el = e.currentTarget, b = (el.parentElement ?? el).getBoundingClientRect(), at = (v: number) => Math.min(0.5, Math.max(-0.5, v - 0.5)); el.classList.add('up'); el.style.setProperty('--ry', `${at((e.clientX - b.left) / b.width) * 26}deg`); el.style.setProperty('--rx', `${at((e.clientY - b.top) / b.height) * -24}deg`); };
const rest = (e: PointerEvent<HTMLElement>) => { const el = e.currentTarget; el.classList.remove('up'); el.style.removeProperty('--ry'); el.style.removeProperty('--rx'); };
const LIFT = { onPointerDown: lean, onPointerMove: lean, onPointerLeave: rest, onPointerCancel: rest };

export function Home() {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), film = useRef<Film | null>(null);
  const [tier, setTier] = useState<Tier>(() => savedTier() ?? detectTier());
  const [ready, setReady] = useState(false), [at, setAt] = useState(0);
  const d = useMemo(demo, []), trip = useMemo(journey, []), path = steps(trip), list = chapters(d);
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
    Promise.all([import('../scene/film'), document.fonts?.load('700 40px Poppins').catch(() => null)]).then(([m]) => {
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
        <div className={`veil left on ${at > 0 ? 'deep' : ''}`} />
      </div>
      <div className="film" ref={stage}>
        {list.map((c, i) => (
          <section key={c.id} id={`ch-${c.id}`} data-name={t(c.name)} className={`chapter ${i === at ? 'now' : ''}`} aria-labelledby={`h-${c.id}`}>
            <div className="say">
              {i === 0 ? <h1 id={`h-${c.id}`}>{t(c.title)}</h1> : <h2 id={`h-${c.id}`}>{t(c.title)}</h2>}
              {c.text && <p>{t(c.text)}</p>}
              {c.panel && <div className="stage"><div className="panel lift" {...LIFT}>{c.panel}</div></div>}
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
          <h2>{t('One message in. A clear start out.')}</h2>
          <blockquote className="sample"><small>{t('Sample request')}</small>{SAMPLE}</blockquote>
          <ol className="line">{path.map((x, i) => (
            <li key={x.name} className="stage" style={{ '--n': i } as CSSProperties}>
              <a href={`#workspace/${x.icon}`} className="lift" {...LIFT}><span className="verb"><i>{i + 1}</i>{t(x.verb)}</span><span className="float"><img src={`./icons/${x.icon}.webp`} alt="" width={384} height={384} loading="lazy" decoding="async" draggable={false} /></span><h3>{t(x.name)}</h3><p>{t(x.line)}</p><span className="live">{x.live}</span></a>
              <ul className="helpers">{x.helpers.map(([name, id]) => <li key={id}><a href={`#workspace/${id}`}>{t(name)}</a></li>)}</ul>
            </li>))}</ol>
        </section>
        <section className="ways">
          {([['replay', 'Replay the Drift', 'Watch a plan change.'], ['crack', 'Try to Crack It', 'Reword it and compare.'], ['scorecard', 'Scorecard', 'Live test results.']] as const).map(([id, name, text]) => <div key={id} className="stage"><a href={`#${id}`} className="lift" {...LIFT}><h3>{t(name)}</h3><p>{t(text)}</p></a></div>)}
        </section>
        <footer>
          <p>{t('Your text stays in this browser.')}</p>
          <label>{t('3D detail')} <select value={savedTier() ?? 'auto'} onChange={(e) => choose(e.target.value as Tier | 'auto')} key={tier}><option value="auto">{t('Automatic')}</option><option value="high">{t('Full')}</option><option value="medium">{t('Lighter')}</option><option value="low">{t('Still')}</option><option value="off">{t('Off')}</option></select></label>
        </footer>
      </div>
    </div>
  );
}
