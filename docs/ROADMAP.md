# Round 3 plan

These three ideas are not built yet. They are the hardest ones, so they wait for Round 3. Nothing in the app shows them as working.

## 1. Read requests written in Hindi and Tamil

**Today:** the app, the questions and the client's answer page can be in Hindi, but the request itself is read in English only.

**Goal:** paste a request in Hindi, Tamil or a mix with English, and get the same exact quotes and labels.

**Why it is hard:** negation, dates, amounts and word order work differently, and many people write Hindi or Tamil in English letters.

**Steps:**

1. Collect requests with permission, and mark by hand what each one confirms.
2. Write separate rules for each language, starting with dates, amounts and "do not want".
3. Add a group of test requests for each language to the Scorecard, failures included.

**Done when:** every quote is still an exact slice of the original text, and the results for each language are shown separately from English.

## 2. A shared client room

**Today:** the client answers on a page or in a file, copies the reply and sends it back by hand. Nothing passes through a server.

**Goal:** the client opens a room, answers there, and the answers arrive as proposals while both sides are looking.

**Why it is hard:** it needs a server, sign-in or secret links, storage, deletion rules and protection against abuse. It also changes today's promise that the text stays in the browser.

**Steps:**

1. Decide what is stored, for how long and who can delete it.
2. Build a room for one project, with a link that expires.
3. Keep the approval step: an answer from the room changes nothing until a person approves it.

**Done when:** two people on two devices can finish a project together, and the version without a server still works.

## 3. A model that learns from real requests

**Today:** three small models are trained on invented sentences. They only suggest.

**Goal:** train and test them on real client requests.

**Why it is hard:** real messages are private, and two people often label the same sentence differently.

**Steps:**

1. Collect real requests with written permission, and remove names and contact details.
2. Both team members label the same sentences without seeing each other's labels.
3. Measure their agreement with Cohen's kappa, and settle the differences together.
4. Keep some requests aside for testing, and publish the scores next to the old ones.

**Done when:** the Scorecard shows results on real requests that were never used for training, whether or not they are better.
