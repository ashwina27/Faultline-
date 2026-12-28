import { useState } from 'react';
import type { PanelProps } from '../Workspace';
import type { Category, Requirement, Status } from '../../engine/types';
import { CATEGORIES } from '../../engine/types';
import { MODEL_THRESHOLD } from '../../engine/classify';
import { RiskTag, Section, StatusTag } from '../kit';

export function Review({ session, a, change, pick, picked, go }: PanelProps) {
  const [status, setStatus] = useState<Status | 'All'>('All'), [cat, setCat] = useState<Category | 'All'>('All');
  const rows = a.requirements.filter((r) => (status === 'All' || r.status === status) && (cat === 'All' || r.category === cat));
  const n = (s: Status) => a.requirements.filter((r) => r.status === s).length;
  const openVague = a.vague.filter((v) => !v.clarifiedBy);
  return (
    <>
      <Section title="Evidence File" note="Every point, its quote and the reason for its label. Select one to see its words in the request.">
        <div className="filters" role="group" aria-label="Filter by status">
          {(['All', 'Confirmed', 'Unclear', 'Missing'] as const).map((s) => <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}>{s} <b>{s === 'All' ? a.requirements.length : n(s)}</b></button>)}
          <label className="sr" htmlFor="cat">Category</label>
          <select id="cat" value={cat} onChange={(e) => setCat(e.target.value as Category | 'All')}><option value="All">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        <ul className="reqs">{rows.map((r) => <Row key={r.id} r={r} open={picked === r.id} toggle={() => pick(picked === r.id ? null : r.id)} setCategory={(c) => change({ ...session, categoryOverrides: { ...session.categoryOverrides, [r.id]: c } })} />)}</ul>
        {!rows.length && <p className="empty">Nothing matches these filters.</p>}
      </Section>

      <Section title="Vague words" note="Why is this unclear? Each word has at least two readings, and neither is preselected.">
        {openVague.length ? <ul className="vague">{openVague.map((v) => <li key={v.start}><h3>“{v.quote}”</h3><div><p><b>It could mean</b>{v.readings[0]}</p><p><b>Or it could mean</b>{v.readings[1]}</p></div></li>)}</ul> : <p className="empty">No open vague words.</p>}
        {a.vague.some((v) => v.clarifiedBy) && <p className="hint">Settled: {a.vague.filter((v) => v.clarifiedBy).map((v) => `“${v.quote}” by ${v.clarifiedBy}`).join('; ')}.</p>}
      </Section>

      <Section title="Collision Detector" note="Points that disagree, or that pull against each other.">
        {a.collisions.length ? <ul className="clashes">{a.collisions.map((c) => (
          <li key={c.id}><h3>{c.title}</h3><p>{c.explanation}</p><div className="versus"><blockquote>“{c.a.evidence.quote}”</blockquote><i aria-hidden="true" /><blockquote>“{c.b.evidence.quote}”</blockquote></div><p className="ask-line"><b>Neutral question</b>{c[session.tone]}</p></li>))}</ul> : <p className="empty">No conflicts found.</p>}
        {a.collisions.length > 0 && <button type="button" className="btn ghost small" onClick={() => go('ask')}>Go to the questions</button>}
      </Section>

      <Section title={`Completeness: ${a.completeness.total} of 100`} note="Confirmed earns full marks, Unclear earns half and Missing earns none.">
        <ul className="scores">{a.completeness.categories.map((c) => <li key={c.category} className={`s-${c.status.toLowerCase()}`}><div><b>{c.category}</b><StatusTag status={c.status} /><span className="num">{c.earned} / {c.weight}</span></div><span className="bar" style={{ width: `${c.weight * 5}%` }}><i style={{ width: `${(c.earned / c.weight) * 100}%` }} /></span><p>{c.why}</p></li>)}</ul>
      </Section>

      <Section title="Assumption Tree" note="What each open decision could affect. These are possible impacts, not predictions.">
        {a.tree.length ? <ul className="tree">{a.tree.map((t) => (
          <li key={t.key}><details open={t.risk.level === 'High'}><summary><b>{t.label}</b><StatusTag status={t.status} /><RiskTag level={t.risk.level} /></summary>
            <ul>{t.impacts.map((i) => <li key={i.effect}><span className="area">{i.area}</span><span>Possible impact: {i.effect.charAt(0).toLowerCase() + i.effect.slice(1)}.</span>{i.then && <ul><li><span>Which could mean: {i.then.charAt(0).toLowerCase() + i.then.slice(1)}.</span></li></ul>}</li>)}
              {t.touches.length > 0 && <li><span className="area">Touches</span><span>{t.touches.join(', ')}</span></li>}</ul></details></li>))}</ul> : <p className="empty">No open decisions.</p>}
      </Section>
    </>
  );
}

function Row({ r, open, toggle, setCategory }: { r: Requirement; open: boolean; toggle: () => void; setCategory: (c: Category) => void }) {
  const m = r.classification.model, differs = m && r.kind !== 'missing' && m.category !== r.category && m.confidence >= MODEL_THRESHOLD;
  return (
    <li id={`req-${r.id}`} className={open ? 'open' : ''}>
      <button type="button" className="req" aria-expanded={open} onClick={toggle}>
        <span className="ref">{r.ref}</span><span className="what"><b>{r.label}</b>{r.evidence ? <q>{r.evidence.quote}</q> : <em>No words in the request</em>}</span><span className="cat">{r.category}</span><StatusTag status={r.status} /><RiskTag level={r.risk.level} />
      </button>
      {open && <dl className="detail">
        <div className="wide"><dt>Original sentence</dt><dd>{r.sentence ? <>“{r.sentence}”{r.evidence?.source === 'reply' && ' (client reply)'}{r.also.length > 0 && <small>Also stated {r.also.length} more {r.also.length === 1 ? 'time' : 'times'}.</small>}</> : 'None. The request does not mention this.'}</dd></div>
        <div><dt>Why {r.status}</dt><dd>{r.reason}</dd></div>
        <div><dt>Evidence quality</dt><dd><b>{r.quality}.</b> {r.qualityWhy}</dd></div>
        <div><dt>Risk: {r.risk.level}, {r.risk.points} {r.risk.points === 1 ? 'point' : 'points'}</dt><dd><ul className="factors">{r.risk.factors.map((f) => <li key={f.label}><b>+{f.applies ? f.points : 0}</b> {f.label}. {f.why}</li>)}</ul></dd></div>
        <div><dt><label htmlFor={`c-${r.id}`}>Category</label></dt><dd>
          {r.kind === 'missing' ? r.category : <select id={`c-${r.id}`} value={r.category} onChange={(e) => setCategory(e.target.value as Category)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>}
          <small>{{ rule: 'Set by an extraction or keyword rule.', model: 'Suggested by the trained model.', user: 'Set by you.', default: 'No rule or model was sure. Please review.' }[r.classification.by]}{m && r.kind !== 'missing' && ` Model says ${m.category}, ${Math.round(m.confidence * 100)}% confidence.`} This never changes the status.</small>
          {differs && r.classification.by !== 'user' && <button type="button" className="plain" onClick={() => setCategory(m.category)}>Use {m.category}</button>}</dd></div>
        <div className="wide"><dt>Acceptance criteria</dt><dd>{r.acceptance.length ? <ul className="ticks">{r.acceptance.map((t) => <li key={t}>{t}</li>)}</ul> : r.excluded ? 'None. This is ruled out.' : 'None yet. Criteria are written for confirmed points only.'}</dd></div>
      </dl>}
    </li>
  );
}
