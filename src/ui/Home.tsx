import { useEffect, useRef, useState } from 'react';
import type { Film } from '../scene/film';
import { detectTier, savedTier, saveTier } from '../scene/quality';
import type { Tier } from '../scene/quality';
import { analyseText } from '../engine/analyse';
import { SAMPLES } from '../engine/samples';
import { Poster } from './kit';

interface Chapter { id: string; title: string; text?: string; side?: 'right' | 'mid'; label?: string }
const LINE = SAMPLES[0].text;
const CHAPTERS: Chapter[] = [
  { id: 'start', title: 'Other tools summarize requests. Faultline finds where they’ll crack.', text: 'Paste a client message. See what is confirmed, what is vague and what nobody has said.' },
  { id: 'request', title: `“${LINE}”`, text: 'That is the whole request. It sounds clear.' },
  { id: 'words', title: 'How modern? How quickly?', text: 'Each vague word is flagged, with two ways to read it. Neither is picked for you.', side: 'right' },
  { id: 'checkers', title: 'Five checkers, one judge.', text: 'Each ring checks one thing a project cannot start without.' },
  { id: 'scope', title: 'What is being built?', text: 'Pages, features, and what is left out.', label: 'Scope' },
  { id: 'time', title: 'When is it due?', text: '“Soon” is not a date.', label: 'Time' },
  { id: 'content', title: 'Who has the photos?', text: 'And do they exist yet?', label: 'Content' },
  { id: 'owner', title: 'Who does what?', text: 'If nobody is named, it stays Unassigned.', label: 'Owner' },
  { id: 'done', title: 'When is it finished?', text: 'A finish line both sides can test.', label: 'Done' },
  { id: 'judge', title: 'One open answer keeps it at Not yet.', text: 'The judge follows plain rules. You choose which ones block the start.' },
  { id: 'inside', title: 'What sits behind the gap?', side: 'mid' },
  { id: 'tree', title: 'One missing answer spreads.', text: 'The Assumption Tree shows what each open question could affect.' },
  { id: 'evidence', title: 'No quote, no Confirmed.', text: 'Every confirmed point carries the client’s own words.', side: 'right' },
  { id: 'gate', title: 'Then you can start.', text: 'Send the questions. Approve the answers. Watch the verdict change.', side: 'mid' },
];
const DOTS = [0, 2, 3, 9, 11, 13];

