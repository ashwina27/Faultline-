/**
 * Category classification. The extraction rule that found an item sets its category. For
 * sentences no extraction rule knows, a small TF-IDF + logistic regression model decides, with
 * keyword rules as the fallback.
 * Neither can change a requirement's status.
 */
import type { Category, Classification } from './types';
import { CATEGORIES } from './types';
import raw from '../data/model.json';
import requirementRaw from '../data/model-requirement.json';
import vagueRaw from '../data/model-vague.json';

export interface Model { labels: string[]; vocab: string[]; idf: number[]; weights: number[][]; bias: number[]; meta: Record<string, unknown> }
export const model = raw as unknown as Model;
/** Two yes or no models. They only point a person at a sentence and never change a status. */
export const yesNo = { requirement: requirementRaw as unknown as Model, vague: vagueRaw as unknown as Model };

const RULES: Record<Category, RegExp> = {
  Budget: /\b(budget|price|cost|pay you|spend|afford|quote|fee|cheap|invoice|deposit|rupees|dollars|euros|pounds)\b|[₹$€£]\s?\d|\brs\.?\s?\d/gi,
  Timeline: /\b(deadline|by (?:the )?(?:\d|end|next|mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|days?|weeks?|months?|launch|asap|urgent\w*|quickly|soon|date|ready by|due|before|january|february|march|april|june|july|august|september|october|november|december)\b/gi,
  Responsibility: /\b((?:i|we|you)(?:'ll| will| should| must)? (?:provide|send|supply|write|handle|approve|host|manage|arrange|review|take care|sign off|register|upload)|responsible|approves?|sign[- ]?off|who will|my (?:partner|manager|designer|team)|in charge|takes care)\b/gi,
  Design: /\b(design|look|style|colou?rs?|fonts?|theme|modern|elegant|minimal|layout|brand(?:ing)?|animations?|sleek|professional|palette|typography|visual|feel)\b/gi,
  Content: /\b(photos?|images?|text|copy|content|menu|descriptions?|articles?|pictures?|recipes?|bios?|wording|translations?|testimonials)\b/gi,
  Functionality: /\b(form|login|log in|payments?|search|book(?:ing)?|orders?|cart|checkout|notifications?|users? (?:can|should|must)|customers? (?:can|should|must)|able to|filter|upload|admin|integrat\w+|chat|calendar|export|track\w*|accounts?|works? on|sync|automatic\w*)\b/gi,
  Scope: /\b(website|site|app|pages?|screens?|logo|brochure|landing|store|video|portal|sections?|deliverables?|includes?|versions?|concepts?|slides?|posts?|flyer|project|build|not (?:include|part)|out of scope)\b/gi,
};

export function ruleCategory(text: string): Category | null {
  let best: Category | null = null, top = 0;
  for (const c of ['Budget', 'Timeline', 'Responsibility', 'Design', 'Content', 'Functionality', 'Scope'] as Category[]) {
    const n = (text.match(RULES[c]) ?? []).length;
    if (n > top) { top = n; best = c; }
  }
  return best;
}

export function tokens(text: string): string[] {
  const w = text.toLowerCase().replace(/[’']/g, '').replace(/[₹$€£]\s?[\d,.]+k?|\brs\.?\s?[\d,]+/g, ' _money ').replace(/\d+(?:st|nd|rd|th)?/g, ' _num ').match(/[a-z_]{2,}/g) ?? [];
  return [...w, ...w.slice(1).map((x, i) => `${w[i]} ${x}`)];
}

export function vectorise(m: Pick<Model, 'vocab' | 'idf'>, index: Map<string, number>, text: string): Map<number, number> {
  const tf = new Map<number, number>();
  for (const tok of tokens(text)) { const i = index.get(tok); if (i !== undefined) tf.set(i, (tf.get(i) ?? 0) + 1); }
  let norm = 0;
  for (const [i, n] of tf) { const x = (1 + Math.log(n)) * m.idf[i]; tf.set(i, x); norm += x * x; }
  norm = Math.sqrt(norm) || 1;
  for (const [i, x] of tf) tf.set(i, x / norm);
  return tf;
}

export function probabilities(m: Model, index: Map<string, number>, text: string): number[] {
  const x = vectorise(m, index, text);
  const z = m.bias.map((b, k) => { let s = b; for (const [i, val] of x) s += m.weights[k][i] * val; return s; });
  const max = Math.max(...z), e = z.map((q) => Math.exp(q - max)), sum = e.reduce((a, b) => a + b, 0);
  return e.map((q) => q / sum);
}

let index: Map<string, number> | null = null;
export function modelCategory(text: string): { category: Category; confidence: number } | undefined {
  if (!model.vocab.length) return undefined;
  index ??= new Map(model.vocab.map((w, i) => [w, i]));
  if (!tokens(text).some((w) => index!.has(w))) return undefined;
  const p = probabilities(model, index, text);
  const k = p.indexOf(Math.max(...p));
  return { category: model.labels[k] as Category, confidence: p[k] };
}

const indexes = new Map<Model, Map<string, number>>();
/** How sure a yes or no model is that the answer is yes, or null when it knows none of the words. */
export function yesChance(task: keyof typeof yesNo, text: string): number | null {
  const m = yesNo[task];
  let words = indexes.get(m);
  if (!words) indexes.set(m, (words = new Map(m.vocab.map((w, i) => [w, i]))));
  return tokens(text).some((w) => words.has(w)) ? probabilities(m, words, text)[1] : null;
}
export const saysYes = (task: keyof typeof yesNo, text: string) => (yesChance(task, text) ?? 0) >= (yesNo[task].meta.threshold as number);

/**
 * `fixed` is the category of the extraction rule that found the item, if there was one, and it wins.
 * For free sentences the model decides when it is confident enough, and keyword rules are the fallback.
 */
export const MODEL_THRESHOLD = 0.35;
export function classify(text: string, fixed?: Category): Classification {
  const m = modelCategory(text);
  if (fixed) return { category: fixed, by: 'rule', model: m };
  if (m && m.confidence >= MODEL_THRESHOLD) return { category: m.category, by: 'model', model: m };
  const rule = ruleCategory(text);
  return rule ? { category: rule, by: 'rule', model: m } : { category: 'Scope', by: 'default', model: m };
}
export { CATEGORIES };
