import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Level, Status } from '../engine/types';
import { t } from '../i18n';

export const Mark = () => (
  <svg className="mark" viewBox="0 0 32 32" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2.8"><path d="M18 5a11 11 0 0 1 0 22M18 11a5 5 0 0 1 0 10" /><path d="M14 5a11 11 0 0 0 0 22M14 11a5 5 0 0 0 0 10" transform="translate(0 2.4)" /></g></svg>
);

/** Status is always written in words. Shape and line style repeat it for people who do not see the colour. */
export const StatusTag = ({ status }: { status: Status }) => <span className={`tag s-${status.toLowerCase()}`}>{t(status)}</span>;
export const RiskTag = ({ level, points }: { level: Level; points?: number }) => <span className={`risk r-${level.toLowerCase()}`}><i aria-hidden="true"><b /><b /><b /></i>{t(level)}{points !== undefined ? ` (${points})` : ''}</span>;

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const box = document.createElement('textarea'); box.value = text; box.setAttribute('readonly', ''); box.style.cssText = 'position:fixed;opacity:0'; document.body.append(box); box.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* blocked */ } box.remove(); return ok;
  }
}
export function CopyButton({ text, children, className = 'btn ghost small', label }: { text: () => string; children: ReactNode; className?: string; label?: string }) {
  const [state, set] = useState<'idle' | 'ok' | 'no'>('idle');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return <button type="button" className={className} aria-label={label} onClick={async () => { const ok = await copyText(text()); set(ok ? 'ok' : 'no'); clearTimeout(timer.current); timer.current = window.setTimeout(() => set('idle'), 1800); }}><span aria-live="polite">{state === 'ok' ? t('Copied') : state === 'no' ? t('Copy failed') : children}</span></button>;
}
export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` })), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Completeness as a ring in seven weighted parts, echoing the machine on the home page. */
export function Dial({ total, parts, size = 132 }: { total: number; parts: { category: string; weight: number; status: Status }[]; size?: number }) {
  let at = 0;
  const arc = (from: number, to: number, r: number) => { const p = (v: number) => { const a = (v / 100) * Math.PI * 2 - Math.PI / 2; return `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`; }; return `M${p(from)}A${r} ${r} 0 ${to - from > 50 ? 1 : 0} 1 ${p(to)}`; };
  return (
    <svg className="dial" viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={t('Completeness {n} out of 100', { n: total })}>
      {parts.map((p) => { const from = at + 0.7, to = at + p.weight - 0.7; at += p.weight; return <path key={p.category} className={`arc s-${p.status.toLowerCase()}`} d={arc(from, to, 44)} />; })}
      <text x="50" y="56" textAnchor="middle">{total}</text>
    </svg>
  );
}
/** A part of the page that stays closed until someone wants it. The count says whether it is worth opening. */
export const Fold = ({ id, title, count, note, children, actions }: { id?: string; title: string; count?: ReactNode; note?: ReactNode; children: ReactNode; actions?: ReactNode }) => (
  <details id={id} className="fold"><summary><h2>{title}</h2>{count !== undefined && <span className="count">{count}</span>}</summary><div className="fold-body">{note && <p className="hint">{note}</p>}{actions && <div className="row">{actions}</div>}{children}</div></details>
);
export const Section = ({ id, title, note, children, actions }: { id?: string; title: string; note?: ReactNode; children: ReactNode; actions?: ReactNode }) => (
  <section id={id} className="block"><div className="block-head"><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{actions && <div className="row">{actions}</div>}</div>{children}</section>
);
/** Shows text with quoted ranges marked. Everything is rendered as text nodes, never as HTML. */
export function Marked({ text, spans, active, onPick }: { text: string; spans: { start: number; end: number; id: string; kind: string; ref?: string; status?: string }[]; active?: { start: number; end: number }[]; onPick?: (id: string) => void }) {
  const cuts = new Set([0, text.length]);
  const act = active ?? [];
  for (const s of [...spans, ...act]) { cuts.add(Math.max(0, s.start)); cuts.add(Math.min(text.length, s.end)); }
  const pts = [...cuts].sort((a, b) => a - b), out: ReactNode[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], piece = text.slice(a, b), on = act.some((s) => s.start <= a && s.end >= b);
    const mine = spans.filter((s) => s.start <= a && s.end >= b).sort((x, y) => x.end - x.start - (y.end - y.start));
    if (!mine.length && !on) { out.push(piece); continue; }
    out.push(<mark key={a} className={`${mine[0]?.kind ?? ''} ${on ? 'on' : ''}`} data-start={a} data-ref={mine[0]?.ref} data-from={mine[0]?.start} data-to={mine[0]?.end} data-status={mine[0]?.status} onClick={mine[0] && onPick ? () => onPick(mine[0].id) : undefined}>{piece}</mark>);
  }
  return <>{out}</>;
}

/** Drawn rings, shown while the 3D loads and in place of it when a device cannot run it. */
export const Poster = ({ hidden, back }: { hidden?: boolean; back?: boolean }) => {
  const rings = [46, 42.5, 36, 31, 26, 21, 16, 11, 7];
  const half = (s: number) => <g transform={s > 0 ? 'translate(.7 -1.6)' : 'translate(-.7 1.6)'} clipPath={`url(#half${s})`}>{rings.map((r, i) => <g key={r}><circle cx="50" cy="50" r={r} className={i % 2 ? 'thin' : 'thick'} /><circle cx="50" cy="50" r={r - 1.6} className="teeth" strokeDasharray={`${0.35 + (i % 3) * 0.3} ${0.7 + (i % 2) * 0.5}`} /></g>)}</g>;
  const crack = 'M56 -5L52 12L56 22L50 36L54 47L48 60L52 70L46 84L48 105';
  return (
    <svg className={`poster ${hidden ? 'hidden' : ''} ${back ? 'back' : ''}`} viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <defs><clipPath id="half1"><path d={`${crack}L110 105L110 -5Z`} /></clipPath><clipPath id="half-1"><path d={`${crack}L-10 105L-10 -5Z`} /></clipPath></defs>
      {half(1)}{half(-1)}<path className="crackline" d={crack} />
    </svg>
  );
};
