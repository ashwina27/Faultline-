import type { Session } from './types';
import { extract } from './extract';

export interface LedgerEntry { id: string; type: 'Original' | 'Client reply' | 'Proposed' | 'Approved' | 'Rejected' | 'New scope' | 'Contradiction'; at: string; title: string; before?: string; after?: string; quote?: string; tags: ('New scope' | 'Contradiction')[] }

/** The Decision Ledger is derived from the session, so it can never disagree with it. */
export function ledger(session: Session): LedgerEntry[] {
  const out: LedgerEntry[] = extract(session.request).items.sort((a, b) => a.evidence.start - b.evidence.start).map((i) => ({ id: `o:${i.id}`, type: 'Original', at: session.createdAt, title: i.label, after: i.status, quote: i.evidence.quote, tags: [] }));
  for (const r of session.replies) {
    out.push({ id: r.id, type: 'Client reply', at: r.at, title: r.text, tags: [] });
    for (const c of session.changes.filter((x) => x.replyId === r.id)) out.push({
      id: c.id, at: c.decidedAt ?? r.at, type: c.status === 'approved' ? 'Approved' : c.status === 'rejected' ? 'Rejected' : 'Proposed', title: c.title, before: c.before, after: c.after, quote: c.quote,
      tags: c.type === 'new-scope' ? ['New scope'] : c.type === 'contradiction' ? ['Contradiction'] : [],
    });
  }
  return out;
}
