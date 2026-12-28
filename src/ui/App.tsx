import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Home } from './Home';
import { Mark } from './kit';

const Workspace = lazy(() => import('./Workspace').then((m) => ({ default: m.Workspace })));
const Replay = lazy(() => import('./Replay').then((m) => ({ default: m.Replay })));
const Crack = lazy(() => import('./Crack').then((m) => ({ default: m.Crack })));
const Scorecard = lazy(() => import('./Scorecard').then((m) => ({ default: m.Scorecard })));

const PAGES = [['replay', 'Replay the Drift'], ['crack', 'Try to Crack It'], ['scorecard', 'Scorecard']] as const;
type Page = 'home' | 'workspace' | (typeof PAGES)[number][0];
const read = (): Page => { const h = location.hash.slice(1); return h === 'workspace' || PAGES.some(([p]) => p === h) ? (h as Page) : 'home'; };
const TITLES: Record<Page, string> = { home: 'Faultline: requirements review', workspace: 'Workspace · Faultline', replay: 'Replay the Drift · Faultline', crack: 'Try to Crack It · Faultline', scorecard: 'Scorecard · Faultline' };

export function App() {
  const [page, setPage] = useState<Page>(read);
  const [menu, setMenu] = useState(false);
  const main = useRef<HTMLElement>(null), first = useRef(true);
  useEffect(() => { const f = () => { setPage(read()); setMenu(false); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    document.title = TITLES[page];
    if (first.current) { first.current = false; return; }
    scrollTo({ top: 0, behavior: 'instant' }); main.current?.focus({ preventScroll: true });
  }, [page]);
  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>Skip to content</a>
      <header className={`top ${page === 'home' ? 'over' : ''}`}>
        <a className="brand" href="#home" aria-label="Faultline home"><Mark /> Faultline</a>
        <button type="button" className="menu-btn" aria-expanded={menu} aria-controls="site-nav" onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
        <nav id="site-nav" className={menu ? 'open' : ''} aria-label="Main" onClick={() => setMenu(false)}>
          {PAGES.map(([id, name]) => <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}>{name}</a>)}
          <a className="btn small" href="#workspace" aria-current={page === 'workspace' ? 'page' : undefined}>Start checking</a>
        </nav>
      </header>
      <main id="main" ref={main} tabIndex={-1} className={page === 'home' ? '' : 'page'}>
        {page === 'home' ? <Home /> : (
          <Suspense fallback={<p className="loading" role="status">Loading…</p>}>
            {page === 'workspace' && <Workspace />}{page === 'replay' && <Replay />}{page === 'crack' && <Crack />}{page === 'scorecard' && <Scorecard />}
          </Suspense>
        )}
      </main>
    </>
  );
}
