# Architecture

```
src/engine   Pure TypeScript. No browser, no libraries. All decisions happen here.
src/state    Saves sessions in localStorage and checks them on load.
src/ui       React pages and panels.
src/i18n     Hindi text and the translator. English is the source.
src/scene    three.js film for the home page, loaded after the words.
scripts      Model training, and the five 3D feature icons.
data         Training sentences.
tests        Engine, features, models, translation (*.test.ts) and browser (e2e.ts).
```

## From text to verdict

1. `text.ts` splits the request into sentences and clauses and keeps character offsets.
2. `extract.ts` finds deliverables, features, sizes, dates, money, owners and exclusions. Negation is read per clause, and hedged wording such as "maybe" never becomes Confirmed.
3. `evidence.ts` builds the quote. `source.slice(start, end) === quote` always holds, and the tests check it for every sample.
4. `classify.ts` sets the category: extraction rule first, then the trained model above its confidence threshold, then keyword rules. A person can override it.
5. `collisions.ts` finds contradictions and softer tensions. A contradiction moves both sides to Unclear.
6. `catalog.ts` lists the decisions a project needs, with questions, options and possible impacts.
7. `risk.ts` scores risk and completeness. `readiness.ts` runs the checkers and the Start Gate.
8. `secondlook.ts` lists sentences the rules missed. Three small models take part in the whole analysis: category, finding requirements and spotting vague wording. They only suggest, and never change a status or a score.
9. `questions.ts`, `replies.ts`, `brief.ts`, `acceptance.ts`, `guard.ts` and `ledger.ts` build the outputs.

`analyse(session)` is a pure function. The session holds only the request, the replies, the proposed changes and the person's own edits, so the same session always gives the same result.

## Scores

**Risk:** +2 if the point blocks the work, +2 if it affects cost or the deadline, +1 if it affects several deliverables. Every factor is shown beside the result.

**Completeness:** seven categories with weights 20, 20, 15, 15, 10, 10 and 10. Confirmed earns full marks, Unclear half and Missing none.

**Start Gate:** the verdict is ready only when no switched-on rule fails. A project can reach 100 in completeness and still be blocked, for example when nobody has said what counts as finished.

## Replies

`replies.ts` reads numbered answers ("1A, 2: 15 January") and ordinary sentences. Each result is a proposal with a before, an after and a quote. Approving it lays the change over the first analysis, and Reopen takes it back. Question numbers are fixed once given, so an old message still matches. Text that could not be applied is listed for review.

## Tools built on the analysis

- **Shortest Path** (`path.ts`) answers questions one at a time on a copy of the session, with the real reply reader and engine, until the gate opens. Every score shown is the engine's own.
- **Client answer link** (`link.ts`) packs the project name, the language and the questions after the `#` of the address. Browsers do not send that part to a server. Every field is checked when a link is opened.
- **Client Review Sheet** (`sheet.ts`) is one HTML file with the same questions. Its security policy blocks all network access.
- **Scope Creep Meter** (`creep.ts`) lists approved and waiting changes that came after the first message. It multiplies the hours and the rate a person typed. It never estimates.
- **Version Compare** (`compare.ts`) matches points by the decision they speak to, and lists what was added, removed or changed.

## Feature links

`places.ts` in `src/ui` maps links such as `#workspace/tree` to a workspace tab and section. With no request open, a feature link opens a sample request with a client reply waiting for approval.

## Languages

The English phrase is the key. `hi.ts` holds one line for each phrase, and patterns for sentences the engine builds. An unknown phrase stays in English. The client's words are never translated. `tests/i18n.test.ts` fails when a phrase has no Hindi line. The Hindi text loads only when it is needed.

## Safety

- Client text is shown as text nodes. The code never uses `innerHTML` or `dangerouslySetInnerHTML`.
- Markdown export escapes markup, so a file cannot carry a live link or script from a client message.
- Stored data is checked field by field on load. Anything damaged is dropped.

## 3D quality

`quality.ts` picks high, medium, low or off from the graphics card, memory, screen and the reduced-motion setting. If frames stay slow, the quality drops by itself. Without WebGL, a drawn SVG takes its place. The setting is at the bottom of the home page.
