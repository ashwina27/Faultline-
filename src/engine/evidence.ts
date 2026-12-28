import type { Evidence, Item, Quality } from './types';
import type { Span } from './text';

/** Builds a quote and checks that it is an exact slice of the source. No match means no evidence. */
export function quote(source: string, start: number, end: number, sentence: Span, from: { source: 'request' | 'reply'; replyId?: string }): Evidence {
  while (start < end && /[\s,;:]/.test(source[start])) start++;
  while (end > start && /[\s,;:]/.test(source[end - 1])) end--;
  return { quote: source.slice(start, end), start, end, sentence: sentence.text, ...from };
}

export const verify = (source: string, e: Evidence) => e.quote.length > 0 && source.slice(e.start, e.end) === e.quote;

/** Quality describes the quote, not the truth of the claim. It never changes the status. */
export function quality(item: Item | null): { quality: Quality; why: string } {
  if (!item) return { quality: 'None', why: 'No words in the request cover this.' };
  if (item.status === 'Unclear') return { quality: 'Weak', why: 'The quote is vague, uncertain or contradicted elsewhere.' };
  if (item.value || item.owner || /\d/.test(item.evidence.quote)) return { quality: 'Strong', why: 'The quote states something that can be checked.' };
  return { quality: 'Moderate', why: 'The quote is explicit but gives no measurable detail.' };
}
