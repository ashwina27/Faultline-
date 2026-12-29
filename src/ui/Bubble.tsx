/** The pointer: a small dot at the exact spot, with a glass bubble floating after it. */
import { useEffect, useRef } from 'react';
import { t } from '../i18n';

const KEY = 'faultline:v2:bubble';
export const bubbleOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const saveBubble = (on: boolean) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked */ } };
/** Touch screens have no pointer, and people who ask for less motion keep their own. */
export const MOUSE = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
const PRESS = 'a, button, select, summary, label, input[type=checkbox], input[type=radio], input[type=range], .paper mark', TYPE = 'textarea, input:not([type]), input[type=number]';
/** Size, pull and drag of each bubble. The small ones trail behind. */
const BUBBLES = [{ size: 44, pull: 0.16, drag: 0.7 }, { size: 15, pull: 0.075, drag: 0.78 }, { size: 8, pull: 0.045, drag: 0.82 }];

export function Bubble() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!, dot = el.firstElementChild as HTMLElement, balls = [...el.children].slice(1) as HTMLElement[];
    const at = BUBBLES.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 })); let x = 0, y = 0, frame = 0, seen = false, last = 0, still = 0;
    const step = (now: number) => {
      const k = Math.min(3, Math.max(0.2, (now - last) / 16.7)); last = now; let moving = 0;
      BUBBLES.forEach((b, i) => {
        const p = at[i], lead = i ? at[i - 1] : { x, y }, bob = i ? Math.sin(now / 420 + i * 2) * 5 : 0;
        p.vx = (p.vx + (lead.x + (i ? 16 + i * 5 : 0) - p.x) * b.pull * k) * b.drag ** k; p.vy = (p.vy + (lead.y + (i ? 14 + i * 5 : 0) + bob - p.y) * b.pull * k) * b.drag ** k; p.x += p.vx * k; p.y += p.vy * k;
        const speed = Math.hypot(p.vx, p.vy), pull = Math.min(0.32, speed / 70); moving += speed;
        balls[i].style.transform = `translate(${p.x - b.size / 2}px, ${p.y - b.size / 2}px) rotate(${Math.atan2(p.vy, p.vx)}rad) scale(${1 + pull}, ${1 - pull})`;
      });
      /* Stop drawing a few seconds after the mouse rests. */
      still = moving > 1.6 ? 0 : still + 1; frame = still < 240 ? requestAnimationFrame(step) : 0;
    };
    const wake = () => { still = 0; if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') { el.classList.remove('in'); return; }
      x = e.clientX; y = e.clientY; if (!seen) { seen = true; at.forEach((p) => { p.x = x; p.y = y; }); }
      const over = e.target instanceof Element ? e.target : null; el.classList.add('in'); el.classList.toggle('press', !!over?.closest(PRESS)); el.classList.toggle('type', !!over?.closest(TYPE));
      dot.style.transform = `translate(${x - 4}px, ${y - 4}px)`; wake();
    };
    const down = () => { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }, out = () => el.classList.remove('in');
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', down, { passive: true }); document.documentElement.addEventListener('pointerleave', out); document.body.classList.add('bubbled');
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerdown', down); document.documentElement.removeEventListener('pointerleave', out); document.body.classList.remove('bubbled'); cancelAnimationFrame(frame); };
  }, []);
  return <div className="bubble" ref={box} aria-hidden="true"><i className="dot" />{BUBBLES.map((b) => <span key={b.size} style={{ width: b.size, height: b.size }}><i /></span>)}</div>;
}
export const BubbleSwitch = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => <label className="switch"><input type="checkbox" checked={on} onChange={(e) => { saveBubble(e.target.checked); set(e.target.checked); }} />{t('Bubble cursor')}</label>;
