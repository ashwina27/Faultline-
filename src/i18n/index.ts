/** Interface language. English is the source; Hindi loads only when somebody asks for it. */
import { useSyncExternalStore } from 'react';

export type Lang = 'en' | 'hi';
type Vars = Record<string, string | number>;
export type Translate = (s: string, vars?: Vars) => string;
type Pattern = [RegExp, (m: string[], t: Translate) => string];
export interface Pack { words: Record<string, string>; patterns: Pattern[] }

const KEY = 'faultline:v2:lang';
const packs: Partial<Record<Lang, Pack>> = {};
const watchers = new Set<() => void>();
let current: Lang = 'en', version = 0;
const tell = () => { version++; document.documentElement.lang = current; watchers.forEach((f) => f()); };
const fill = (s: string, vars?: Vars) => (vars ? s.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all)) : s);

/** Translates one string. Anything the pack does not know stays in English, so nothing is ever blank. */
export function translate(pack: Pack | undefined, s: string, vars?: Vars): string {
  if (!pack) return fill(s, vars);
  const t: Translate = (x, v) => translate(pack, x, v);
  if (Object.hasOwn(pack.words, s)) return fill(pack.words[s], vars);
  for (const [re, make] of pack.patterns) { const m = re.exec(s); if (m) return fill(make(m, t), vars); }
  return fill(s, vars);
}
/** Text in the interface language. */
export const t: Translate = (s, vars) => translate(packs[current], s, vars);
/** Text in a chosen language, for messages to a client. Call `need` first. */
export const translator = (lang: Lang): Translate => (s, vars) => translate(packs[lang], s, vars);
export const has = (lang: Lang) => lang === 'en' || !!packs[lang];

export async function need(lang: Lang): Promise<void> {
  if (has(lang)) return;
  const [m] = await Promise.all([import('./hi'), import('@fontsource-variable/noto-sans-devanagari/index.css')]);
  packs.hi = m.hi; tell();
}
export async function setLang(lang: Lang): Promise<void> {
  await need(lang); current = lang;
  try { localStorage.setItem(KEY, lang); } catch { /* storage blocked */ }
  tell();
}
export function savedLang(): Lang { try { return localStorage.getItem(KEY) === 'hi' ? 'hi' : 'en'; } catch { return 'en'; } }
/** The full stop of the interface language. */
export const stop = () => (current === 'hi' ? '।' : '.');
export const locale = () => (current === 'hi' ? 'hi-IN' : undefined);
/** Redraws the caller when the language changes. */
export function useLang(): Lang {
  useSyncExternalStore((f) => { watchers.add(f); return () => watchers.delete(f); }, () => version);
  return current;
}
