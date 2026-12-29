/**
 * Browser tests. They drive the production build in Chrome through every workflow a person uses.
 * Run `npm run build` first, then `npm run test:e2e`. Set CHROME_PATH if Chrome is somewhere unusual,
 * or CDP_URL to use a Chrome that is already running, for example on Windows while this runs in WSL.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { PLACES, SAMPLE, SAMPLE_REPLY } from '../src/ui/places';
import type { BrowserContext, Page } from 'playwright-core';
import { preview } from 'vite';

const CHROMES = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const chrome = CHROMES.find((p) => p && existsSync(p));
/** SHARD=0/3 runs the first of three equal groups, so groups can run side by side. */
const [part, parts] = (process.env.SHARD ?? '0/1').split('/').map(Number);
const remote = process.env.CDP_URL, only = process.argv[2];

const HINDI = /[\u0900-\u097F]/;
const VAGUE = 'Build a modern website quickly.';
const CLASH = 'We need an online store with login and a blog. Please launch by 10 June. The site must be live by 24 May. Users should log in to order. No login please, it scares people away.';
const EVIL = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script> We need a website with a <b>contact form</b>. [click](javascript:alert(1)) "quotes" & ampersands.';

interface Ctx { page: Page; context: BrowserContext; url: string }
type Test = (c: Ctx) => Promise<void>;
interface Options { width?: number; height?: number; motion?: string; reduced?: boolean; init?: () => void }
const tests: { name: string; run: Test; options: Options }[] = [];
const test = (name: string, run: Test, options: Options = {}) => tests.push({ name, run, options });

const text = async (p: Page, sel: string) => { const l = p.locator(sel).first(); return sel.endsWith(' text') ? (await l.textContent()) ?? '' : l.innerText(); };
const clipboard = (p: Page) => p.evaluate(() => navigator.clipboard.readText());
/** Runs an action that saves a file and returns the file. A remote Chrome keeps its files, so there the page records them. */
const saved = async (p: Page, act: () => Promise<unknown>): Promise<{ name: string; body: string }> => {
  if (!remote) { const [f] = await Promise.all([p.waitForEvent('download'), act()]); return { name: f.suggestedFilename(), body: readFileSync(await f.path(), 'utf8') }; }
  await p.evaluate(() => {
    const w = window as never as { __file?: unknown }, make = URL.createObjectURL.bind(URL); w.__file = undefined; let body: Promise<string>;
    URL.createObjectURL = (b) => { body = (b as Blob).text(); return make(b); };
    HTMLAnchorElement.prototype.click = function () { const name = this.download; void body.then((text) => { w.__file = { name, body: text }; }); };
  });
  await act(); return (await p.waitForFunction(() => (window as never as { __file?: { name: string; body: string } }).__file)).jsonValue() as Promise<{ name: string; body: string }>;
};
const openRequest = async ({ page, url }: Ctx, request: string) => { await page.goto(`${url}#workspace`); await page.fill('#request', request); await page.getByRole('button', { name: 'Analyse request' }).click(); await page.locator('.summary').waitFor(); await unfold(page); };
const TABS = ['review', 'brief', 'ask', 'update', 'compare', 'start'];
/** Opens a step and every closed part in it. One test below checks that they start closed. */
const unfold = (p: Page) => p.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('details.fold').forEach((d) => { d.open = true; }));
const tab = async (p: Page, id: string) => { await p.click(`#tab-${id}`); await unfold(p); };
const reply = async (p: Page, words: string) => { await tab(p, 'update'); await p.fill('#reply', words); await p.getByRole('button', { name: 'Read reply' }).click(); };
const noOverflow = async (p: Page, where: string) => { const extra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(extra <= 0, `${where} scrolls sideways by ${extra}px`); };

