import { useMemo, useState } from 'react';
import type { PanelProps } from '../Workspace';
import type { Session } from '../../engine/types';
import type { Difference, Side } from '../../engine/compare';
import { analyse, newSession } from '../../engine/analyse';
import { compareVersions } from '../../engine/compare';
import { Section, StatusTag } from '../kit';
import { t } from '../../i18n';

const KIND: Record<Difference['kind'], string> = { added: 'Added', removed: 'Removed', status: 'Status changed', wording: 'Details changed' };
export function Compare({ session, a, list }: PanelProps & { list: Session[] }) {
  const others = list.filter((s) => s.id !== session.id);
  const [pick, setPick] = useState(session.previous ? 'previous' : 'first');
  const base = useMemo(() => {
    if (pick === 'previous' && session.previous) return analyse({ ...newSession(session.previous), gate: session.gate });
    const other = others.find((s) => s.id === pick);
    return analyse(other ?? { ...session, changes: [], replies: [] });
  }, [pick, session, list]);
  const c = useMemo(() => compareVersions(base, a), [base, a]);
  const rows: [string, number, number, boolean][] = [['Completeness', ...c.score, true], ['Open points', ...c.open, false], ['Vague words still open', ...c.vague, false]];
  return (
    <Section title={t('Version Compare')} note={t('What is different between an earlier version and this one.')} actions={<label className="pickver">{t('Compare with')} <select id="compare-with" value={pick} onChange={(e) => setPick(e.target.value)}>
      <option value="first">{t('The request before any reply')}</option>{session.previous && <option value="previous">{t('The request before my last edit')}</option>}{others.map((s) => <option key={s.id} value={s.id}>{s.title || s.request.replace(/\s+/g, ' ').slice(0, 50)}</option>)}</select></label>}>
      <div className="vs"><ul>{rows.map(([name, x, y, up]) => <li key={name}><span>{t(name)}</span><b>{x}</b><i aria-hidden="true">→</i><b className={x === y ? '' : (y > x) === up ? 'better' : 'worse'}>{y}</b></li>)}</ul>
        <p>{t('Start check')}: {t(c.ready[0] ? 'READY TO START' : 'NOT YET')} → <b>{t(c.ready[1] ? 'READY TO START' : 'NOT YET')}</b></p></div>
      {c.differences.length ? <ul className="diffs">{c.differences.map((d) => <li key={d.key} className={`d-${d.kind}`}><span className="kind">{t(KIND[d.kind])}<i>{t(d.category)}</i></span><Cell side={d.before} /><Cell side={d.after} /></li>)}</ul> : <p className="empty">{t('Nothing is different.')}</p>}
      <p className="hint">{t('Points that stayed the same: {n}.', { n: c.same })}</p>
    </Section>
  );
}
const Cell = ({ side }: { side: Side | null }) => <div>{side ? <><b>{t(side.label)}</b><StatusTag status={side.status} />{side.quote && <q>{side.quote}</q>}</> : <span className="none">{t('Not there')}</span>}</div>;
