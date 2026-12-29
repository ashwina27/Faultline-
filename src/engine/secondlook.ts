/**
 * Second look: sentences the rules said nothing about, but a trained model thinks deserve a check.
 * It only points. It never adds a requirement and never changes a status.
 */
import type { Analysis } from './types';
import { saysYes, yesChance } from './classify';
import { plain, sentences } from './text';

export interface Glance { start: number; end: number; quote: string; kind: 'requirement' | 'vague'; confidence: number }

export function secondLook(a: Pick<Analysis, 'request' | 'items' | 'vague'>): Glance[] {
  const spoken = [...a.items.filter((i) => i.evidence.source === 'request').flatMap((i) => [i.evidence, ...i.also.filter((e) => e.source === 'request')])];
  const inside = (list: { start: number; end: number }[], s: { start: number; end: number }) => list.some((x) => x.start < s.end && x.end > s.start);
  return sentences(a.request).flatMap((s): Glance[] => {
    const text = plain(s.text);
    if (text.split(/\s+/).length < 3) return [];
    const quote = a.request.slice(s.start, s.end);
    if (!inside(spoken, s) && !inside(a.vague, s)) return saysYes('requirement', text) ? [{ start: s.start, end: s.end, quote, kind: 'requirement', confidence: yesChance('requirement', text)! }] : [];
    /* A point here that is already Unclear has its own question, so there is nothing to add. */
    if (inside(a.items.filter((i) => i.status === 'Unclear' && i.evidence.source === 'request').map((i) => i.evidence), s)) return [];
    return !inside(a.vague, s) && saysYes('vague', text) ? [{ start: s.start, end: s.end, quote, kind: 'vague', confidence: yesChance('vague', text)! }] : [];
  });
}