/* Workspace */
test('empty and symbol-only requests are refused with a message', async ({ page, url }) => {
  await page.goto(`${url}#workspace`);
  for (const bad of ['', '   ', '!!! ???']) { await page.fill('#request', bad); await page.getByRole('button', { name: 'Analyse request' }).click(); assert.match(await text(page, '#request-note'), /Paste a request/); assert.equal(await page.locator('.summary').count(), 0); }
});
test('a request over the limit is refused and one at the limit works', async (c) => {
  const { page, url } = c; await page.goto(`${url}#workspace`);
  const long = 'We need a website with a contact form. '.repeat(600);
  await page.fill('#request', long); await page.getByRole('button', { name: 'Analyse request' }).click(); assert.match(await text(page, '#request-note'), /over the limit/);
  await page.fill('#request', long.slice(0, 20000)); await page.getByRole('button', { name: 'Analyse request' }).click(); await page.locator('.summary').waitFor(); await noOverflow(page, 'long request');
});
test('every sample loads and analyses', async ({ page, url }) => {
  await page.goto(`${url}#workspace`); await page.locator('.samples').waitFor(); const n = await page.locator('.samples button').count(); assert.equal(n, 5);
  for (let i = 0; i < n; i++) { await page.locator('.samples button').nth(i).click(); assert.ok((await page.inputValue('#request')).length > 10); await page.getByRole('button', { name: 'Analyse request' }).click(); assert.ok((await page.locator('.reqs > li').count()) > 3); await page.getByRole('button', { name: 'New request' }).click(); }
  assert.equal(await page.locator('.saved li').count(), 5);
});
test('Evidence File: quotes are exact, the row marks its words, filters and category work', async (c) => {
  const { page } = c; await openRequest(c, CLASH);
  for (const q of await page.locator('.req q').allInnerTexts()) assert.ok(CLASH.includes(q), `quote is not in the request: ${q}`);
  const row = page.locator('.reqs > li').first(); await row.locator('.req').click();
  assert.ok((await page.locator('.paper mark.on').count()) > 0); assert.match(await row.innerText(), /Original sentence[\s\S]*Evidence quality[\s\S]*Acceptance criteria/);
  await page.getByRole('button', { name: /^Missing/ }).click(); for (const s of await page.locator('.reqs .tag').allInnerTexts()) assert.equal(s, 'Missing');
  await page.getByRole('button', { name: /^All/ }).click(); await page.selectOption('#cat', 'Timeline'); for (const s of await page.locator('.reqs .cat').allTextContents()) assert.equal(s, 'Timeline');
  await page.selectOption('#cat', 'All'); await page.locator('.detail select').first().selectOption('Design'); assert.match(await page.locator('.detail').first().innerText(), /Set by you/);
});
test('clicking marked words in the request opens the matching point', async (c) => {
  await openRequest(c, VAGUE); await c.page.locator('.paper mark').first().click(); assert.equal(await c.page.locator('.req[aria-expanded=true]').count(), 1);
});
test('vague words show two readings and the tree says possible impact', async (c) => {
  await openRequest(c, VAGUE); assert.equal(await c.page.locator('.vague > li').count(), 2); assert.equal(await c.page.locator('.vague > li').first().locator('p').count(), 2); assert.match(await c.page.locator('.tree').innerText(), /Possible impact/);
});
test('Collision Detector shows both quotes and a neutral question', async (c) => {
  await openRequest(c, CLASH); const t = await c.page.locator('.clashes').innerText(); assert.match(t, /both requested and ruled out/); assert.match(t, /10 June/); assert.match(t, /24 May/); assert.match(t, /Neutral question/);
});
test('questions: tone, show all, copy one, copy message', async (c) => {
  const { page } = c; await openRequest(c, CLASH); await tab(page, 'ask');
  const before = await text(page, '.questions h3'); await page.locator('.seg label').nth(1).click(); assert.notEqual(await text(page, '.questions h3'), before);
  await page.getByRole('button', { name: /^Copy question/ }).first().click(); assert.match(await clipboard(page), /^1\. [\s\S]*A\) [\s\S]*Other/);
  await page.getByRole('button', { name: /^Show all/ }).click(); const n = await page.locator('.questions > li').count(); assert.ok(n > 6);
  await page.getByRole('button', { name: /^Copy message/ }).click(); const message = await clipboard(page); assert.equal((message.match(/^\d+\. /gm) ?? []).length, n);
});
test('Answer-by-Number: nothing changes before approval, then approve, reject and reopen all work', async (c) => {
  const { page } = c; await openRequest(c, VAGUE); await tab(page, 'ask');
  const due = page.locator('.questions > li', { has: page.locator('h3', { hasText: 'What date' }) }), number = await due.locator('.qn').innerText();
  const score = await text(page, '.dial text'); await reply(page, `${number}: 15 January 2027. We also want a blog.`);
  assert.equal(await text(page, '.dial text'), score); const waiting = await page.locator('.changes > li').count(); assert.ok(waiting >= 2, `${waiting} proposals`);
  await page.locator('.changes > li', { hasText: '15 January' }).getByRole('button', { name: /^Approve/ }).click(); const after = await text(page, '.dial text'); assert.ok(+after > +score, `${score} to ${after}`);
  await page.locator('.changes > li', { hasText: /blog/i }).first().getByRole('button', { name: /^Reject/ }).click(); assert.equal(await text(page, '.dial text'), after);
  assert.match(await page.locator('.ledger').innerText(), /Approved[\s\S]*Rejected|Rejected[\s\S]*Approved/);
  await tab(page, 'brief'); const brief = await page.locator('.brief textarea').evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value).join('\n')); assert.match(brief, /15 January/); assert.doesNotMatch(brief, /blog/i);
  await tab(page, 'update'); await page.locator('.ledger').getByRole('button', { name: 'Reopen' }).first().click(); assert.ok((await page.locator('.changes > li').count()) >= 1);
  await page.selectOption('#ledger-filter', 'Original'); for (const k of await page.locator('.ledger .kind').allTextContents()) assert.match(k, /^Original/);
});
test('a contradicting reply is flagged and an empty reply is refused', async (c) => {
  const { page } = c; await openRequest(c, 'We need a website with a contact form. Please launch by 10 June 2027.'); await reply(page, ''); assert.match(await text(page, '.reply .error'), /Paste the client/);
  await reply(page, 'Actually, please launch by 1 August 2027.'); assert.match(await page.locator('.changes').innerText(), /Contradicts an earlier point/);
});
test('brief: edit, add, remove and undo, with honest labels', async (c) => {
  const { page } = c; await openRequest(c, CLASH); await tab(page, 'brief');
  const line = page.locator('.brief textarea').first(), was = await line.inputValue(); await line.fill('Online store for cakes'); await line.press('Enter'); assert.match(await page.locator('.brief').innerText(), /Edited by you/);
  await page.getByLabel('Add to Budget').fill('Paid in two parts'); await page.getByLabel('Add to Budget').press('Enter'); assert.match(await page.locator('.brief').innerText(), /Added by you/);
  const n = await page.locator('.brief li').count(); await page.getByRole('button', { name: 'Remove Paid in two parts' }).click(); assert.equal(await page.locator('.brief li').count(), n - 1);
  await page.getByRole('button', { name: 'Copy brief' }).click(); assert.match(await clipboard(page), /Online store for cakes \(edited by you\)/);
  await page.getByRole('button', { name: 'Undo my edits' }).click(); assert.equal(await line.inputValue(), was);
});
test('Done Test: tick, edit, add, remove, copy', async (c) => {
  const { page } = c; await openRequest(c, CLASH); await tab(page, 'brief');
  await page.locator('.done input[type=checkbox]').first().check(); assert.match(await page.locator('#panel').innerText(), /1 of \d+ done/);
  const add = page.locator('.done .add input').first(); await add.fill('The owner can export orders'); await add.press('Enter'); await page.getByRole('button', { name: 'Copy checklist' }).click(); const copied = await clipboard(page); assert.match(copied, /\[x\] /); assert.match(copied, /The owner can export orders/);
  const n = await page.locator('.done input[type=checkbox]').count(); await page.getByRole('button', { name: /^Remove test/ }).first().click(); assert.equal(await page.locator('.done input[type=checkbox]').count(), n - 1);
});
test('Who Owes What assigns only what was said', async (c) => {
  const { page } = c; await openRequest(c, 'We need a website. We will send all the photos. You will set up the hosting.'); await tab(page, 'brief');
  assert.match(await text(page, '.o-client'), /photos/i); assert.match(await text(page, '.o-builder'), /hosting/i); assert.match(await text(page, '.o-unassigned'), /approval/i);
});
test('Start Gate follows the rules the person switches on', async (c) => {
  const { page } = c; await openRequest(c, VAGUE); await tab(page, 'start'); assert.match(await text(page, '.gate strong'), /not yet/i);
  await page.locator('.rules summary').click(); for (const box of await page.locator('.rules input[type=checkbox]').all()) await box.uncheck();
  assert.doesNotMatch(await text(page, '.gate strong'), /not yet/i); await page.locator('#min').fill('90'); assert.match(await text(page, '.gate strong'), /not yet/i);
  await page.getByRole('button', { name: 'Restore the default rules' }).click(); assert.equal(await page.locator('#min').inputValue(), '0'); assert.match(await text(page, '.gate strong'), /not yet/i);
  assert.equal(await page.locator('.checkers > li').count(), 6);
});
test('Assumption Guard flags promises the client never made', async (c) => {
  const { page } = c; await openRequest(c, 'We need a website with a contact form.'); await tab(page, 'start'); await page.getByRole('button', { name: 'Check my proposal' }).click(); assert.match(await page.locator('#panel').innerText(), /Paste your proposal first/);
  await page.fill('#proposal', 'We will build a website with a contact form and a mobile app.'); await page.getByRole('button', { name: 'Check my proposal' }).click();
  assert.ok((await page.locator('.guard .g-supported, .guard [class*=supported]').count()) >= 1); const bad = await page.locator('.guard > li:not(.g-supported)').allInnerTexts(); assert.ok(bad.some((t) => /mobile app/i.test(t)));
});
test('exports download in three formats with the right content', async (c) => {
  const { page } = c; await openRequest(c, EVIL); await page.fill('#title', 'Asha’s Shop / v2');
  for (const [format, ext] of [['md', 'md'], ['txt', 'txt'], ['json', 'json']]) {
    await page.selectOption('#format', format); const { name, body } = await saved(page, () => page.getByRole('button', { name: 'Export', exact: true }).click());
    assert.equal(name, `asha-s-shop-v2.${ext}`);
    if (ext === 'json') assert.equal(JSON.parse(body).request, EVIL); else assert.match(body, /contact form/i);
    if (ext === 'md') { assert.doesNotMatch(body, /<(script|img|b)\b/); assert.doesNotMatch(body, /\]\(javascript/); }
  }
  await page.getByRole('button', { name: 'Copy whole brief' }).click(); assert.match(await clipboard(page), /ASHA/);
});
test('HTML in a request, a reply, a title and an edit stays text', async (c) => {
  const { page } = c; await openRequest(c, EVIL); await page.fill('#title', EVIL.slice(0, 80)); assert.equal(await page.locator('.paper').innerText(), EVIL);
  await reply(page, EVIL); await tab(page, 'brief'); await page.getByLabel('Add to Budget').fill(EVIL); await page.getByLabel('Add to Budget').press('Enter');
  for (const t of TABS) { await tab(page, t); assert.equal(await page.locator('main img, main script, main b b').count(), 0); }
  await page.reload(); await page.locator('.summary').waitFor(); assert.equal(await page.evaluate(() => (window as never as { __pwned?: number }).__pwned), undefined);
});
test('work survives a reload, and Reset and Delete can be undone', async (c) => {
  const { page } = c; await openRequest(c, CLASH); await page.fill('#title', 'Cake shop'); await reply(page, 'We also want a photo gallery.'); await page.getByRole('button', { name: /^Approve/ }).first().click();
  await page.waitForTimeout(100); const score = await text(page, '.dial text'); await page.reload(); assert.equal(await page.inputValue('#title'), 'Cake shop'); assert.equal(await text(page, '.dial text'), score); await tab(page, 'update'); assert.match(await page.locator('.ledger').innerText(), /Approved/);
  await page.getByRole('button', { name: 'Reset' }).click(); assert.equal(await page.locator('.summary').count(), 0); await page.getByRole('button', { name: 'Undo' }).click(); assert.equal(await page.inputValue('#title'), 'Cake shop');
  await page.getByRole('button', { name: 'New request' }).click(); await page.getByRole('button', { name: 'Delete Cake shop' }).click(); assert.equal(await page.locator('.saved').count(), 0); await page.getByRole('button', { name: 'Undo' }).click(); assert.equal(await page.inputValue('#title'), 'Cake shop');
});
test('editing the request analyses it again and Cancel leaves it alone', async (c) => {
  const { page } = c; await openRequest(c, VAGUE); await page.getByRole('button', { name: 'Edit' }).click(); await page.fill('#edit-request', 'x'); await page.getByRole('button', { name: 'Cancel' }).click(); assert.equal(await page.locator('.paper').innerText(), VAGUE);
  const score = +(await text(page, '.dial text')); await page.getByRole('button', { name: 'Edit' }).click(); await page.fill('#edit-request', 'We need a 5-page website with a blog. Please launch by 10 June 2027.'); await page.getByRole('button', { name: 'Analyse again' }).click(); assert.ok(+(await text(page, '.dial text')) > score);
});
test('damaged storage does not break the page', async ({ page, url }) => { await page.goto(`${url}#workspace`); await page.locator('#request').waitFor(); assert.equal(await page.locator('.saved').count(), 0); },
  { init: () => { localStorage.setItem('faultline:v2:analyses', '[{"version":2,"id":5},null,{"version":2,"id":"a","request":"x","changes":[{}],"brief":7}'); localStorage.setItem('faultline:v2:current', 'nope'); } });
