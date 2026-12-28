# Data and model

## The data is synthetic

`data/requirements.txt` holds 279 labelled sentences from 40 invented client requests. An AI assistant wrote and labelled them. They are not real client messages. No second person has labelled them, so there is no agreement figure to report. `cohensKappa` in `src/engine/train.ts` is ready for when someone does.

## The model

TF-IDF features with multinomial logistic regression, trained by `npm run train` and saved in `src/data/model.json`. It suggests one of seven categories. It never affects whether a point is Confirmed.

The split is by request, so sentences from one request never appear on both sides: 211 sentences from 30 requests for training, 68 sentences from 10 requests held out.

| On the 68 held-out sentences | Accuracy | Macro F1 |
| --- | --- | --- |
| Trained model | 0.632 | 0.611 |
| Keyword rules alone | 0.368 | 0.447 |

These numbers come from a small synthetic set written in one style. Expect lower scores on real messages. The Scorecard page calculates them again in the browser.

## Scorecard scenarios

The 20 requests and 5 workflow checks were written together with the rules, so passing them shows known behaviour, not accuracy. Two hard cases fail and are kept visible: sarcasm, and an exclusion that is only implied.
