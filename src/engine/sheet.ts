/** Client Review Sheet: one HTML file that works offline. The client picks answers and copies one reply that Answer-by-Number reads. */
import type { Analysis } from './types';
import type { Translate } from '../i18n';
import type { Sheet } from './link';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function reviewSheet(sheet: Sheet, a: Analysis, tr: Translate): string {
  const T = (s: string) => esc(tr(s));
  const firm = a.requirements.filter((r) => r.status === 'Confirmed');
  const question = (q: Sheet['questions'][number]) => `<fieldset data-n="${q.n}"><legend><b>${q.n}</b> ${T(q.q)}</legend>
${q.o.map(([l, text]) => `<label><input type="radio" name="q${q.n}" value="${l}"> <span><b>${l}</b> ${T(text)}</span></label>`).join('\n')}
<label class="own"><span>${T('Or write your own answer in English')}</span><input type="text" maxlength="300" placeholder="${q.date ? '15 January 2027' : ''}"></label></fieldset>`;
  /* The script only reads the form. No client text is placed inside it. */
  const script = `const out=document.getElementById('out'),say=document.getElementById('say'),sets=[...document.querySelectorAll('fieldset')];
function make(){out.value=sets.map(f=>{const r=f.querySelector('input[type=radio]:checked'),t=f.querySelector('input[type=text]').value.replace(/\\s+/g,' ').trim();return t?f.dataset.n+': '+t:r?f.dataset.n+r.value:''}).filter(Boolean).join('\\n')}
sets.forEach(f=>{f.addEventListener('change',e=>{if(e.target.type==='radio'){f.querySelector('input[type=text]').value=''}make()});f.querySelector('input[type=text]').addEventListener('input',e=>{if(e.target.value.trim())f.querySelectorAll('input[type=radio]').forEach(r=>r.checked=false);make()})});
document.getElementById('copy').addEventListener('click',async()=>{make();let ok=false;try{await navigator.clipboard.writeText(out.value);ok=true}catch(e){out.focus();out.select();try{ok=document.execCommand('copy')}catch(x){}}say.textContent=ok?say.dataset.ok:say.dataset.no});make();`;
  return `<!DOCTYPE html>
<html lang="${sheet.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<title>${esc(sheet.title || tr('Project questions'))}</title>
<style>*{box-sizing:border-box}body{margin:0;background:#fff;color:#0b1a13;font:17px/1.55 system-ui,"Noto Sans Devanagari","Nirmala UI",sans-serif}main{max-width:720px;margin:auto;padding:28px 18px 60px}h1{font-size:30px;line-height:1.15;margin:0 0 10px}h2{font-size:21px;margin:34px 0 10px}fieldset{border:0;border-top:2px solid #0b7a4b;margin:26px 0 0;padding:12px 0 0;min-width:0}legend{font-weight:600;padding:0 10px 0 0;font-size:19px}legend b{color:#0b7a4b}label{display:flex;gap:12px;align-items:flex-start;padding:10px 6px;border-bottom:1px solid #dbe7e0;cursor:pointer}label.own{display:block;border:0}input[type=radio]{width:22px;height:22px;flex:none;accent-color:#0b7a4b}input[type=text],textarea{width:100%;font:inherit;padding:11px;border:1px solid #7a9688;border-radius:6px;margin-top:4px;background:#fff;color:inherit}button{font:inherit;font-weight:600;min-height:48px;padding:0 24px;border:0;border-radius:6px;background:#0b7a4b;color:#fff;margin-top:12px}li{margin:6px 0;overflow-wrap:anywhere}q{color:#476055}:focus-visible{outline:3px solid #0b7a4b;outline-offset:2px}</style></head>
<body><main><h1>${esc(sheet.title || tr('Project questions'))}</h1><p>${T('Pick an answer or write your own. Skip anything you are not sure about. Then copy your reply and send it back.')}</p>
${firm.length ? `<details><summary>${T('What we have understood so far')}</summary><ul>${firm.map((r) => `<li>${T(r.label)} <q>${esc(r.evidence!.quote)}</q></li>`).join('')}</ul></details>` : ''}
${sheet.questions.map(question).join('\n')}
<h2>${T('Your reply')}</h2><textarea id="out" rows="6" readonly aria-label="${T('Your reply')}"></textarea><button type="button" id="copy">${T('Copy my reply')}</button> <span id="say" role="status" data-ok="${T('Copied. Now paste it in a message and send it.')}" data-no="${T('Select the text above and copy it.')}"></span>
<p>${T('This page sends nothing by itself.')}</p></main><script>${script}</script></body></html>
`;
}