export function Home() {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), film = useRef<Film | null>(null);
  const [tier, setTier] = useState<Tier>(() => savedTier() ?? detectTier());
  const [ready, setReady] = useState(false), [at, setAt] = useState(0);

  useEffect(() => {
    if (tier === 'off' || !canvas.current) { setReady(false); return; }
    let gone = false;
    const c = canvas.current;
    const lost = (e: Event) => { e.preventDefault(); setTier('off'); };
    c.addEventListener('webglcontextlost', lost);
    /* The 3D code loads after the words are on screen. */
    Promise.all([import('../scene/film'), document.fonts?.load('800 40px "Archivo Variable"').catch(() => null)]).then(([m]) => {
      if (gone) return;
      try { film.current = m.createFilm(c, tier, () => setTier((t) => (t === 'high' ? 'medium' : 'low'))); film.current.setProgress(progress()); setReady(true); (window as never as { __film?: Film }).__film = film.current; } catch { setTier('off'); }
    }).catch(() => !gone && setTier('off'));
    return () => { gone = true; c.removeEventListener('webglcontextlost', lost); film.current?.dispose(); film.current = null; setReady(false); };
  }, [tier]);

  const progress = () => {
    const el = stage.current; if (!el) return 0;
    const parts = el.children, mid = scrollY + innerHeight / 2;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i] as HTMLElement, c = p.offsetTop + p.offsetHeight / 2 + el.offsetTop, n = parts[i + 1] as HTMLElement | undefined;
      if (!n) return i;
      const next = n.offsetTop + n.offsetHeight / 2 + el.offsetTop;
      if (mid < next) return Math.max(0, i + (mid - c) / (next - c));
    }
    return 0;
  };
  useEffect(() => {
    let queued = 0;
    const run = () => { queued = 0; const p = progress(); film.current?.setProgress(p); setAt(Math.round(p)); };
    const on = () => { queued ||= requestAnimationFrame(run); };
    addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); run();
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(queued); };
  }, []);
  const go = (i: number) => { const el = stage.current?.children[i] as HTMLElement | undefined; el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' }); };
  const choose = (t: Tier | 'auto') => { if (t === 'auto') { saveTier(null); setTier(detectTier()); } else { saveTier(t); setTier(t); } };
  const a = analyseText(LINE);

  return (
    <div className="home">
      <div className="sky" aria-hidden="true">
        <Poster hidden={ready} />
        {tier !== 'off' && <canvas key={tier === 'high' ? 'hi' : 'lo'} ref={canvas} className={ready ? 'in' : ''} />}
        <div className={`veil left ${CHAPTERS[at]?.side ? '' : 'on'}`} /><div className={`veil right ${CHAPTERS[at]?.side === 'right' ? 'on' : ''}`} /><div className={`veil foot ${CHAPTERS[at]?.side === 'mid' ? 'on' : ''}`} />
      </div>
      <div className="film" ref={stage}>
        {CHAPTERS.map((c, i) => (
          <section key={c.id} id={`ch-${c.id}`} className={`chapter ${c.side ?? ''} ${i === at ? 'now' : ''}`} aria-labelledby={`h-${c.id}`}>
            <div className="say">
              {i === 0 ? <h1 id={`h-${c.id}`}>{c.title}</h1> : <h2 id={`h-${c.id}`}>{c.title}</h2>}
              {c.text && <p>{c.text}</p>}
              {c.label && <span className="ringname">{c.label} checker</span>}
              {(i === 0 || i === CHAPTERS.length - 1) && <div className="row"><a className="btn" href="#workspace">Start checking</a><a className="btn ghost" href="#replay">Replay the Drift</a></div>}
            </div>
          </section>
        ))}
      </div>
      <nav className="dots" aria-label="Story progress">
        {DOTS.map((d, n) => { const next = DOTS[n + 1] ?? CHAPTERS.length; return <button key={d} type="button" aria-label={CHAPTERS[d].title} aria-current={at >= d && at < next ? 'step' : undefined} onClick={() => go(d)} />; })}
      </nav>

      <div className="after">
        <section className="proof">
          <div><h2>What that one line contains</h2><p>Calculated now by the same engine the workspace uses.</p></div>
          <blockquote>“{LINE}”</blockquote>
          <ul className="counts">
            {(['Confirmed', 'Unclear', 'Missing'] as const).map((s) => { const r = a.requirements.filter((x) => x.status === s); return <li key={s} className={`s-${s.toLowerCase()}`}><b>{r.length}</b><span>{s}</span><small>{r.map((x) => x.label).join(', ')}</small></li>; })}
          </ul>
        </section>
        <section className="ways">
          <a href="#workspace"><h3>Workspace</h3><p>Paste a request, edit the brief, send numbered questions, approve the replies.</p></a>
          <a href="#replay"><h3>Replay the Drift</h3><p>A fictional bakery changes its mind four times. Press play and watch the plan move.</p></a>
          <a href="#crack"><h3>Try to Crack It</h3><p>Reword a vague request and compare the two results side by side.</p></a>
          <a href="#scorecard"><h3>Scorecard</h3><p>Built-in test requests, run in your browser, with the failures left in.</p></a>
        </section>
        <footer>
          <p>Your text stays in this browser. Faultline has no login, no server and no paid AI service. Its rules can misread language, so a person approves every change.</p>
          <label>3D detail <select value={savedTier() ?? 'auto'} onChange={(e) => choose(e.target.value as Tier | 'auto')} key={tier}><option value="auto">Automatic</option><option value="high">Full</option><option value="medium">Lighter</option><option value="low">Still</option><option value="off">Off</option></select></label>
        </footer>
      </div>
    </div>
  );
}
