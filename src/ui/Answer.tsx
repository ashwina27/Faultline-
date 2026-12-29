/** The page a client opens from an answer link. It reads the questions from the link and sends nothing. */
import { useEffect, useState } from 'react';
import { decodeSheet, replyText } from '../engine/link';
import type { Pick, Sheet } from '../engine/link';
import { setLang, t, useLang } from '../i18n';
import { CopyButton } from './kit';

export function Answer() {
  const lang = useLang();
  const [sheet, setSheet] = useState<Sheet | null | undefined>(undefined), [picks, setPicks] = useState<Record<number, Pick>>({});
  useEffect(() => { let live = true; const load = () => void decodeSheet(location.hash.slice(1)).then((s) => { if (!live) return; if (s) void setLang(s.lang); setPicks({}); setSheet(s); }); load(); addEventListener('hashchange', load); return () => { live = false; removeEventListener('hashchange', load); }; }, []);
  if (sheet === undefined) return <p className="loading" role="status">{t('Loading…')}</p>;
  if (!sheet) return <div className="answer"><h1>{t('This link is incomplete')}</h1><p>{t('Part of it may be missing. Please ask the sender to send it again.')}</p></div>;
  const reply = replyText(sheet, picks), done = reply ? reply.split('\n').length : 0;
  const set = (n: number, p: Pick) => setPicks({ ...picks, [n]: p });
  return (
    <div className="answer" lang={lang}>
      <h1>{sheet.title || t('Project questions')}</h1><p>{t('Pick an answer or write your own. Skip anything you are not sure about. Then copy your reply and send it back.')}</p>
      {sheet.questions.map((q) => { const p = picks[q.n]; return (
        <fieldset key={q.n}><legend><b>{q.n}</b><span>{t(q.q)}</span></legend>
          {q.o.map(([l, text]) => <label key={l} className="pick"><input type="radio" name={`q${q.n}`} checked={p?.letter === l} onChange={() => set(q.n, { letter: l })} /><b>{l}</b><span>{t(text)}</span></label>)}
          <label className="own"><span>{t('Or write your own answer in English')}</span><input value={p?.text ?? ''} maxLength={300} placeholder={q.date ? '15 January 2027' : ''} onChange={(e) => set(q.n, { text: e.target.value })} /></label>
        </fieldset>); })}
      <section className="yours"><h2>{t('Your reply')}</h2><p className="hint">{t('Answered: {n} of {m}', { n: done, m: sheet.questions.length })}</p>
        <pre>{reply || t('Your answers appear here.')}</pre>
        <div className="row"><CopyButton className="btn" text={() => reply}>{t('Copy my reply')}</CopyButton>{reply && <a className="btn ghost" href={`https://wa.me/?text=${encodeURIComponent(reply)}`} target="_blank" rel="noreferrer">{t('Open in WhatsApp')}</a>}</div>
        <p className="hint">{t('This page sends nothing by itself.')}</p></section>
    </div>
  );
}
