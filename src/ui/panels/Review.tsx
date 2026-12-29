import { useState } from 'react';
import type { PanelProps } from '../Workspace';
import type { Category, Requirement, Status } from '../../engine/types';
import { CATEGORIES } from '../../engine/types';
import { MODEL_THRESHOLD } from '../../engine/classify';
import { RiskTag, Section, StatusTag } from '../kit';
import { SecondLook } from './SecondLook';
import { stop, t } from '../../i18n';

const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export function Review({ session, a, change, pick, picked, go }: PanelProps) {
  const [status, setStatus] = useState<Status | 'All'>('All'), [cat, setCat] = useState<Category | 'All'>('All');
  const rows = a.requirements.filter((r) => (status === 'All' || r.status === status) && (cat === 'All' || r.category === cat));
  const n = (s: Status) => a.requirements.filter((r) => r.status === s).length;
  const openVague = a.vague.filter((v) => !v.clarifiedBy);
  return (
    <>
      <Section title={t('Evidence File')} note={t('Every point, its quote and the reason for its label. Select one to see its words in the request.')}>
        <div className="filters" role="group" aria-label={t('Filter by status')}>
          {(['All', 'Confirmed', 'Unclear', 'Missing'] as const).map((s) => <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}>{t(s)} <b>{s === 'All' ? a.requirements.length : n(s)}</b></button>)}
          <label className="sr" htmlFor="cat">{t('Category')}</label>
          <select id="cat" value={cat} onChange={(e) => setCat(e.target.value as Category | 'All')}><option value="All">{t('All categories')}</option>{CATEGORIES.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select>
        </div>
        <ul className="reqs">{rows.map((r) => <Row key={r.id} r={r} session={session} open={picked === r.id} toggle={() => pick(picked === r.id ? null : r.id)} setCategory={(c) => change({ ...session, categoryOverrides: { ...session.categoryOverrides, [r.id]: c } })} />)}</ul>
        {!rows.length && <p className="empty">{t('Nothing matches these filters.')}</p>}
      </Section>

      <SecondLook a={a} />

      <Section title={t('Vague words')} note={t('Why is this unclear? Each word has at least two readings, and neither is preselected.')}>
        {openVague.length ? <ul className="vague">{openVague.map((v) => <li key={v.start}><h3>“{v.quote}”</h3><div><p><b>{t('It could mean')}</b>{t(v.readings[0])}</p><p><b>{t('Or it could mean')}</b>{t(v.readings[1])}</p></div></li>)}</ul> : <p className="empty">{t('No open vague words.')}</p>}
        {a.vague.some((v) => v.clarifiedBy) && <p className="hint">{t('Settled')}: {a.vague.filter((v) => v.clarifiedBy).map((v) => t('“{q}” by {who}', { q: v.quote, who: t(v.clarifiedBy!) })).join('; ')}.</p>}
      </Section>

      <Section title={t('Collision Detector')} note={t('Points that disagree, or that pull against each other.')}>
        {a.collisions.length ? <ul className="clashes">{a.collisions.map((c) => (
          <li key={c.id}><h3>{t(c.title)}</h3><p>{t(c.explanation)}</p><div className="versus"><blockquote>“{c.a.evidence.quote}”</blockquote><i aria-hidden="true" /><blockquote>“{c.b.evidence.quote}”</blockquote></div><p className="ask-line"><b>{t('Neutral question')}</b>{t(c[session.tone])}</p></li>))}</ul> : <p className="empty">{t('No conflicts found.')}</p>}
        {a.collisions.length > 0 && <button type="button" className="btn ghost small" onClick={() => go('ask')}>{t('Go to the questions')}</button>}
      </Section>

      <Section title={t('Completeness: {n} of 100', { n: a.completeness.total })} note={t('Confirmed earns full marks, Unclear earns half and Missing earns none.')}>
        <ul className="scores">{a.completeness.categories.map((c) => <li key={c.category} className={`s-${c.status.toLowerCase()}`}><div><b>{t(c.category)}</b><StatusTag status={c.status} /><span className="num">{c.earned} / {c.weight}</span></div><span className="bar" style={{ width: `${c.weight * 5}%` }}><i style={{ width: `${(c.earned / c.weight) * 100}%` }} /></span><p>{t(c.why)}</p></li>)}</ul>
      </Section>

      <Section title={t('Assumption Tree')} note={t('What each open decision could affect. These are possible impacts, not predictions.')}>
        {a.tree.length ? <ul className="tree">{a.tree.map((n) => (
          <li key={n.key}><details open={n.risk.level === 'High'}><summary><b>{t(n.label)}</b><StatusTag status={n.status} /><RiskTag level={n.risk.level} /></summary>
            <ul>{n.impacts.map((i) => <li key={i.effect}><span className="area">{t(i.area)}</span><span>{t('Possible impact')}: {low(t(i.effect))}{stop()}</span>{i.then && <ul><li><span>{t('Which could mean')}: {low(t(i.then))}{stop()}</span></li></ul>}</li>)}
              {n.touches.length > 0 && <li><span className="area">{t('Touches')}</span><span>{n.touches.map((x) => t(x)).join(', ')}</span></li>}</ul></details></li>))}</ul> : <p className="empty">{t('No open decisions.')}</p>}
      </Section>
    </>
  );
}

