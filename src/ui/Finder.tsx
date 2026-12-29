/** Fault Finder: a surveyor's crosshair that reads positions. Over the client's request it reads the text itself. */
import { useEffect, useRef } from 'react';
import { t } from '../i18n';
import { copyText } from './kit';

const KEY = 'faultline:v2:finder';
export type Place = 'home' | 'work';
const read = (): Partial<Record<Place, boolean>> => { try { const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } };
/** On by default on the home page, off elsewhere. */
export const finderOn = (p: Place) => { const v = read()[p]; return typeof v === 'boolean' ? v : p === 'home'; };
export const saveFinder = (p: Place, on: boolean) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), [p]: on })); } catch { /* storage blocked */ } };
export const MOUSE = '(hover: hover) and (pointer: fine)';

/** The character under the pointer, counted from the start of the request. */
function offsetAt(paper: Element, x: number, y: number): number | null {
  const d = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null };
  const p = d.caretPositionFromPoint?.(x, y), r = p ? null : d.caretRangeFromPoint?.(x, y), node = p?.offsetNode ?? r?.startContainer, offset = p?.offset ?? r?.startOffset ?? 0;
  if (!node || !paper.contains(node)) return null;
  const before = document.createRange(); before.setStart(paper, 0); before.setEnd(node, offset);
  return before.toString().length;
}
const markAt = (el: Element | null) => el?.closest<HTMLElement>('.paper mark[data-ref]') ?? null;
const range = (m: HTMLElement) => t('characters {a} to {b}', { a: m.dataset.from!, b: m.dataset.to! });

export function Finder() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!, [left, right, up, down, eye, tag] = [...el.children] as HTMLElement[];
    let x = 0, y = 0, frame = 0, note = 0, under: Element | null = null;
    const describe = () => {
      const lines = [`X ${Math.round(x)}  Y ${Math.round(y)}`], paper = under?.closest('.paper');
      if (paper) {
        const at = offsetAt(paper, x, y), m = markAt(under);
        if (at !== null) lines[0] = `${t('Line')} ${paper.textContent!.slice(0, at).split('\n').length}, ${t('character')} ${at}`;
        if (m) lines.push(`${m.dataset.ref}, ${range(m)}, ${t(m.dataset.status!)}`, t('C copies this quote'));
      } else if (under?.closest('.home')) {
        const inFilm = under.closest('.film'), now = document.querySelector<HTMLElement>('.chapter.now'), ring = under.closest<HTMLElement>('[data-ring]')?.dataset.ring;
        if (inFilm && now) lines.push(now.dataset.name! + (ring ? ` / ${t(ring)}` : ''));
      }
      return lines.join('\n');
    };
    const draw = () => {
      frame = 0;
      left.style.transform = `translate(${x - 14}px, ${y}px) translateX(-100%)`; right.style.transform = `translate(${x + 14}px, ${y + 4}px)`;
      up.style.transform = `translate(${x}px, ${y - 14}px) translateY(-100%)`; down.style.transform = `translate(${x + 4}px, ${y + 14}px)`; eye.style.transform = `translate(${x - 14}px, ${y - 14}px)`;
      if (!note) tag.textContent = describe();
      const w = tag.offsetWidth, h = tag.offsetHeight;
      tag.style.transform = `translate(${x + 26 + w > innerWidth - 8 ? Math.max(8, x - 26 - w) : x + 26}px, ${y + 24 + h > innerHeight - 8 ? Math.max(8, y - 24 - h) : y + 24}px)`;
    };
    const ask = () => { frame ||= requestAnimationFrame(draw); };
    const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') { el.classList.remove('in'); return; } x = e.clientX; y = e.clientY; under = e.target instanceof Element ? e.target : null; el.classList.add('in'); ask(); };
    const scroll = () => { under = document.elementFromPoint(x, y); ask(); };
    const out = () => el.classList.remove('in');
    const key = async (e: KeyboardEvent) => {
      const m = markAt(under), field = e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]');
      if (!m || field || e.key.toLowerCase() !== 'c' || e.ctrlKey || e.metaKey || e.altKey || !el.classList.contains('in')) return;
      const paper = m.closest('.paper')!, quote = paper.textContent!.slice(+m.dataset.from!, +m.dataset.to!);
      const ok = await copyText(`“${quote}” (${m.dataset.ref}, ${range(m)}, ${t(m.dataset.status!)})`);
      clearTimeout(note); tag.textContent = ok ? t('Copied') : t('Copy failed'); note = window.setTimeout(() => { note = 0; ask(); }, 1200);
    };
    addEventListener('pointermove', move, { passive: true }); addEventListener('scroll', scroll, { passive: true }); addEventListener('keydown', key); document.documentElement.addEventListener('pointerleave', out);
    document.body.classList.add('finding');
    return () => { removeEventListener('pointermove', move); removeEventListener('scroll', scroll); removeEventListener('keydown', key); document.documentElement.removeEventListener('pointerleave', out); document.body.classList.remove('finding'); cancelAnimationFrame(frame); clearTimeout(note); };
  }, []);
  return <div className="finder" ref={box} aria-hidden="true"><i className="h" /><i className="h" /><i className="v" /><i className="v" /><svg viewBox="0 0 28 28"><path d="M13 0V9L10 13L17 16L14 20V28" /></svg><pre /></div>;
}
