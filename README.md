# Faultline

**Live site:** https://faultline-jet.vercel.app

**Demo video:** https://youtu.be/1o-gTZQjR5U

Built for the HackTheFuture hackathon, problem statement BriefReady.

Other tools summarize requests. Faultline finds where they'll crack.

Paste a client's message. Faultline quotes what is confirmed, flags what is vague, lists what nobody has said, writes numbered questions to send back, and tells you whether it is safe to start. It is made for freelancers and small teams.

It runs entirely in the browser. There is no login, no server and no paid API.

## Run it

You need Node 22.12 or newer.

```bash
npm ci
npm run dev        # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run build` | Checks types, then builds to `dist/` |
| `npm run preview` | Serves the build at http://localhost:4173 |
| `npm test` | Engine, feature, model and translation tests |
| `npm run test:e2e` | Browser tests on the build. Run `npm run build` first. Needs Google Chrome, or set `CHROME_PATH`, or `CDP_URL` for a Chrome that is already running |
| `npm run icons` | Draws the five 3D feature icons again from `scripts/icons/draw.ts`. Needs Google Chrome |
| `npm run train` | Trains the three small models again from `data/requirements.txt` |

## Put it online

The site is live on Vercel at https://faultline-jet.vercel.app.

**Your own copy on Vercel:** open https://vercel.com/new, import this repository and press Deploy. Vercel recognises Vite: build command `npm run build`, output folder `dist`. No environment variables are needed. Every later push to `main` deploys again.

**Anywhere else:** upload the contents of `dist/`. Paths are relative and pages use `#` links, so no redirect rules are needed.

## The three Round 2 improvements

These are the three we named in our Round 1 abstract. All three are built.

| Improvement | What was built | See it working |
| --- | --- | --- |
| 1. Smart classification | Seven categories, set by rules and three small trained models. Tested on whole requests the models never saw | `#workspace/category`, `#scorecard` |
| 2. Transparent scoring | Risk (High, Medium, Low) and a completeness score out of 100, with every reason and weight shown | `#workspace/risk`, `#workspace/completeness` |
| 3. Traceable delivery | Each point keeps its original sentence, quote, category, status and reason. Done Test writes a checklist from confirmed points only | `#workspace/evidence`, `#workspace/done` |

Add these to the end of the site address. From the "later roadmap" we also built Version Compare and the Client Review Sheet.

**User feedback so far:** two students and two freelancers tried the website and gave [informal feedback](docs/USABILITY.md#results).

**Not done yet:** agreement between two human labellers (Cohen's kappa) and timed user sessions. The training sentences are invented, not real client requests.

## What it does

The home page opens with a short 3D film. Then one sample request goes through five connected steps: Read (Evidence File), Check (Collision Detector), Ask (Answer-by-Number), Approve (Decision Ledger) and Start (Start Gate). Each box opens its part of the workspace, and the other features are inside the workspace. Every feature has its own address, such as `#workspace/tree`.

| Feature | Where |
| --- | --- |
| Evidence File: every point with its exact quote, label, reason, risk and category | Workspace, Review |
| Vague words with two possible readings each | Workspace, Review |
| Collision Detector: contradictions and tensions, with a neutral question | Workspace, Review |
| Assumption Tree: what each open decision could affect | Workspace, Review |
| Completeness score with visible weights | Workspace, Review |
| Second look: sentences the rules may have missed, suggested by the trained models | Workspace, Review |
| Editable brief, Done Test, Who Owes What | Workspace, Brief |
| Agreement Sheet: one page to print. It is a summary, not a legal contract | Workspace, Brief |
| Numbered questions, friendly or formal, in English or Hindi | Workspace, Ask |
| Shortest Path to Start: the fewest answers that open the gate | Workspace, Ask |
| Client answer link and Client Review Sheet: the client picks answers and copies one reply | Workspace, Ask |
| WhatsApp and email buttons that open your own app with the message filled in | Workspace, Ask |
| Answer-by-Number and Decision Ledger. Nothing changes until you approve it, one by one or all at once | Workspace, Update |
| Scope Creep Meter and change note: added work, in hours and a rate you type | Workspace, Update |
| Version Compare: what changed between two versions | Workspace, Compare |
| Start Gate, Five Checkers and a Judge, Assumption Guard | Workspace, Start check |
| Export to Markdown, plain text or JSON | Workspace, top right |
| Replay the Drift: a sample project changing over four replies | Its own page |
| Try to Crack It: two versions of a request, compared live | Its own page |
| Scorecard: built-in checks run live, failures included | Its own page |
| English and Hindi | Button at the top of every page |

## Next: Round 3

Planned, not built yet. The full plan is in [docs/ROADMAP.md](docs/ROADMAP.md).

1. **Ghost Preview:** a rough sketch of the site, drawn from the brief. Confirmed parts look solid, and assumed parts look faded with "not agreed yet".
2. **Dispute Trace:** paste a later claim, such as "you promised X", and see whether it was confirmed, excluded or never discussed.
3. **Drift Alarm:** paste new client messages after work starts, and get a warning when one contradicts an approved decision or adds work nobody agreed.

## How it decides

1. **No quote, no Confirmed.** A point is Confirmed only when it points at an exact range of the client's text.
2. **Rules decide the status.** Three small trained models suggest a category, a missed requirement or vague wording. They can never confirm anything.
3. **A person approves every change.** Client replies become proposals first.

More detail: [architecture](docs/ARCHITECTURE.md) · [data and model](docs/DATA_AND_MODEL.md) · [Round 3 plan](docs/ROADMAP.md) · [usability](docs/USABILITY.md) · [team, tools and AI disclosure](docs/TEAM.md)

## Known limits

- Requests and replies are read in English only. The app and the client's questions can be in Hindi. A request in another language gets a notice, not a real analysis.
- The Hindi text was written by an AI tool and has not yet been checked by a fluent reader.
- An answer link holds the project name and the questions, which quote some of the client's words. Anyone with the link can read them. It works for other people only when the site is online.
- The rules read common business wording. Sarcasm and exclusions that are only implied are misread. The Scorecard keeps two such failures visible.
- Dates such as 10/06/2027 are flagged as ambiguous, not guessed.
- The models are small and were trained on synthetic sentences. See [data and model](docs/DATA_AND_MODEL.md) for their real scores.
- Work is saved in one browser, up to 30 analyses. It does not sync. Clearing site data deletes it.
- Completeness and risk are fixed-rule scores to help you decide what to ask. They do not predict how a project will go.

## AI disclosure

Faultline is built by Team Nova with assistance from Claude (Anthropic). The idea, plan, design direction and product decisions are ours. Claude generated the code, tests, sample and training data, and documents, following our plan and feedback. The app itself calls no AI service. Details are in [docs/TEAM.md](docs/TEAM.md).

## Built with

React, TypeScript, Vite, three.js and the typefaces Archivo, Martian Mono and Noto Sans Devanagari (SIL Open Font License). Tests use Vitest and Playwright.