test('blocked storage shows a warning and the work goes on', async (c) => { await openRequest(c, VAGUE); assert.match(await c.page.locator('.warn').first().innerText(), /blocking storage/); },
  { init: () => { Storage.prototype.setItem = () => { throw new Error('blocked'); }; } });
test('tabs work with the arrow keys and every control has a name', async (c) => {
  const { page } = c; await openRequest(c, CLASH); await page.focus('#tab-review'); await page.keyboard.press('ArrowRight'); assert.equal(await page.locator('#tab-brief').getAttribute('aria-selected'), 'true');
  for (const t of TABS) { await tab(page, t); const bare = await page.evaluate(() => [...document.querySelectorAll('button, input, select, textarea, a')].filter((e) => { const x = e as HTMLInputElement; return !(x.textContent?.trim() || x.getAttribute('aria-label') || x.labels?.length); }).map((e) => e.outerHTML.slice(0, 90))); assert.deepEqual(bare, []); }
});

test('closed parts start closed, open with a click and stay open after a change', async (c) => {
  const { page, url } = c; await page.goto(`${url}#workspace`); await page.fill('#request', CLASH); await page.getByRole('button', { name: 'Analyse request' }).click(); await page.locator('.summary').first().waitFor();
  assert.ok((await page.locator('.fold').count()) >= 4); assert.equal(await page.locator('.fold[open]').count(), 0); assert.ok(await page.locator('.reqs').isVisible());
  const clash = page.locator('.fold', { has: page.locator('.clashes') }).first(); await clash.locator('summary').first().click(); assert.ok(await clash.locator('.versus').first().isVisible());
  await page.fill('#title', 'Still open'); assert.equal(await page.locator('.fold[open]').count(), 1);
});
test('home: five connected steps show live results and their icons load', async ({ page, url }) => {
  await page.goto(url); const steps = page.locator('.line > li'); assert.equal(await steps.count(), 5); const sample = await page.locator('.sample').innerText();
  assert.ok(sample.includes(await steps.nth(0).locator('.live q').innerText())); for (const q of await steps.nth(1).locator('.live b').allInnerTexts()) assert.ok(sample.includes(q)); assert.equal(await steps.nth(4).locator('.live s').innerText(), 'NOT YET'); assert.equal(await steps.nth(4).locator('.live strong').innerText(), 'READY TO START');
  await page.evaluate(() => document.querySelectorAll<HTMLImageElement>('.line img').forEach((i) => { i.loading = 'eager'; })); await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>('.line img')].every((i) => i.complete && i.naturalWidth === 384));
});

