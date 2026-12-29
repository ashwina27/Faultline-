import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Home } from './Home';
import { Mark } from './kit';
import { Finder, MOUSE, finderOn, saveFinder } from './Finder';
import { PREFIX } from '../engine/link';
import { setLang, t, useLang } from '../i18n';

const Workspace = lazy(() => import('./Workspace').then((m) => ({ default: m.Workspace })));
const Replay = lazy(() => import('./Replay').then((m) => ({ default: m.Replay })));
const Crack = lazy(() => import('./Crack').then((m) => ({ default: m.Crack })));
const Scorecard = lazy(() => import('./Scorecard').then((m) => ({ default: m.Scorecard })));
const Answer = lazy(() => import('./Answer').then((m) => ({ default: m.Answer })));

const PAGES = [['replay', 'Replay the Drift'], ['crack', 'Try to Crack It'], ['scorecard', 'Scorecard']] as const;
type Page = 'home' | 'workspace' | 'answer' | (typeof PAGES)[number][0];
const read = (): Page => { const h = location.hash.slice(1); return h.startsWith(PREFIX) ? 'answer' : h === 'workspace' || PAGES.some(([p]) => p === h) ? (h as Page) : 'home'; };
const TITLES: Record<Page, string> = { home: 'Requirements review', workspace: 'Workspace', answer: 'Project questions', replay: 'Replay the Drift', crack: 'Try to Crack It', scorecard: 'Scorecard' };

export function App() {
  const lang = useLang();
  const [page, setPage] = useState<Page>(read);
  const [menu, setMenu] = useState(false), [mouse, setMouse] = useState(() => matchMedia(MOUSE).matches);
  const place = page === 'home' ? 'home' : 'work', [finder, setFinder] = useState(() => finderOn(place));
  const main = useRef<HTMLElement>(null), first = useRef(true);
  useEffect(() => { const f = () => { setPage(read()); setMenu(false); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { const m = matchMedia(MOUSE), f = () => setMouse(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  useEffect(() => setFinder(finderOn(place)), [place]);
  useEffect(() => { document.title = `${t(TITLES[page])} · Faultline`; }, [page, lang]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    scrollTo({ top: 0, behavior: 'instant' }); main.current?.focus({ preventScroll: true });
  }, [page]);
  const speak = <button type="button" className="tool lang" lang={lang === 'hi' ? 'en' : 'hi'} aria-label={lang === 'hi' ? 'Switch to English' : 'हिन्दी में बदलें'} onClick={() => void setLang(lang === 'hi' ? 'en' : 'hi')}>{lang === 'hi' ? 'English' : 'हिन्दी'}</button>;
  /* A client who opens an answer link sees only the questions. */
  if (page === 'answer') return <><header className="top"><span className="brand"><Mark /> Faultline</span>{speak}</header><main id="main" className="page"><Suspense fallback={<p className="loading" role="status">{t('Loading…')}</p>}><Answer /></Suspense></main></>;
  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>{t('Skip to content')}</a>
      <header className={`top ${page === 'home' ? 'over' : ''}`}>
        <a className="brand" href="#home" aria-label={t('Faultline home')}><Mark /> Faultline</a>
        <div className="tools">
          <button type="button" className="menu-btn" aria-expanded={menu} aria-controls="site-nav" onClick={() => setMenu(!menu)}>{t(menu ? 'Close' : 'Menu')}</button>
          <nav id="site-nav" className={menu ? 'open' : ''} aria-label={t('Main')} onClick={() => setMenu(false)}>
            {PAGES.map(([id, name]) => <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}>{t(name)}</a>)}
            <a className="btn small" href="#workspace" aria-current={page === 'workspace' ? 'page' : undefined}>{t('Start checking')}</a>
          </nav>
          {speak}
          {mouse && <button type="button" className="tool find" aria-pressed={finder} aria-label={t('Fault Finder pointer')} title={t('Fault Finder pointer')} onClick={() => { saveFinder(place, !finder); setFinder(!finder); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 11H9M15 14H23M11 1V9M14 15V23" /></svg></button>}
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className={page === 'home' ? '' : 'page'}>
        {page === 'home' ? <Home /> : (
          <Suspense fallback={<p className="loading" role="status">{t('Loading…')}</p>}>
            {page === 'workspace' && <Workspace />}{page === 'replay' && <Replay />}{page === 'crack' && <Crack />}{page === 'scorecard' && <Scorecard />}
          </Suspense>
        )}
      </main>
      {mouse && finder && <Finder />}
    </>
  );
}
