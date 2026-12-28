/**
 * Extraction: turns text into quoted items. Pure function of its input.
 * An item is Confirmed only when an explicit statement with an exact quote supports it.
 */
import type { Category, Item, Kind, Owner, Value, VagueHit } from './types';
import { COLOURS, CONSTRAINTS, CONTENT, DELIVERABLES, FEATURES, VAGUE } from './lexicon';
import { NUM, cap, clauses, clip, plain, sentences, tidy, toNum } from './text';
import type { Span } from './text';
import { quote, verify } from './evidence';
import { classify } from './classify';

export interface ExtractOptions {
  source?: 'request' | 'reply';
  replyId?: string;
  /** Whose voice is the text in? A proposal is written by the builder, so "we" flips. */
  voice?: 'client' | 'builder';
  /** Key of the question being answered. Waives the need for a cue such as "deadline". */
  focus?: string;
  /** Prefix that keeps ids from replies apart from ids in the request. */
  idPrefix?: string;
}
export interface Extraction { items: Item[]; vague: VagueHit[]; notices: string[] }

const rx = (src: string, flags = 'gi') => new RegExp(src, flags);

/* Phrases that look negative but are not. They are blanked before negators are read. */
const NOT_NEGATIVE = /\b(?:no later than|not later than|no more than|no less than|no fewer than|not only|no (?:problem|doubt|worries)|(?:don't|do not|never) forget(?: to)?|(?:can't|cannot|can not|won't|will not|not)\s+(?:\w+\s+){0,3}?without|not without|not sure|no idea|(?:don't|do not) know|(?:haven't|have not|not) (?:yet )?decided|don't mind|why not)\b/gi;
const NEGATOR = /\b(?:no|not|never|without|don't|do not|doesn't|does not|won't|will not|shouldn't|mustn't|cannot|can't|isn't|aren't|excluding|exclude|except|skip|leave (?:out|off)|omit|avoid|rather than|instead of|neither|nor|drop|remove)\b/gi;
const TRAILING_NOT = /\b(?:(?:is|are|will be)\s*(?:not|n't)|isn't|aren't|not)\s+(?:needed|required|necessary|wanted|important|included|part of)\b|\bout of scope\b/i;
const HEDGE = /\b(?:maybe|perhaps|possibly|might|if possible|if (?:there is|there's|we have) time|not sure|no idea|don't know|do not know|something like|some (?:kind|sort) of|or something|probably|ideally|would be nice|nice to have|could be|thinking (?:of|about)|considering|i guess|at some point|eventually|later on|undecided|(?:haven't|have not|not) (?:yet )?decided|tbd|tbc|to be (?:confirmed|decided)|up to you|you decide|either)\b/i;
const APPROX = /\b(?:around|about|roughly|approximately|approx\.?|somewhere near|ish)\s*$/i;
const POLITE = /^\s*(?:hi|hello|hey)?[\s,]*(?:please\s+)?(?:can|could|would|will) (?:you|we|i|it|the)\b/i;
const NEED = /\b(?:need|needs|want|wants|should|must|require[sd]?|would like|'d like|have to|has to|looking for|include|add|please|make sure|let (?:customers|users|people)|able to|allow|expect|it would)\b/i;
const ABOUT = /^\s*(?:hi|hello|hey)?[\s,!]*(?:(?:we|i)(?:'re|'m| are| am| make| sell| run| offer| bake| own| have been| started| teach| build and)|(?:our|my) (?:\w+ ){0,2}(?:shop|bakery|company|business|studio|team|brand|clinic|school|store|cakes|products|customers) (?:is|are|has|sells?|makes?|love|costs?|comes?))\b/i;
const CHATTER = /\b(?:hear from you|talk soon|speak soon|get back to (?:me|us)|look(?:ing)? forward|thank(?:s| you)|best regards|kind regards|cheers)\b/i;

const MONTHS = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MLEN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DATE_CUE = /\b(?:by|before|deadline|due|launch\w*|go(?:es)? live|live|ready|deliver\w*|finish\w*|complete[d]?|need(?:ed)?|until|no later than)\b/i;
const HISTORY = /\b(?:founded|since|opened|established|started|born|last (?:year|month))\b/i;
const MILESTONE = /\b(?:draft|first version|mock-?ups?|phase|beta|wireframes?|kick-?off|start(?:ing)? on|meeting)\b/i;
const MONEY = "(?:₹|rs\\.?|inr|\\$|usd|€|eur|£|gbp)\\s?\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakhs?|m)?\\b(?:\\s*(?:-|to)\\s*(?:₹|rs\\.?|\\$|€|£)?\\s?\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakhs?|m)?\\b)?|\\b\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakhs?)?\\s?(?:rupees|dollars|euros|pounds|usd|inr|eur|gbp)\\b";
const BUDGET_CUE = /\b(?:budget|spend|afford|price range|quote|for the project|maximum|max|pay you|our limit|up to|total)\b/i;
const NOT_BUDGET = /\b(?:customers?|users?|visitors?|they|each|per (?:cake|item|person|order)|orders? (?:over|above)|costs? from|start(?:s|ing)? (?:at|from))\b/i;
const UNITS = 'pages?|screens?|slides?|posts?|concepts?|variations?|versions?|sections?|designs?|banners?|articles?|(?:rounds? of )?revisions?|sides?|seconds?|minutes?';
const PAGE = '(?:home(?: ?page)?|about(?: us)?|contact(?: us)?|menu|gallery|services|products|shop|blog|faqs?|pricing|portfolio|team|testimonials|events|careers|order(?:ing)?)';

const SUPPLY = 'provide|send|supply|give|share|upload|prepare|handle|arrange|organi[sz]e|take care of|sort out|buy|register|pay for|email';
const CRAFT = 'set up|write|translate|approve|sign off(?: on)?|review|host|maintain|test|shoot|photograph|take|proofread|update|manage|design|build|create|develop';
const OBJECT = /\b(?:text|copy|content|wording|descriptions?|photos?|images?|pictures?|menu|price list|logo|brand\w*|domain|hosting|web address|translations?|access|passwords?|data|files?|recipes?|videos?|everything|all of it|products? (?:list|details)|details|information|colou?rs|stock|testimonials|it|them|both)\b/i;

function covers(text: string): string[] {
  const out = new Set<string>();
  if (/\b(?:text|copy|content|wording|descriptions?|articles?|words|menu|price list|write|bios?|everything|recipes?)\b/i.test(text)) out.add('text');
  if (/\b(?:photos?|images?|pictures?|content|everything|photograph|shoot)\b/i.test(text)) out.add('images');
  if (/\b(?:host\w*|domain|web address)\b/i.test(text)) out.add('hosting');
  if (/\b(?:approve|sign off|final (?:say|approval|go-ahead)|review)\b/i.test(text)) out.add('approval');
  if (/\btranslat/i.test(text)) out.add('translation');
  return [...out];
}

export function parseDate(text: string): { value: Value | null; problem?: string; start: number; end: number } | null {
  const s = plain(text);
  const hits: { value: Value | null; problem?: string; start: number; end: number }[] = [];
  const make = (d: number, m: number, y: number | undefined, i: number, raw: string) => {
    const bad = m < 0 || m > 11 || d < 1 || d > MLEN[m] || (m === 1 && d === 29 && !!y && new Date(y, 1, 29).getMonth() !== 1);
    hits.push(bad
      ? { value: null, problem: `“${raw.trim()}” is not a real calendar date.`, start: i, end: i + raw.length }
      : { value: { type: 'date', id: `${m + 1}-${d}`, text: raw.trim() }, start: i, end: i + raw.length });
  };
  const month = (w: string) => MON.indexOf(w.slice(0, 3).toLowerCase());
  for (const m of s.matchAll(rx(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTHS})\\b(?:,?\\s+(\\d{4}))?`))) make(+m[1], month(m[2]), m[3] ? +m[3] : undefined, m.index, m[0]);
  for (const m of s.matchAll(rx(`\\b(${MONTHS})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*(?:${MONTHS}))(?:,?\\s+(\\d{4}))?`))) make(+m[2], month(m[1]), m[3] ? +m[3] : undefined, m.index, m[0]);
  for (const m of s.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) make(+m[3], +m[2] - 1, +m[1], m.index, m[0]);
  for (const m of s.matchAll(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4}|\d{2})\b/g)) {
    const a = +m[1], b = +m[2];
    if (a <= 12 && b <= 12 && a !== b) hits.push({ value: null, problem: `“${m[0]}” can be read as day/month or month/day.`, start: m.index, end: m.index + m[0].length });
    else make(a > 12 ? a : b, (a > 12 ? b : a) - 1, +m[3], m.index, m[0]);
  }
  hits.sort((x, y) => x.start - y.start || y.end - x.end);
  return hits[0] ?? null;
}

function money(raw: string): Value {
  const nums = [...raw.matchAll(/(\d[\d,]*(?:\.\d+)?)\s?(k|lakhs?|m)?/gi)].map((m) => {
    const n = Number(m[1].replace(/,/g, ''));
    const u = (m[2] ?? '').toLowerCase();
    return n * (u === 'k' ? 1e3 : u.startsWith('lakh') ? 1e5 : u === 'm' ? 1e6 : 1);
  });
  return { type: 'money', id: nums.join('-'), amount: nums[nums.length - 1], text: raw.trim() };
}

export function extract(source: string, opts: ExtractOptions = {}): Extraction {
  const from = { source: opts.source ?? 'request', replyId: opts.replyId } as const;
  const s = plain(source);
  const items: Item[] = [];
  const vague: VagueHit[] = [];
  const prefix = opts.idPrefix ?? '';
  const CLIENT: Owner = opts.voice === 'builder' ? 'Builder' : 'Client';
  const BUILDER: Owner = opts.voice === 'builder' ? 'Client' : 'Builder';
  let skippedSites: { span: Span; at: [number, number]; term: (typeof DELIVERABLES)[number]; why: string }[] = [];

  type Draft = {
    key: string; kind: Kind; label: string; category: Category; at: [number, number]; sentence: Span; ok: boolean; reason: string;
    excluded?: boolean; owner?: Owner; covers?: string[]; value?: Value; free?: boolean;
  };
  const add = (d: Draft) => {
    const evidence = quote(source, d.at[0], d.at[1], d.sentence, from);
    const exact = verify(source, evidence);
    const status = d.ok && exact ? 'Confirmed' : 'Unclear';
    const same = items.find((i) => i.key === d.key && i.kind === d.kind && !!i.excluded === !!d.excluded && i.owner === d.owner
      && (d.value ? JSON.stringify(i.value && 'id' in i.value ? i.value.id : i.value) === JSON.stringify('id' in d.value ? d.value.id : d.value) : !i.value && i.label.toLowerCase() === d.label.toLowerCase()));
    if (same) {
      if (same.evidence.start === evidence.start && same.evidence.end === evidence.end) return;
      same.also.push(evidence);
      if (same.status !== status) { same.status = 'Unclear'; same.reason = 'It is stated firmly in one place and uncertainly in another. Please review.'; }
      return;
    }
    let id = prefix + d.key, n = 2;
    while (items.some((i) => i.id === id)) id = `${prefix}${d.key}~${n++}`;
    items.push({
      id, key: d.key, kind: d.kind, label: d.label, category: d.category, status, evidence, also: [], reason: d.reason,
      ...(d.excluded ? { excluded: true } : {}), ...(d.owner ? { owner: d.owner } : {}), ...(d.covers ? { covers: d.covers } : {}), ...(d.value ? { value: d.value } : {}),
      classification: d.free ? classify(d.sentence.text) : classify(d.sentence.text, d.category),
    });
    if (d.free) items[items.length - 1].category = items[items.length - 1].classification.category;
  };

  let clauseNo = 0;
  for (const sent of sentences(source)) {
    const sp = s.slice(sent.start, sent.end);
    const chatter = CHATTER.test(sp);
    const polite = POLITE.test(sp);
    const isQuestion = /\?["')]*$/.test(sp) && !polite;
    for (const cl of clauses(sent)) {
      const c = s.slice(cl.start, cl.end);
      const masked = c.replace(NOT_NEGATIVE, (m) => (/\bsure|idea|know|decided/.test(m) ? m.replace(/\bno\b|\bnot\b|n't/gi, (x) => '~'.repeat(x.length)) : '~'.repeat(m.length)));
      const negs = [...masked.matchAll(NEGATOR)].map((m) => ({ end: m.index + m[0].length, word: m[0].toLowerCase() }));
      const trailing = TRAILING_NOT.exec(masked);
      const negated = (at: number) => negs.some((n) => n.end <= at) || (!!trailing && at < trailing.index);
      const hedged = isQuestion || HEDGE.test(c);
      const hedgeWhy = isQuestion ? 'The client asks about this instead of stating it.' : `The wording “${HEDGE.exec(c)?.[0] ?? ''}” leaves it open.`;
      const about = ABOUT.test(c) && !NEED.test(c) && !hedged;
      const taken: [number, number][] = [];
      const free = (a: number, b: number) => !taken.some(([x, y]) => a < y && b > x);
      const each = (re: RegExp, fn: (m: RegExpExecArray, a: number, b: number) => boolean | void) => {
        for (const m of c.matchAll(new RegExp(re.source, 'gi'))) {
          const a = m.index, b = a + m[0].length;
          if (!m[0].trim() || !free(a, b)) continue;
          if (fn(m as RegExpExecArray, a, b) !== false) taken.push([a, b]);
        }
      };
      const abs = (a: number, b: number): [number, number] => [cl.start + a, cl.start + b];
      const before = items.length;

      /* ---- who does what ---- */
      const covered = covers(c);
      const assign = (owner: Owner, a: number, b: number, action: string, firm: boolean, why: string) => {
        const making = /^(?:design|build|create|develop|test|maintain|update|manage)\b/i.test(action);
        const cov = covers(action).filter((x) => !making || x === 'hosting');
        const key = cov.includes('approval') ? 'responsibility.approver' : cov.includes('hosting') ? 'responsibility.hosting'
          : cov.includes('text') || cov.includes('images') ? 'responsibility.content' : `responsibility:${tidy(action).toLowerCase().slice(0, 40)}`;
        add({ key, kind: 'responsibility', category: 'Responsibility', label: `${owner === 'Unassigned' ? 'No owner named' : owner}: ${clip(tidy(action).replace(/[?!]+$/, ''), 80)}`, at: abs(a, b), sentence: sent, ok: firm && !hedged && owner !== 'Unassigned', reason: hedged ? hedgeWhy : why, owner, covers: cov });
      };
      let owned: Owner | null = null;
      const verbs = `(?:${SUPPLY}|${CRAFT})`;
      const you = rx(`\\b(?:you(?:'ll| will| should| must| need to| have to| to| can| could| may)?|(?:can|could|would|will) you(?: please| kindly)?|please)\\s+(?:also\\s+|please\\s+)?(${verbs})\\b\\s*(.*)$`).exec(c);
      const us = rx(`\\b(?:i|we|(?:my|our) (?!customers|users|visitors|clients)\\w+(?: \\w+)?|the client)(?:\\s+|(?='))(?:('ll|will|shall|can|could|might|may|are going to|am going to|would)\\s+)?(?:also\\s+|be able to\\s+)?(${verbs})\\b\\s*(.*)$`).exec(c);
      const third = /\b([A-Z][a-z]+) will (approve|sign off|provide|send|write|review|handle)\b\s*(.*)$/.exec(source.slice(cl.start, cl.end));
      const useful = (verb: string, rest: string) => rx(`^(?:${CRAFT})$`).test(verb) ? !/^(?:set up|build|create|develop|design|test|manage|update|take)$/i.test(verb) || OBJECT.test(rest) || (/^(?:design|build|create|develop)$/i.test(verb) && !!rest.trim()) : OBJECT.test(rest);
      if (you && useful(you[1], you[2])) {
        const act = `${you[1]} ${you[2]}`;
        if (negated(you.index + 3)) assign('Unassigned', you.index, you.index + you[0].length, act, false, 'The client says the builder is not doing this, but names nobody else.');
        else { owned = BUILDER; assign(BUILDER, you.index, you.index + you[0].length, act, !/^you (?:can|could|may)/i.test(you[0]), /^you (?:can|could|may)/i.test(you[0]) ? 'This is an offer, not an assignment.' : 'The request asks the other side to do this in plain words.'); }
      } else if (us && useful(us[2], us[3]) && !/\bwant|need\b/i.test(us[0].slice(0, us[0].length - us[3].length))) {
        const act = `${us[2]} ${us[3]}`;
        const firm = !us[1] || /'ll|will|shall|going/.test(us[1]);
        if (negs.length) assign('Unassigned', us.index, us.index + us[0].length, act, false, 'The writer says they will not do this and names nobody else.');
        else { owned = CLIENT; assign(CLIENT, us.index, us.index + us[0].length, act, firm, firm ? 'The writer takes this on in plain words.' : `“${us[1]}” is an offer, not a commitment.`); }
      } else if (third && useful(third[2], third[3]) && !/^(?:It|This|That|He|She|They|There|Someone|Customers?|Users?)$/.test(third[1])) {
        const act = `${third[2]} ${third[3]}`, isApproval = covers(act).includes('approval');
        add({ key: isApproval ? 'responsibility.approver' : covers(act).some((x) => x === 'text' || x === 'images') ? 'responsibility.content' : `responsibility:${third[1].toLowerCase()}`, kind: 'responsibility', category: 'Responsibility', label: `${third[1]}: ${clip(tidy(act), 80)}`, at: abs(third.index, third.index + third[0].length), sentence: sent, ok: isApproval && !hedged, reason: isApproval ? 'A named person is given this job.' : `${third[1]} is named, but not which side they are on.`, owner: 'Unassigned', covers: covers(act) });
        owned = 'Unassigned';
      } else {
        const p = rx(`\\b((?:the |all |our )?(?:text|copy|content|photos?|images?|pictures|domain|hosting|translations?)(?: and (?:text|photos?|images?|copy|hosting))?)\\s+(?:will|to|must|should|needs? to|can)\\s+be\\s+(?:provided|supplied|written|sent|taken|arranged|handled|shared)(?:\\s+by\\s+(us|me|you|\\w+))?`).exec(c);
        if (p && !negs.length) {
          const by = p[2]?.toLowerCase();
          const o: Owner = by === 'us' || by === 'me' ? CLIENT : by === 'you' ? BUILDER : 'Unassigned';
          owned = o;
          assign(o, p.index, p.index + p[0].length, p[0].replace(/\s+by\s+\w+$/, ''), true, o === 'Unassigned' ? 'The sentence does not say who does it.' : 'The sentence names who does it.');
        }
      }

      /* ---- numbers that carry decisions ---- */
      const focus = opts.focus;
      if (!HISTORY.test(c)) {
        const d = parseDate(c);
        if (d) {
          taken.push([d.start, d.end]);
          const handover = owned === CLIENT && (covered.length > 0) && !/\b(?:launch|live|deadline)\b/i.test(c);
          const cue = DATE_CUE.test(sp) || focus === 'timeline.deadline';
          const approx = APPROX.test(c.slice(0, d.start));
          const key = handover || MILESTONE.test(c) ? 'timeline.milestone' : 'timeline.deadline';
          const ok = !!d.value && cue && !hedged && !approx && !negated(d.start);
          add({
            key, kind: 'date', category: 'Timeline', at: abs(d.start, d.end), sentence: sent, ok, value: d.value ?? undefined,
            label: `${key === 'timeline.milestone' ? (handover ? 'Content handover' : 'Milestone') : 'Deadline'}: ${c.slice(d.start, d.end)}`,
            reason: d.problem ?? (hedged ? hedgeWhy : approx ? 'The date is approximate.' : !cue ? 'A date appears, but not what it is for.' : 'The request states a specific date.'),
          });
        }
        each(rx(`\\b(?:in|within|under|less than)\\s+(?:the next\\s+|about\\s+|around\\s+)?(?:(${NUM}|an?)\\s*(?:-|to)\\s*)?(${NUM}|an?)\\s+(?:working |business )?(day|week|month)s?\\b|\\b(${NUM})[- ](day|week|month) (?:deadline|turnaround|timeline)|\\b(?:deadline|timeline) (?:is|of) (${NUM}) (day|week|month)s?\\b${focus === 'timeline.deadline' ? `|^\\s*(${NUM}) (day|week|month)s?` : ''}`), (m, a, b) => {
          if (/\b(?:customers?|users?|orders?|visitors?|reply|respond|shipping)\b/i.test(c)) return false;
          const n = toNum(m[2] ?? m[4] ?? m[6] ?? m[8]), u = (m[3] ?? m[5] ?? m[7] ?? m[9]).toLowerCase();
          const approx = /about|around/i.test(m[0]);
          const handover = owned === CLIENT && covered.length > 0;
          add({ key: handover ? 'timeline.milestone' : 'timeline.deadline', kind: 'date', category: 'Timeline', at: abs(a, b), sentence: sent, ok: !hedged && !approx && !negated(a), label: `${handover ? 'Content handover' : 'Deadline'}: ${m[0]}`, value: { type: 'duration', days: n * (u === 'day' ? 1 : u === 'week' ? 7 : 30), text: m[0] }, reason: hedged ? hedgeWhy : approx ? 'The length is approximate.' : 'The request states a specific length of time. The start date still needs agreeing.' });
        });
      }
      const moneyRe = focus === 'budget.amount' ? `${MONEY}|^\\s*\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakhs?)?\\b` : `${MONEY}|(?<=\\bbudget (?:is |of |: ?)?(?:about |around |up to )?)\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakhs?)?\\b`;
      each(rx(moneyRe), (m, a, b) => {
        const cue = BUDGET_CUE.test(sp) || focus === 'budget.amount';
        if (!cue || (NOT_BUDGET.test(c) && !/\bbudget\b/i.test(c))) return;
        const approx = APPROX.test(c.slice(0, a));
        add({ key: 'budget.amount', kind: 'budget', category: 'Budget', at: abs(a, b), sentence: sent, ok: !hedged && !approx && !negated(a), label: `Budget: ${/\b(?:up to|max(?:imum)?|under|below|no more than)\s*(?:of |is )?$/i.test(c.slice(0, a)) ? 'up to ' : ''}${m[0].trim()}`, value: money(m[0]), reason: hedged ? hedgeWhy : approx ? 'The amount is approximate.' : 'The request states an amount.' });
      });

      /* ---- size ---- */
      each(rx(`\\b(?:(${NUM})\\s*(?:-|to)\\s*)?(${NUM})[- ]?(?:(?!and\\b|or\\b)[a-z]+[- ])?(${UNITS})\\b`), (m, a, b) => {
        if (/^one$/i.test(m[2]) && /page/i.test(m[3]) && !m[1]) return false; // "one page" is a landing page
        if (/^(?:seconds?|minutes?)$/i.test(m[3]) && !/\b(?:video|reel|clip|animation|long)\b/i.test(c)) return false;
        const approx = APPROX.test(c.slice(0, a)) || /at least\s*$/i.test(c.slice(0, a));
        const neg = negated(a);
        if (neg && !/no more than|not more than/i.test(c)) return;
        const side = /revision/i.test(m[3]);
        add({ key: side ? 'scope.revisions' : 'scope.size', kind: 'size', category: 'Scope', at: abs(a, b), sentence: sent, ok: !hedged && !approx, label: `${m[1] ? `${m[1]} to ` : ''}${m[2]} ${m[3].toLowerCase().replace(/s$/, '')}${toNum(m[2]) === 1 ? '' : 's'}`, value: { type: 'count', n: toNum(m[2]), unit: m[3].toLowerCase().replace(/s$/, ''), text: m[0].trim() }, reason: hedged ? hedgeWhy : approx ? 'The number is approximate or has no upper limit.' : 'The request states a number.' });
      });
      if (focus === 'scope.size') each(rx(`^\\s*(${NUM})\\s*$`), (m, a, b) => { add({ key: 'scope.size', kind: 'size', category: 'Scope', at: abs(a, b), sentence: sent, ok: !hedged, label: `${m[1]} pages or items`, value: { type: 'count', n: toNum(m[1]), unit: 'item', text: m[1] }, reason: 'The client answered with a number.' }); });
      each(rx(`\\b${PAGE}(?:\\s*(?:,|&|and|\\+|/)+\\s*(?:and\\s+)?(?:an?\\s+)?${PAGE})+(?:\\s+(?:web ?)?(?:pages?|sections?))?`), (m, a, b) => {
        const names = m[0].match(rx(PAGE))!;
        const paged = /\b(?:pages?|sections?)\b/i.test(c);
        if (!paged && names.length < 4) return false;
        if (names.length < 2 || negated(a)) return false;
        add({ key: 'scope.size', kind: 'size', category: 'Scope', at: abs(a, b), sentence: sent, ok: !hedged, label: `${names.length} named pages: ${names.map((x) => (/^faqs?$/i.test(x) ? 'FAQ' : cap(x.toLowerCase()))).join(', ')}`, value: { type: 'count', n: names.length, unit: 'page', text: m[0] }, reason: hedged ? hedgeWhy : 'The request names each page.' });
      });

      /* ---- features and constraints ---- */
      for (const f of [...FEATURES, ...CONSTRAINTS]) each(f.re, (m, a, b) => {
        if (about && f.kind === 'feature' && !/form|login|panel/.test(m[0])) return;
        if (owned && f.key === 'feature:reviews') return;
        const neg = negated(a);
        const name = f.kind === 'constraint' ? `${f.label}: ${m[0]}` : f.label;
        add({ key: f.key, kind: f.kind, category: f.category, at: abs(a, b), sentence: sent, ok: !hedged, excluded: neg, label: neg ? `Not included: ${name.toLowerCase()}` : name, reason: hedged ? hedgeWhy : neg ? 'The request rules this out in plain words.' : 'The request names this directly.' });
      });

      /* ---- design ---- */
      const design = (label: string, a: number, b: number, ok: boolean, reason: string, key = 'design.direction') =>
        add({ key, kind: 'design', category: 'Design', label, at: abs(a, b), sentence: sent, ok: ok && !hedged, reason: hedged ? hedgeWhy : reason });
      each(rx(`(?:https?:\\/\\/|www\\.)\\S+|\\b[a-z0-9-]+\\.(?:com|in|org|net|co|io|design)\\b(?:\\/\\S*)?`), (m, a, b) => {
        if (!/\b(?:like|similar|inspired|reference|look|style|match)\b/i.test(c) && focus !== 'design.direction') return;
        design(`Reference: ${m[0]}`, a, b, !negated(a), 'The request points to a specific reference.');
      });
      each(rx(`#[0-9a-f]{6}\\b|\\b(?:(?:dark|light|deep|pale|bright|navy|forest|emerald)\\s+)?(?:${COLOURS})(?:\\s*(?:,|and|&|/|\\+|with)+\\s*(?:(?:dark|light|deep|pale|bright)\\s+)?(?:${COLOURS}))+\\b|\\b(?:${COLOURS})\\s+(?:theme|palette|colou?rs?|colou?r scheme|tones?|background|branding)\\b|(?<=\\bcolou?rs?\\b\\W*(?:(?:are|is|should be|must be|to be|like|in)\\W+)?)(?:${COLOURS})\\b`), (m, a, b) => {
        if (negated(a)) { add({ key: 'design.avoid', kind: 'design', category: 'Design', label: `Avoid: ${m[0]}`, at: abs(a, b), sentence: sent, ok: !hedged, excluded: true, reason: 'The request rules this out.' }); return; }
        design(`Colours: ${m[0]}`, a, b, true, 'The request names specific colours.');
      });
      each(/\bbrand(?:ing)? (?:guidelines?|guide|book|kit|colou?rs?)|style guide\b/i, (m, a, b) => design(`Follow ${m[0]}`, a, b, /\b(?:have|follow|use|using|attach\w*|send|match|share|provide|our)\b/i.test(c), 'The request points to an existing brand guide.'));
      each(/\b(?:lots of |many |some )?animations?\b|\banimated\b/i, (m, a, b) => { const n = negated(a); add({ key: 'design.animation', kind: 'design', category: 'Design', label: n ? 'Not included: animation' : 'Animation', at: abs(a, b), sentence: sent, ok: !hedged, excluded: n, reason: hedged ? hedgeWhy : 'The request names this directly.' }); });

      /* ---- content ---- */
      for (const k of CONTENT) each(k.re, (m, a, b) => {
        if (about || /\bstock\s*$/i.test(c.slice(0, a)) && !negated(a)) return;
        if (k.id === 'text' && /\btext (?:message|me|us)|\ba copy\b/i.test(c)) return;
        const neg = negated(a);
        const have = /\b(?:have|has|ready|attach\w*|already|got|existing|available)\b/i.test(c);
        const make = /\b(?:needs? (?:to be )?(?:written|created|taken|shot|made|writing)|copywriter|photographer|to be (?:written|created|taken))\b/i.test(c) || /^(?:write|take|shoot|create)\b/i.test(us?.[2] ?? you?.[1] ?? '');
        if (neg && !have) { add({ key: `content:no-${k.id}`, kind: 'content', category: 'Content', label: `Not included: ${tidy(c.slice(Math.max(0, a - 8), b)).split(' ').slice(-2).join(' ')}`, at: abs(a, b), sentence: sent, ok: !hedged && !owned, excluded: true, reason: hedged ? hedgeWhy : 'The request rules this out.' }); return; }
        const state = neg ? 'not available' : make ? 'to be created' : have ? 'available' : owned === 'Client' ? 'to be supplied by the client' : owned === 'Builder' ? 'to be supplied by the builder' : 'source not stated';
        add({ key: 'content.materials', kind: 'content', category: 'Content', label: `${k.label}: ${state}`, at: abs(a, b), sentence: sent, ok: !hedged && !neg && state !== 'source not stated', covers: k.covers, reason: hedged ? hedgeWhy : neg ? 'The client does not have this yet and does not say who will make it.' : state === 'source not stated' ? 'Content is mentioned, but not whether it exists or who will supply it.' : 'The request says where this comes from.' });
      });

      /* ---- deliverables ---- */
      if (!about || /\bneed|want\b/i.test(c)) for (const d of DELIVERABLES) each(d.re, (m, a, b) => {
        const pre = c.slice(0, a);
        if (/^\s+(?:that\s+|which\s+)?you\s+(?:built|made|did|designed|created)\b/i.test(c.slice(b))) { skippedSites.push({ span: sent, at: abs(a, b), term: d, why: 'It refers to earlier work that is not described here.' }); return; }
        if (/\b(?:like|similar to|inspired by|same as)\s+(?:\S+\s+){0,3}$/i.test(pre) || /\byour\s+(?:\w+\s)?$/i.test(pre)) return;
        if (d.key === 'deliverable:logo' && (/\b(?:have|has|send|provide|share|supply|attach\w*|give|use|existing|with|and)\b[^,]*$/i.test(pre) && !/\b(?:need|want|design|create|make|redesign)\b/i.test(c) || owned === 'Client')) {
          add({ key: 'design.asset', kind: 'design', category: 'Design', label: negated(a) ? 'No logo exists yet' : 'Logo: supplied by the client', at: abs(a, b), sentence: sent, ok: !hedged && !negated(a) && (owned === 'Client' || /\bhave|has|attach/i.test(c)), reason: hedged ? hedgeWhy : 'The request mentions an existing logo.' });
          return;
        }
        if (/\b(?:current|existing|old|previous|competitor'?s?)\s+(?:\w+\s)?$/i.test(pre) || /\bhave (?:an?|our|the|already an?)\s+(?:\w+\s)?$/i.test(pre) || /\b(?:for|on|to|from|into|of|about)\s+(?:our|my|the|this|an?)\s+(?:new\s+|own\s+)?$/i.test(pre) && !/\b(?:quote|price|cost|budget|looking|request)\b[^,]*$/i.test(pre)) {
          skippedSites.push({ span: sent, at: abs(a, b), term: d, why: 'It is mentioned as something that exists or as the place where the work goes. Please review.' });
          return;
        }
        const neg = negated(a);
        if (d.key === 'deliverable:video' && /\b(?:our|the|have)\b[^,]*$/i.test(pre) && !NEED.test(c)) return;
        const known = !neg && items.some((i) => i.kind === 'deliverable' && !i.excluded && ['deliverable:online-store', 'deliverable:landing-page', 'deliverable:web-app'].includes(i.key));
        if (d.key === 'deliverable:website' && known) return; // "the site" refers back
        add({ key: d.key, kind: 'deliverable', category: 'Scope', at: abs(a, b), sentence: sent, ok: !hedged, excluded: neg, label: neg ? `Not included: ${d.label.toLowerCase()}` : d.label, reason: hedged ? hedgeWhy : neg ? 'The request rules this out in plain words.' : 'The request names this as the thing to be made.' });
        if (d.key === 'deliverable:landing-page' && !neg) add({ key: 'scope.size', kind: 'size', category: 'Scope', at: abs(a, b), sentence: sent, ok: !hedged, label: '1 page', value: { type: 'count', n: 1, unit: 'page', text: m[0] }, reason: hedged ? hedgeWhy : 'A landing page is a single page.' });
      });

      /* ---- finish line ---- */
      const done = /\b(?:done|finished|complete|completed|successful|a success|accepted|acceptance|sign[- ]?off)\s+(?:when|once|only when|if|means|criteria)\b.*$|\bdefinition of done\b.*$/i.exec(c);
      if (done) add({ key: 'done.definition', kind: 'done', category: 'Scope', label: `Finished ${clip(tidy(done[0].replace(/^\w+\s+/, '')), 90)}`, at: abs(done.index, done.index + done[0].length), sentence: sent, ok: !hedged && !VAGUE.some((v) => new RegExp(v.re.source, 'i').test(done[0])) && !/\b(?:happy|satisfied|looks? good|perfect)\b/i.test(done[0]), reason: hedged ? hedgeWhy : /\b(?:happy|satisfied|looks? good|perfect)\b/i.test(done[0]) ? 'The finish line depends on a feeling, so it cannot be tested.' : 'The request states when the work counts as finished.' });

      /* ---- vague words ---- */
      const seen: [number, number][] = [];
      if (!chatter && !about) for (const term of VAGUE) for (const m of c.matchAll(new RegExp(term.re.source, 'gi'))) {
        const a = m.index, b = a + m[0].length;
        if (seen.some(([x, y]) => a < y && b > x)) continue;
        if (/^(?:quick|fast) (?:question|note|call|chat)/i.test(c.slice(a)) || /^nice to have/i.test(c.slice(a)) || /^cool(?:ing|er)/i.test(c.slice(a))) continue;
        if (/^clean$/i.test(m[0]) && /^clean (?:up|the|our)\b/i.test(c.slice(a))) continue;
        if (negated(a) && !/nothing/i.test(m[0])) continue;
        if (term.key === 'timeline.deadline' && ((owned === CLIENT && covered.length) || /\bcustomers?|orders?\b/i.test(c)) && !DATE_CUE.test(c)) continue;
        seen.push([a, b]);
        const [x, y] = abs(a, b);
        vague.push({ term: term.term, quote: source.slice(x, y), start: x, end: y, key: term.key, category: term.category, readings: term.readings });
        add({ key: term.key, kind: 'vague', category: term.category, label: `“${source.slice(x, y)}” is not defined`, at: [x, y], sentence: sent, ok: false, reason: `“${source.slice(x, y)}” can be read in more than one way.` });
      }

      /* ---- anything else that sounds like a requirement ---- */
      const words = tidy(c).split(' ').length;
      if (items.length === before && !taken.length && !seen.length && !chatter && !about && !owned && words >= 3 && (NEED.test(c) || sent.bullet || (focus && !focus.startsWith('timeline')))) {
        const neg = negs.length > 0;
        add({ key: `clause:${++clauseNo}`, kind: 'other', category: 'Scope', label: cap(clip(tidy(source.slice(cl.start, cl.end)), 90)), at: [cl.start, cl.end], sentence: sent, ok: false, free: true, reason: neg ? 'It sounds like something to leave out, but no rule covers it. Please review.' : 'It sounds like a requirement, but no rule covers it. Please review.' });
      }
    }
  }

  /* A site that was only mentioned in passing still beats having no deliverable at all. */
  if (opts.source !== 'reply' && !items.some((i) => i.kind === 'deliverable' && !i.excluded)) {
    const k = skippedSites[0];
    if (k) add({ key: k.term.key, kind: 'deliverable', category: 'Scope', label: k.term.label, at: k.at, sentence: k.span, ok: false, reason: k.why });
  }
  skippedSites = [];

  /* A concrete date, amount or number clarifies the loose word beside it. */
  for (const key of ['timeline.deadline', 'budget.amount', 'scope.size']) {
    const firm = items.find((i) => i.key === key && i.status === 'Confirmed' && i.value);
    if (!firm) continue;
    for (const h of vague) if (h.key === key) h.clarifiedBy = firm.label;
    for (let i = items.length - 1; i >= 0; i--) if (items[i].key === key && items[i].kind === 'vague') items.splice(i, 1);
  }

  const notices: string[] = [];
  const letters = source.match(/\p{L}/gu) ?? [];
  if (letters.length > 20 && letters.filter((l) => !/\p{Script=Latin}/u.test(l)).length / letters.length > 0.3) notices.push('Faultline reads English only. Parts of this text were not checked.');
  return { items, vague, notices };
}