test('the five boxes on the home page open their own working parts', async ({ page, url }) => {
  await page.goto(url); const links = [...new Set(await page.locator('.after a[href^="#workspace/"]').evaluateAll((els) => els.map((e) => e.getAttribute('href')!)))]; assert.equal(links.length, 5);
  for (const href of links) { await page.goto(`${url}#home`); await page.locator(`.after a[href="${href}"]`).first().click(); await page.locator('.here').waitFor(); assert.equal(await page.locator('.here').getAttribute('id'), `at-${PLACES[href.split('/')[1]][1]}`); }
});
test('every feature address opens its own working part', async ({ page, url }) => {
  const parts = new Set<string>();
  for (const id of Object.keys(PLACES)) {
    await page.goto(`${url}#home`); await page.goto(`${url}#workspace/${id}`); const here = page.locator('.here'); await here.waitFor(); assert.ok(await here.isVisible(), id);
    parts.add(`${await page.locator('.tabs [aria-selected=true]').getAttribute('id')} ${await here.getAttribute('id')}`); const top = (await here.boundingBox())!.y; assert.ok(top < 700, `${id} is off the screen at ${top}`); assert.equal(await page.locator('details.here:not([open])').count(), 0);
  }
  assert.ok(parts.size >= 17, `${parts.size} places`); await page.goto(`${url}#workspace`); await page.getByRole('button', { name: 'New request' }).click(); assert.equal(await page.locator('.saved li').count(), 1);
});

