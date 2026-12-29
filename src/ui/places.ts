/** Where each feature lives in the workspace. A link such as #workspace/tree opens that part. */
export type Tab = 'review' | 'brief' | 'ask' | 'update' | 'start' | 'compare';
export const PLACES: Record<string, [Tab, string]> = {
  evidence: ['review', 'evidence'], vague: ['review', 'vague'], second: ['review', 'second'], completeness: ['review', 'completeness'], collision: ['review', 'collision'], tree: ['review', 'tree'], risk: ['review', 'evidence'], category: ['review', 'evidence'],
  answer: ['update', 'answer'], ledger: ['update', 'ledger'], creep: ['update', 'creep'], change: ['update', 'creep'],
  path: ['ask', 'path'], questions: ['ask', 'questions'], link: ['ask', 'send'], language: ['ask', 'questions'],
  gate: ['start', 'gate'], checkers: ['start', 'checkers'], guard: ['start', 'guard'], done: ['brief', 'done'], owes: ['brief', 'owes'], compare: ['compare', 'compare'],
};
/** The request behind the home page. A feature link opens it when no request is open yet. */
export const SAMPLE = 'We need a modern website with a contact form. Please launch by 10 June. The site must be live by 24 May. Customers send us their event details.';
export const SAMPLE_REPLY = '1A, 2B, 3A, 4A';
