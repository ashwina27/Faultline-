import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/standard.css';
import '@fontsource-variable/martian-mono';
import '@fontsource-variable/noto-sans-devanagari';
import './ui/styles.css';
import { App } from './ui/App';
import { savedLang, setLang } from './i18n';

const start = () => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
/* A saved Hindi setting loads before the first paint. If it cannot load, the page starts in English. */
void (savedLang() === 'hi' ? setLang('hi').catch(() => {}) : Promise.resolve()).then(start);