function Row({ r, session, open, toggle, setCategory }: { r: Requirement; session: PanelProps['session']; open: boolean; toggle: () => void; setCategory: (c: Category) => void }) {
  const m = r.classification.model, differs = m && r.kind !== 'missing' && m.category !== r.category && m.confidence >= MODEL_THRESHOLD;
  return (
    <li id={`req-${r.id}`} className={open ? 'open' : ''}>
      <button type="button" className="req" aria-expanded={open} onClick={toggle}>
        <span className="ref">{r.ref}</span><span className="what"><b>{t(r.label)}</b>{r.evidence ? <q>{r.evidence.quote}</q> : <em>{t('No words in the request')}</em>}</span><span className="cat">{t(r.category)}</span><StatusTag status={r.status} /><RiskTag level={r.risk.level} />
      </button>
      {open && <dl className="detail">
        <div className="wide"><dt>{t('Original sentence')}</dt><dd>{r.sentence ? <>“{r.sentence}”{r.evidence?.source === 'reply' && ` (${t('Client reply').toLowerCase()})`}{r.also.length > 0 && <small>{t('Also stated {n} more times.', { n: r.also.length })}</small>}</> : t('None. The request does not mention this.')}</dd></div>
        {r.evidence?.source === 'request' && <div className="wide"><dt>{t('Position in the request')}</dt><dd>{t('Line')} {session.request.slice(0, r.evidence.start).split('\n').length}, {t('characters {a} to {b}', { a: r.evidence.start, b: r.evidence.end })}</dd></div>}
        <div><dt>{t('Why {x}', { x: t(r.status) })}</dt><dd>{t(r.reason)}{r.status === 'Unclear' && !/please review/i.test(r.reason) && <> <b>{t('Please review.')}</b></>}</dd></div>
        <div><dt>{t('Evidence quality')}</dt><dd><b>{t(r.quality)}{stop()}</b> {t(r.qualityWhy)}</dd></div>
        <div><dt>{t('Risk: {x}, points: {n}', { x: t(r.risk.level), n: r.risk.points })}</dt><dd><ul className="factors">{r.risk.factors.map((f) => <li key={f.label}><b>+{f.applies ? f.points : 0}</b> {t(f.label)}{stop()} {t(f.why)}</li>)}</ul></dd></div>
        <div><dt><label htmlFor={`c-${r.id}`}>{t('Category')}</label></dt><dd>
          {r.kind === 'missing' ? t(r.category) : <select id={`c-${r.id}`} value={r.category} onChange={(e) => setCategory(e.target.value as Category)}>{CATEGORIES.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select>}
          <small>{t({ rule: 'Set by an extraction or keyword rule.', model: 'Suggested by the trained model.', user: 'Set by you.', default: 'No rule or model was sure. Please review.' }[r.classification.by])}{m && r.kind !== 'missing' && ` ${t('Model says {x}, {n}% confidence.', { x: t(m.category), n: Math.round(m.confidence * 100) })}`} {t('This never changes the status.')}</small>
          {differs && r.classification.by !== 'user' && <button type="button" className="plain" onClick={() => setCategory(m.category)}>{t('Use {x}', { x: t(m.category) })}</button>}</dd></div>
        <div className="wide"><dt>{t('Acceptance criteria')}</dt><dd>{r.acceptance.length ? <ul className="ticks">{r.acceptance.map((x) => <li key={x}>{t(x)}</li>)}</ul> : t(r.excluded ? 'None. This is ruled out.' : 'None yet. Criteria are written for confirmed points only.')}</dd></div>
      </dl>}
    </li>
  );
}
