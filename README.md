# Faultline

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
| `npm test` | Engine tests |
| `npm run test:e2e` | Browser tests on the build. Run `npm run build` first. Needs Google Chrome, or set `CHROME_PATH` |
| `npm run train` | Trains the category model again from `data/requirements.txt` |

## Put it online

**Vercel:** open https://vercel.com/new, import this repository and press Deploy. Vercel recognises Vite: build command `npm run build`, output folder `dist`. No environment variables are needed. Every later push to `main` deploys again.

**Anywhere else:** upload the contents of `dist/`. Paths are relative and pages use `#` links, so no redirect rules are needed.

## What it does

| Feature | Where |
| --- | --- |
| Evidence File: every point with its exact quote, label, reason, risk and category | Workspace, Review |
| Vague words with two possible readings each | Workspace, Review |
| Collision Detector: contradictions and tensions, with a neutral question | Workspace, Review |
| Assumption Tree: what each open decision could affect | Workspace, Review |
| Completeness score with visible weights | Workspace, Review |
| Editable brief, Done Test, Who Owes What | Workspace, Brief |
| Numbered questions, friendly or formal | Workspace, Ask |
| Answer-by-Number and Decision Ledger. Nothing changes until you approve it | Workspace, Update |
| Start Gate, Five Checkers and a Judge, Assumption Guard | Workspace, Start check |
| Export to Markdown, plain text or JSON | Workspace, top right |
| Replay the Drift: a sample project changing over four replies | Its own page |
| Try to Crack It: two versions of a request, compared live | Its own page |
| Scorecard: built-in checks run live, failures included | Its own page |

## How it decides

1. **No quote, no Confirmed.** A point is Confirmed only when it points at an exact range of the client's text.
2. **Rules decide the status.** A small trained model suggests a category when the rules have none. It can never confirm anything.
3. **A person approves every change.** Client replies become proposals first.

More detail: [architecture](docs/ARCHITECTURE.md) · [data and model](docs/DATA_AND_MODEL.md) · [team, tools, AI disclosure and user testing](docs/TEAM.md)

## Known limits

- English only. Other languages get a notice, not a real analysis.
- The rules read common business wording. Sarcasm and exclusions that are only implied are misread. The Scorecard keeps two such failures visible.
- Dates such as 10/06/2027 are flagged as ambiguous, not guessed.
- The model is small and was trained on synthetic sentences. See [data and model](docs/DATA_AND_MODEL.md) for its real scores.
- Work is saved in one browser, up to 30 analyses. It does not sync. Clearing site data deletes it.
- Completeness and risk are fixed-rule scores to help you decide what to ask. They do not predict how a project will go.

## AI disclosure

The code, tests, training sentences, sample requests and documents in this repository were generated with Claude (Anthropic) under the team's direction. The app itself calls no AI service. The full list of tools and AI-generated parts is in [docs/TEAM.md](docs/TEAM.md).

## Built with

React, TypeScript, Vite, three.js, Archivo and Martian Mono (both SIL Open Font License). Tests use Vitest and Playwright.
