import { useEffect, useMemo, useState } from 'react';
import { shortestPath } from '../../engine/path';
import { encodeSheet, toSheet } from '../../engine/link';
import { reviewSheet } from '../../engine/sheet';
import { findDecision } from '../../engine/catalog';
import type { PanelProps } from '../Workspace';
import { messageText } from '../../engine/questions';
import { CopyButton, RiskTag, Section, download } from '../kit';
import { need, t, translator, useLang } from '../../i18n';
import type { Lang } from '../../i18n';

const FIRST = 6;
const LOCAL = /^(localhost|127\.|\[::1\])/;

export function Ask({ session, a, change, go }: PanelProps) {
  const lang = useLang();
  const [all, setAll] = useState(false), [to, setTo] = useState<Lang>(lang), [link, setLink] = useState('');
  const path = useMemo(() => shortestPath(session), [session.request, session.changes, session.gate, session.numbering]);
  /* A link made earlier must not outlive a change to the questions, the tone or the title. */
  useEffect(() => setLink(''), [all, session.tone, session.title, session.changes]);
  const shown = all ? a.questions : a.questions.slice(0, FIRST);
  if (!a.questions.length) return <Section title={t('Client questions')}><p className="empty">{t('Nothing left to ask. Every decision is settled.')}</p></Section>;
  const tr = translator(to), message = () => messageText(shown, session.tone, tr) + (link ? `\n\n${tr('Or answer here:')} ${link}` : '');
  const speak = (l: Lang) => { setLink(''); void need(l).then(() => setTo(l)); };
  const sheet = () => toSheet(shown, session.tone, session.title, to);
  return (<>
    {!a.gate.ready && path.steps.length > 0 && <Section title={t('Shortest Path to Start')} note={t(path.ready ? 'The fewest clear answers that open the Start Gate. The score is what the engine gives after each one.' : 'These answers get you closest. Something else still blocks the start.')}>
      <ol className="path"><li className="from"><b>{path.start}</b><span>{t('Now')}</span></li>{path.steps.map((s) => <li key={s.key}><b>{s.total}</b><span>{t('Question {n}', { n: s.number })}</span><small>{t(s.question.collisionId ? a.collisions.find((c) => c.id === s.question.collisionId)?.title ?? 'Open point' : findDecision(s.key)?.label ?? 'Open point')}</small></li>)}{path.ready && <li className="end"><b>{t('READY TO START')}</b></li>}</ol>
    </Section>}
    <Section title={t('Client questions')} note={t('Most important first. Numbers never change, so the client can answer “1B, 2: 15 January”.')} actions={<CopyButton className="btn small" text={message}>{t('Copy message with {n}', { n: shown.length })}</CopyButton>}>
      <div className="filters"><div role="radiogroup" aria-label={t('Message tone')} className="seg">{(['friendly', 'formal'] as const).map((x) => <label key={x}><input type="radio" name="tone" checked={session.tone === x} onChange={() => change({ ...session, tone: x })} /><span>{t(x === 'friendly' ? 'Friendly' : 'Formal')}</span></label>)}</div>
        <label className="msglang">{t('Message language')} <select id="msg-lang" value={to} onChange={(e) => speak(e.target.value as Lang)}><option value="en">English</option><option value="hi" lang="hi">हिन्दी</option></select></label>
        {a.questions.length > FIRST && <button type="button" aria-pressed={all} onClick={() => setAll(!all)}>{all ? t('Show the first {n}', { n: FIRST }) : t('Show all {n}', { n: a.questions.length })}</button>}</div>
      <ol className="questions">{shown.map((q) => (
        <li key={q.key}><span className="qn">{q.number}</span><div><h3>{t(q[session.tone])}</h3>
          <ul className="options">{q.options.map((o) => <li key={o.letter}><b>{o.letter}</b>{t(o.text)}</li>)}<li><b>{t('Other')}</b>{t('The client writes their own answer')}</li></ul>
          <p className="why"><b>{t('Why ask this first?')}</b> {t(q.why)} <RiskTag level={q.risk.level} points={q.risk.points} /></p></div>
          <CopyButton label={t('Copy question {n}', { n: q.number })} text={() => `${q.number}. ${tr(q[session.tone])}\n${q.options.map((o) => `   ${o.letter}) ${tr(o.text)}`).join('\n')}\n   ${tr('Other: write your own answer')}`}>{t('Copy')}</CopyButton></li>))}</ol>
      <div className="send"><h3>{t('Send them your way')}</h3><p>{t('These buttons open your own app or make a file or link. Faultline sends nothing itself.')}</p>
        <div className="row"><a className="btn ghost small" href={`https://wa.me/?text=${encodeURIComponent(message())}`} target="_blank" rel="noreferrer">{t('Open in WhatsApp')}</a><a className="btn ghost small" href={`mailto:?subject=${encodeURIComponent(session.title || tr('Project questions'))}&body=${encodeURIComponent(message())}`}>{t('Open in email')}</a>
          <button type="button" className="btn ghost small" onClick={() => download('client-review-sheet.html', reviewSheet(sheet(), a, tr), 'text/html')}>{t('Download Client Review Sheet')}</button>
          <button type="button" className="btn ghost small" onClick={() => void encodeSheet(sheet()).then((h) => setLink(`${location.href.split('#')[0]}#${h}`)).catch(() => setLink(''))}>{t('Make a client answer link')}</button></div>
        {link && <div className="link"><label htmlFor="answer-link">{t('Client answer link')}</label><input id="answer-link" readOnly value={link} onFocus={(e) => e.currentTarget.select()} /><div className="row"><CopyButton text={() => link}>{t('Copy link')}</CopyButton><a className="plain" href={link} target="_blank" rel="noreferrer">{t('See what the client sees')}</a></div>
          <p className="hint">{t('The link holds the project name and these questions, with the client’s words quoted in them. It holds nothing else from the request. Anyone who has it can read them.')} {LOCAL.test(location.hostname) && <b>{t('It opens on this computer only until the site is online.')}</b>}</p></div>}
      </div>
      <p className="hint">{t('Nothing is sent from here. Copy the message, send it yourself, then paste the answer under Update.')}</p>
      <button type="button" className="btn ghost small" onClick={() => go('update')}>{t('I have a reply')}</button>
    </Section></>
  );
}
