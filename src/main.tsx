import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import './ui/styles.css';
import { App } from './ui/App';
import { savedLang, setLang } from './i18n';

const start = () => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
/* A saved Hindi setting loads before the first paint. If it cannot load, the page starts in English. */
void (savedLang() === 'hi' ? setLang('hi').catch(() => {}) : Promise.resolve()).then(start);