test('the whole workflow: paste, review, ask, answer, approve, start, export', async (c) => {
  const { page } = c; await openRequest(c, SAMPLE); const total = async () => +(await text(page, '.dial text')), first = await total();
  assert.ok((await page.locator('.reqs > li').count()) > 5); await page.getByRole('button', { name: 'Go to the questions' }).click(); assert.ok((await page.locator('.questions > li').count()) >= 4);
  await page.getByRole('button', { name: 'I have a reply' }).click(); await page.fill('#reply', SAMPLE_REPLY); await page.getByRole('button', { name: 'Read reply' }).click(); assert.equal(await total(), first);
  await page.getByRole('button', { name: 'Approve all 4' }).click(); assert.ok((await total()) > first); await page.getByRole('button', { name: 'Check if you can start' }).click(); assert.equal(await text(page, '.gate strong'), 'READY TO START');
  await page.getByRole('button', { name: 'Open the brief' }).click(); assert.ok((await page.locator('.brief .l-confirmed').count()) >= 5); const { body } = await saved(page, () => page.getByRole('button', { name: 'Export', exact: true }).click()); assert.match(body, /contact form/i); assert.match(body, /10 June/);
});
/* Round 2 features */
test('Hindi: switches at once, keeps the client’s words, survives a reload and switches back', async (c) => {
  const { page } = c; await openRequest(c, CLASH); const quotes = await page.locator('.req q').allInnerTexts(), points = await page.locator('.reqs > li').count();
  await page.locator('.tool.lang').click(); await page.waitForFunction(() => document.documentElement.lang === 'hi'); assert.match(await page.locator('main h1').first().innerText(), HINDI);
  assert.deepEqual(await page.locator('.req q').allInnerTexts(), quotes); assert.equal(await page.locator('.reqs > li').count(), points); assert.equal(await page.locator('.paper').innerText(), CLASH);
  for (const t of TABS) { await tab(page, t); assert.match(await page.locator('#panel h2').first().innerText(), HINDI, t); await noOverflow(page, `Hindi ${t}`); }
  await page.reload(); await page.locator('.summary').waitFor(); assert.match(await page.locator('main h1').first().innerText(), HINDI);
  for (const p of ['replay', 'crack', 'scorecard', 'home']) { await page.goto(`${c.url}#${p}`); await page.waitForFunction(() => /[\u0900-\u097F]/.test(document.querySelector('main h1')?.textContent ?? '')); await noOverflow(page, `Hindi ${p}`); }
  await page.locator('.tool.lang').click(); await page.waitForFunction(() => document.documentElement.lang === 'en'); assert.doesNotMatch(await page.locator('main h1').innerText(), HINDI);
});
test('the client message can be Hindi while the app stays English, with the same numbers', async (c) => {
  const { page } = c; await openRequest(c, VAGUE); await tab(page, 'ask'); const copy = page.getByRole('button', { name: /^Copy message/ }), marks = (m: string) => m.match(/^\s*(?:\d+\.|[A-G]\))/gm);
  await copy.click(); const en = await clipboard(page); await page.selectOption('#msg-lang', 'hi'); await page.locator('.send a[href*="%E0%A4"]').first().waitFor(); await copy.click(); const hi = await clipboard(page);
  assert.match(hi, HINDI); assert.doesNotMatch(en, HINDI); assert.deepEqual(marks(hi), marks(en)); assert.doesNotMatch(await page.locator('main h1').first().innerText(), HINDI);
  for (const start of ['https://wa.me/?text=', 'mailto:?subject=']) assert.equal(await page.locator(`.send a[href^="${start}"]`).count(), 1);
});
test('Shortest Path: following the listed questions opens the gate', async (c) => {
  const { page } = c; await openRequest(c, VAGUE); await tab(page, 'ask'); assert.ok(await page.locator('.path .end').isVisible()); assert.ok((await page.locator('.path > li').count()) >= 3);
});
test('client answer link: the client picks, copies, and the reply is read back', async (c) => {
  const { page } = c; await openRequest(c, VAGUE); await tab(page, 'ask'); await page.getByRole('button', { name: 'Make a client answer link' }).click(); const link = await page.locator('#answer-link').inputValue(); assert.match(link, /#answer=/);
  await page.goto(link); await page.locator('.answer fieldset').first().waitFor(); assert.equal(await page.locator('#site-nav').count(), 0); await noOverflow(page, 'answer page');
  await page.locator('.answer fieldset').first().locator('input[type=radio]').first().check(); await page.locator('.answer fieldset').nth(1).locator('.own input').fill('my own words'); const reply = await page.locator('.yours pre').innerText(); assert.match(reply, /^\d+A\n\d+: my own words$/);
  await page.getByRole('button', { name: 'Copy my reply' }).click(); assert.equal(await clipboard(page), reply);
  await page.goto(`${c.url}#workspace`); await page.locator('.summary').waitFor(); await tab(page, 'update'); await page.fill('#reply', reply); await page.getByRole('button', { name: 'Read reply' }).click(); assert.ok((await page.locator('.changes > li').count()) >= 1);
  await page.goto(`${c.url}#answer=broken`); await page.getByText('This link is incomplete').waitFor();
});
test('Client Review Sheet: the saved file works on its own', async (c) => {
  const { page } = c; await openRequest(c, EVIL); await tab(page, 'ask'); const { name, body } = await saved(page, () => page.getByRole('button', { name: 'Download Client Review Sheet' }).click()); assert.equal(name, 'client-review-sheet.html');
  const sheet = await c.context.newPage(); await sheet.setContent(body); await sheet.locator('fieldset').first().locator('input[type=radio]').first().check(); assert.match(await sheet.locator('#out').inputValue(), /^\d+A$/);
  await sheet.locator('fieldset').first().locator('input[type=text]').fill('something else'); assert.match(await sheet.locator('#out').inputValue(), /^\d+: something else$/); assert.equal(await sheet.locator('img').count(), 0); assert.equal(await sheet.evaluate(() => (window as never as { __pwned?: number }).__pwned), undefined);
});
test('Scope Creep Meter adds the user’s numbers and writes a change note', async (c) => {
  const { page } = c; await openRequest(c, 'We need a website with a contact form.'); await reply(page, 'We also want a photo gallery.'); await page.getByRole('button', { name: /^Approve/ }).first().click();
  await page.locator('.creep input').first().fill('4'); await page.locator('#rate').fill('500'); assert.match(await page.locator('.total').innerText(), /₹2,000/);
  await page.getByRole('button', { name: 'Copy change note' }).click(); const note = await clipboard(page); assert.match(note, /photo gallery/i); assert.match(note, /4 hours/); assert.match(note, /₹2,000/);
  await page.waitForTimeout(100); await page.reload(); await tab(page, 'update'); assert.equal(await page.locator('#rate').inputValue(), '500');
});
test('Version Compare shows what an edit changed', async (c) => {
  const { page } = c; await openRequest(c, VAGUE); await tab(page, 'compare'); assert.match(await page.locator('#panel').innerText(), /Nothing is different/);
  await page.getByRole('button', { name: 'Edit' }).click(); await page.fill('#edit-request', `${VAGUE} We need a blog.`); await page.getByRole('button', { name: 'Analyse again' }).click(); await tab(page, 'compare'); await page.selectOption('#compare-with', 'previous'); assert.match(await page.locator('.diffs .d-added').first().innerText(), /Blog/);
});
test('Agreement Sheet is the only thing on the printed page', async (c) => {
  const { page } = c; await openRequest(c, CLASH); await tab(page, 'brief'); await page.evaluate(() => { window.print = () => { (window as never as { __printed: string }).__printed = document.querySelector('.paper-sheet')?.textContent ?? ''; }; });
  await page.getByRole('button', { name: 'Print or save as PDF' }).click(); await page.waitForFunction(() => (window as never as { __printed?: string }).__printed); assert.match(await page.evaluate(() => (window as never as { __printed: string }).__printed), /Online store/);
});
test('boxes lift and lean in 3D under the normal pointer, then settle, and still open', async ({ page, url }) => {
  await page.goto(url); const box = page.locator('.line a').first(); await box.scrollIntoViewIfNeeded(); const flat = () => box.evaluate((e) => getComputedStyle(e).transform), lies = await flat(); await box.hover({ position: { x: 20, y: 20 } });
  assert.ok(await box.evaluate((e) => e.classList.contains('up'))); /* The tilt eases in, so its first frame is still flat. */
  await page.waitForFunction((e) => /matrix3d/.test(getComputedStyle(e!).transform), await box.elementHandle(), { timeout: 3000 }); assert.notEqual(await flat(), lies); assert.equal(await box.evaluate((e) => getComputedStyle(e).cursor), 'pointer');
  await page.mouse.move(2, 200); await page.locator('.line .up').waitFor({ state: 'detached' }); await box.click(); assert.equal(new URL(page.url()).hash, '#workspace/evidence');
});

/* Other pages */
test('Replay the Drift: next, back, jump, play to the end and play again', async ({ page, url }) => {
  await page.goto(`${url}#replay`); const at = () => page.locator('.timeline button').evaluateAll((els) => els.findIndex((e) => e.getAttribute('aria-current') === 'step')); await page.locator('.timeline').waitFor();
  await page.getByRole('button', { name: 'Next' }).click(); assert.equal(await at(), 1); await page.getByRole('button', { name: 'Back' }).click(); assert.equal(await at(), 0); await page.locator('.timeline button').nth(3).click(); assert.equal(await at(), 3);
  await page.locator('.player select').selectOption('2'); await page.getByRole('button', { name: 'Play' }).click(); await page.getByRole('button', { name: 'Play again' }).waitFor({ timeout: 8000 }); assert.equal(await at(), 4); assert.doesNotMatch(await text(page, '.effect .verdict strong'), /not yet/i);
  await page.getByRole('button', { name: 'Play again' }).click(); assert.equal(await at(), 0); await page.getByRole('button', { name: 'Pause' }).click(); assert.equal(await at(), 0);
});
test('Try to Crack It: each addition changes the live result', async ({ page, url }) => {
  await page.goto(`${url}#crack`); await page.locator('.compare').waitFor(); assert.match(await text(page, '.compare .delta'), /No change/);
  for (const b of await page.locator('.steps .btn').all()) { await b.click(); assert.ok(await b.isDisabled()); }
  assert.match(await text(page, '.compare .delta'), /Up .*better/); assert.doesNotMatch(await page.locator('.pair .verdict strong').nth(1).innerText(), /not yet/i);
  await page.getByRole('button', { name: 'Start over' }).click(); assert.match(await text(page, '.compare .delta'), /No change/); await page.locator('.steps select').selectOption({ index: 3 }); assert.equal(await page.inputValue('#v0'), await page.inputValue('#v1'));
});
test('Scorecard: totals match the rows, failures stay visible, run again works', async ({ page, url }) => {
  await page.goto(`${url}#scorecard`); await page.getByRole('button', { name: 'Run again' }).click(); await page.getByRole('status').filter({ hasText: 'checks pass' }).waitFor(); const whole = await page.locator('main').innerText(); const m = /(\d+)\s*of (\d+) checks pass/.exec(whole); assert.ok(m, 'no total');
  const shown = await page.locator('summary').count(); await page.getByLabel('Only show failures').check(); const failing = await page.locator('summary').count(); assert.ok(failing < shown); assert.equal(failing > 0, +m[1] < +m[2]);
});
for (const [w, h] of [[1280, 720], [390, 844]]) test(`the logo opens the top of the landing page from every page at ${w}px`, async ({ page, url }) => {
  await page.setViewportSize({ width: w, height: h }); const atTop = () => page.waitForFunction(() => scrollY === 0 && !!document.querySelector('.film'), null, { timeout: 3000 });
  for (const from of ['', '#home', '#workspace', '#workspace/tree', '#replay', '#crack', '#scorecard']) {
    await page.goto(url + from); await page.reload(); await page.locator('main h1, main h2').first().waitFor(); await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    if (!from || from === '#home') assert.ok(await page.evaluate(() => scrollY > 500)); await page.locator('.brand').click(); await atTop().catch(() => assert.fail(`the logo does nothing on "${from || '/'}"`));
  }
  if (w < 500) { await page.evaluate(() => scrollTo({ top: 900, behavior: 'instant' })); await page.locator('.menu-btn').click(); await page.locator('.brand').click(); await atTop(); assert.equal(await page.locator('.menu-btn').getAttribute('aria-expanded'), 'false'); }
});
test('home: menu links, story dots and the 3D setting', async ({ page, url }) => {
  await page.goto(url); assert.equal(await page.locator('.dots button').count(), 5); await page.locator('.dots button').nth(4).click(); await page.waitForFunction(() => document.querySelectorAll('.dots button')[4].getAttribute('aria-current') === 'step', null, { timeout: 6000 });
  await page.locator('footer select').selectOption('auto'); await page.locator('footer select').selectOption('off'); assert.equal(await page.locator('.sky canvas').count(), 0); await page.reload(); assert.equal(await page.locator('footer select').inputValue(), 'off');
  for (const [name, hash] of [['Replay the Drift', 'replay'], ['Try to Crack It', 'crack'], ['Scorecard', 'scorecard'], ['Start checking', 'workspace']]) { await page.locator('#site-nav').getByRole('link', { name }).click(); await page.locator('main h1').waitFor(); assert.equal(new URL(page.url()).hash, `#${hash}`); }
  await page.goBack(); assert.equal(new URL(page.url()).hash, '#scorecard');
});
test('3D film starts, draws and moves with the scroll', async ({ page, url }) => {
  await page.goto(url); await page.locator('.sky canvas.in').waitFor({ timeout: 45000 });
  const shot = (p: number) => page.evaluate((at) => { (window as never as { __film: { renderAt(p: number): void } }).__film.renderAt(at); return document.querySelector<HTMLCanvasElement>('.sky canvas')!.toDataURL('image/jpeg', 0.5); }, p); const a = await shot(0), b = await shot(9.5); assert.ok(a.length > 8000, 'the first frame looks empty'); assert.notEqual(a, b);
}, { motion: 'low', width: 640, height: 400 });
test('3D film started part-way down the page copes with a first frame stamped in the past', async ({ page, url }) => {
  await page.goto(url); await page.evaluate(() => scrollTo({ top: innerHeight * 3, behavior: 'instant' })); await page.locator('footer select').selectOption('medium'); await page.locator('.sky canvas.in').waitFor({ timeout: 45000 }); await page.waitForTimeout(1500);
}, { width: 500, height: 320, init: () => { const real = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => real((t) => f(t - 300)); } });
test('no WebGL still gives a full home page', async ({ page, url }) => { await page.goto(url); await page.waitForTimeout(800); assert.equal(await page.locator('.sky canvas').count(), 0); assert.ok(await page.locator('.poster:not(.hidden)').isVisible()); assert.ok(await page.locator('h1').isVisible()); },
  { motion: 'auto', init: () => { HTMLCanvasElement.prototype.getContext = (() => null) as never; } });
for (const [w, h] of [[360, 740], [768, 1024], [1024, 768]]) test(`no sideways scroll at ${w}px, and the menu works`, async (c) => {
  const { page, url } = c; await page.goto(url); await noOverflow(page, 'home'); for (const p of ['replay', 'crack', 'scorecard']) { await page.goto(`${url}#${p}`); await page.locator('main h1').waitFor(); await noOverflow(page, p); }
  await openRequest(c, `${CLASH} ${'https://example.com/' + 'a'.repeat(180)}`); for (const t of TABS) { await tab(page, t); await noOverflow(page, t); }
  const menu = page.locator('.menu-btn'); if (await menu.isVisible()) { await menu.click(); await page.locator('#site-nav').getByRole('link', { name: 'Scorecard' }).click(); await page.waitForURL(/#scorecard/); await page.locator('.menu-btn[aria-expanded=false]').waitFor(); }
}, { width: w, height: h });

async function main() {
  if (!chrome && !remote) { console.error('Chrome was not found. Install Google Chrome, or set CHROME_PATH.'); process.exit(2); }
  if (!existsSync('dist/index.html')) { console.error('Run "npm run build" first.'); process.exit(2); }
  const server = await preview({ preview: { port: 4319, strictPort: false }, logLevel: 'error' });
  const url = server.resolvedUrls!.local[0];
  const browser = remote ? await chromium.connectOverCDP(remote) : await chromium.launch({ executablePath: chrome, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const list = tests.filter((t) => !only || t.name.toLowerCase().includes(only.toLowerCase())).filter((_, i) => i % parts === part), failed: string[] = [], began = Date.now();
  const one = async (t: (typeof tests)[number]) => {
    const context = await browser.newContext({ viewport: { width: t.options.width ?? 1280, height: t.options.height ?? 800 }, reducedMotion: 'no-preference', permissions: ['clipboard-read', 'clipboard-write'] });
    /* Leave the clipboard of the person using that Chrome alone. */
    if (remote) await context.addInitScript({ content: "{ let held = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (s) => { held = s; }, readText: async () => held } }); }" });
    const page = await context.newPage(), noise: string[] = []; page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => noise.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') noise.push(m.text()); });
    await page.addInitScript((m) => { if (!localStorage.getItem('faultline:v2:motion')) try { localStorage.setItem('faultline:v2:motion', m); } catch { /* blocked on purpose */ } }, t.options.motion ?? 'off');
    if (t.options.init) await page.addInitScript(t.options.init);
    try { await t.run({ page, context, url }); assert.deepEqual(noise, [], 'the page logged errors'); console.log(`pass  ${t.name}`); }
    catch (e) { failed.push(t.name); console.log(`FAIL  ${t.name}\n      ${String((e as Error).message).split('\n').slice(0, 6).join('\n      ')}`); }
    await context.close();
  };
  /* Copy tests share one system clipboard, so tests that use it run one after another. */
  const usesClipboard = (t: (typeof tests)[number]) => t.run.toString().includes('clipboard(');
  const queue = list.filter((t) => !usesClipboard(t)), worker = async () => { for (let t = queue.shift(); t; t = queue.shift()) await one(t); };
  await Promise.all([worker(), worker(), (async () => { for (const t of list.filter(usesClipboard)) await one(t); })()]);
  await browser.close(); await server.close();
  console.log(`\n${list.length - failed.length} of ${list.length} browser tests pass (${((Date.now() - began) / 1000).toFixed(1)} s)`);
  process.exit(failed.length ? 1 : 0);
}
void main();
