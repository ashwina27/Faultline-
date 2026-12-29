# Data and models

## The data is synthetic

`data/requirements.txt` holds 1,094 labelled sentences from 155 invented client requests. An AI assistant wrote and labelled them. They are not real client messages. No second person has labelled them, so there is no agreement figure to report. `cohensKappa` in `src/engine/train.ts` is ready for when both team members label a shared set.

Each sentence has two labels:

- **What it is about:** one of seven categories, or "not a requirement" for greetings, thanks and background.
- **Vague or not:** vague means two people could read it differently in a way that changes the work, such as a style word nobody defined, a time without a date or an amount without a number.

## Three models, one dataset

All three use TF-IDF features and logistic regression. `npm run train` builds them and writes them to `src/data`.

| Task | Used for |
| --- | --- |
| Sort into a category | Suggests a category when no extraction rule applies |
| Find requirements | "Second look" lists sentences the rules missed |
| Spot vague wording | "Second look" lists wording that is not on the vague-word list |

**None of them can change a status, a score or the Start Gate.** Those follow the rules, and Confirmed always needs an exact quote.

## Results on unseen requests

The split is by whole request: 117 requests (824 sentences) for training and 38 requests (270 sentences) held out. The cut-off for the two yes or no models was chosen by cross-validation inside the training requests.

| Category | Accuracy | Macro-F1 |
| --- | --- | --- |
| Model | 0.743 | 0.733 |
| Keyword rules | 0.371 | 0.453 |

| Yes or no task | Precision | Recall | F1 | Macro-F1 |
| --- | --- | --- | --- | --- |
| Find requirements, model | 0.958 | 0.931 | 0.944 | 0.735 |
| Find requirements, app rules | 0.974 | 0.461 | 0.626 | 0.436 |
| Spot vague wording, model | 0.545 | 0.444 | 0.490 | 0.719 |
| Spot vague wording, app rules | 0.636 | 0.259 | 0.368 | 0.660 |

How to read this:

- 245 of the 270 held-out sentences are requirements, so saying "yes" every time already reaches an F1 of 0.951. Macro-F1, where that trick scores 0.476, is the fairer figure.
- The vague model is wrong for almost half of what it flags and misses more than half. That is why it only asks for a second look.
- The held-out set has only 27 vague sentences and 25 that are not requirements, so these figures can move a lot with a few sentences.
- One author wrote every sentence in a similar style. Expect lower scores on real messages.

The Scorecard page calculates these figures again in the browser.

## Scorecard scenarios

The 20 requests and 5 workflow checks were written together with the rules, so passing them shows known behaviour, not accuracy. Two hard cases fail and are kept visible: sarcasm, and an exclusion that is only implied.
