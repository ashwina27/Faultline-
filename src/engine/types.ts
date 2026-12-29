export const CATEGORIES = ['Scope', 'Functionality', 'Timeline', 'Content', 'Design', 'Budget', 'Responsibility'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Status = 'Confirmed' | 'Unclear' | 'Missing';
export type Quality = 'Strong' | 'Moderate' | 'Weak' | 'None';
export type Owner = 'Client' | 'Builder' | 'Unassigned';
export type Level = 'High' | 'Medium' | 'Low';
export type CheckerName = 'Scope' | 'Time' | 'Content' | 'Owner' | 'Done';

/** A quote. `source.slice(start, end) === quote` always holds for the text it came from. */
export interface Evidence {
  quote: string;
  start: number;
  end: number;
  sentence: string;
  source: 'request' | 'reply';
  replyId?: string;
}

export interface VagueHit {
  term: string;
  quote: string;
  start: number;
  end: number;
  key: string;
  category: Category;
  readings: [string, string];
  clarifiedBy?: string;
}

export type Value =
  | { type: 'date'; id: string; text: string }
  | { type: 'duration'; days: number; text: string }
  | { type: 'money'; id: string; text: string; amount: number }
  | { type: 'count'; n: number; unit: string; text: string };

export type Kind =
  | 'deliverable' | 'size' | 'feature' | 'constraint' | 'content' | 'design'
  | 'date' | 'budget' | 'responsibility' | 'done' | 'vague' | 'other';

export interface Classification {
  category: Category;
  by: 'rule' | 'model' | 'user' | 'default';
  model?: { category: Category; confidence: number };
}

export interface Item {
  id: string;
  /** Decision this item answers, such as `timeline.deadline` or `feature:blog`. */
  key: string;
  kind: Kind;
  label: string;
  category: Category;
  status: Exclude<Status, 'Missing'>;
  evidence: Evidence;
  also: Evidence[];
  reason: string;
  excluded?: boolean;
  owner?: Owner;
  covers?: string[];
  value?: Value;
  classification: Classification;
  conflictsWith?: string[];
}

export interface Risk {
  points: number;
  level: Level;
  factors: { label: string; points: number; applies: boolean; why: string }[];
}

/** One row of the Evidence File. */
export interface Requirement {
  id: string;
  ref: string;
  key: string;
  label: string;
  category: Category;
  status: Status;
  sentence: string | null;
  evidence: Evidence | null;
  also: Evidence[];
  quality: Quality;
  qualityWhy: string;
  reason: string;
  risk: Risk;
  acceptance: string[];
  classification: Classification;
  excluded: boolean;
  owner?: Owner;
  kind: Kind | 'missing';
}

export interface Option {
  letter: string;
  text: string;
  /** What gets recorded if the client picks this. */
  label: string;
  status?: 'Confirmed' | 'Unclear';
  owner?: Owner;
  covers?: string[];
  excluded?: boolean;
  supersedes?: string[];
  value?: Value;
  /** Used when one answer names two owners. */
  parts?: { label: string; owner: Owner; covers: string[] }[];
}

export interface Question {
  key: string;
  number: number;
  friendly: string;
  formal: string;
  why: string;
  options: Option[];
  risk: Risk;
  category: Category;
  collisionId?: string;
}

export interface Collision {
  id: string;
  type: 'contradiction' | 'tension';
  title: string;
  explanation: string;
  a: { label: string; evidence: Evidence };
  b: { label: string; evidence: Evidence };
  itemIds: string[];
  category: Category;
  friendly: string;
  formal: string;
  options: Omit<Option, 'letter'>[];
}

export interface Change {
  id: string;
  replyId: string;
  type: 'answers' | 'new-scope' | 'contradiction';
  title: string;
  before: string;
  after: string;
  quote: string;
  items: Item[];
  supersedes: string[];
  resolvesCollision?: string;
  status: 'pending' | 'approved' | 'rejected';
  decidedAt?: string;
}

export interface Reply { id: string; text: string; at: string; unread: string[] }

export interface GateConfig { blockers: Record<string, boolean>; minCompleteness: number }

export interface Session {
  version: 2;
  id: string;
  title: string;
  request: string;
  createdAt: string;
  updatedAt: string;
  replies: Reply[];
  changes: Change[];
  numbering: Record<string, number>;
  categoryOverrides: Record<string, Category>;
  brief: { edits: Record<string, string>; removed: string[]; added: { id: string; section: string; text: string }[] };
  done: { checked: Record<string, boolean>; edits: Record<string, string>; removed: string[]; added: { id: string; group: string; text: string }[] };
  tone: 'friendly' | 'formal';
  gate: GateConfig;
  /** The request text before the last edit, kept for Version Compare. */
  previous?: string;
  /** Hours and rate typed by the user for the Scope Creep Meter. */
  meter?: { rate: number; currency: string; hours: Record<string, number> };
}

export interface CategoryScore {
  category: Category;
  weight: number;
  status: Status;
  earned: number;
  why: string;
  toFull: string | null;
}

export interface CheckerResult {
  name: CheckerName;
  state: 'Clear' | 'Open' | 'Blocked';
  findings: { text: string; status: Status; blocking: boolean }[];
}

export interface GateResult {
  ready: boolean;
  verdict: 'READY TO START' | 'NOT YET';
  reasons: { key: string; text: string }[];
  passed: { key: string; text: string }[];
}

export interface TreeNode {
  key: string;
  label: string;
  status: 'Unclear' | 'Missing';
  risk: Risk;
  impacts: { area: string; effect: string; then?: string }[];
  touches: string[];
}

export interface Analysis {
  request: string;
  items: Item[];
  requirements: Requirement[];
  vague: VagueHit[];
  collisions: Collision[];
  questions: Question[];
  completeness: { total: number; categories: CategoryScore[] };
  checkers: CheckerResult[];
  gate: GateResult;
  tree: TreeNode[];
  owners: Record<Owner, { text: string; quote: string | null; id: string }[]>;
  decisions: Record<string, Status>;
  risks: { high: number; medium: number; low: number };
  notices: string[];
}
