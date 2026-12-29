/** Client answer links. The questions travel inside the link after the #, which browsers do not send to a server. */
import type { Question } from './types';
import { findDecision } from './catalog';

export interface SheetQuestion { n: number; q: string; o: [string, string][]; date: boolean }
export interface Sheet { title: string; lang: 'en' | 'hi'; questions: SheetQuestion[] }
export const PREFIX = 'answer=';
const MAX_LINK = 24000, MAX_JSON = 120000;

const toB64 = (b: Uint8Array) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function pump(bytes: Uint8Array, through: { readable: ReadableStream; writable: WritableStream }, limit: number): Promise<Uint8Array> {
  const reader = (new Blob([bytes as BlobPart]).stream().pipeThrough(through as ReadableWritablePair<Uint8Array, Uint8Array>)).getReader(), parts: Uint8Array[] = [];
  let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > limit) { void reader.cancel(); throw new Error('too large'); } parts.push(value); }
  const out = new Uint8Array(size); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
export const toSheet = (questions: Question[], tone: 'friendly' | 'formal', title: string, lang: 'en' | 'hi'): Sheet => ({
  title: title.slice(0, 90), lang, questions: questions.map((q) => ({ n: q.number, q: q[tone], o: q.options.map((o) => [o.letter, o.text]), date: findDecision(q.key)?.needs === 'date' })),
});
export async function encodeSheet(s: Sheet): Promise<string> {
  const json = JSON.stringify([1, s.title, s.lang, s.questions.map((q) => [q.n, q.q, q.o, q.date ? 1 : 0])]);
  return PREFIX + toB64(await pump(new TextEncoder().encode(json), new CompressionStream('deflate-raw'), MAX_JSON));
}
/** Anyone can write a link, so every field is checked. Returns null when the link is damaged. */
export async function decodeSheet(hash: string): Promise<Sheet | null> {
  try {
    if (!hash.startsWith(PREFIX) || hash.length > MAX_LINK) return null;
    const x: unknown = JSON.parse(new TextDecoder().decode(await pump(fromB64(hash.slice(PREFIX.length)), new DecompressionStream('deflate-raw'), MAX_JSON)));
    if (!Array.isArray(x) || x[0] !== 1 || typeof x[1] !== 'string' || !Array.isArray(x[3]) || !x[3].length || x[3].length > 99) return null;
    const questions: SheetQuestion[] = [];
    for (const q of x[3] as unknown[]) {
      if (!Array.isArray(q) || !Number.isInteger(q[0]) || q[0] < 1 || q[0] > 99 || typeof q[1] !== 'string' || !Array.isArray(q[2]) || q[2].length > 7) return null;
      if (questions.some((y) => y.n === q[0]) || !q[2].every((o: unknown) => Array.isArray(o) && /^[A-G]$/.test(String(o[0])) && typeof o[1] === 'string')) return null;
      questions.push({ n: q[0], q: q[1], o: q[2].map((o: [string, string]) => [o[0], o[1]]), date: q[3] === 1 });
    }
    return { title: x[1].slice(0, 90), lang: x[2] === 'hi' ? 'hi' : 'en', questions };
  } catch { return null; }
}
export interface Pick { letter?: string; text?: string }
/** The reply the client sends back, in the form Answer-by-Number reads: one answer on each line. */
export const replyText = (s: Sheet, picks: Record<number, Pick>) => s.questions.flatMap((q) => { const p = picks[q.n], own = p?.text?.replace(/\s+/g, ' ').trim(); return p?.letter ? [`${q.n}${p.letter}`] : own ? [`${q.n}: ${own}`] : []; }).join('\n');
