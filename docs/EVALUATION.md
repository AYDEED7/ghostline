# Evaluation: how Ghostline tries to prove that learning happens

Ghostline has **not yet been tested with real students.** This document says what is measured today, what that does and does not prove, and how a first classroom study should run. No result below is invented. Every number comes from `npm run validate` (simulated learners) and is labelled that way.

## 1. What we measure (and what we refuse to count)

Ghostline counts nothing that only shows effort: no time on task, number of clicks, messages or "lessons completed". Every measure is a comparison between **what a learner draws** and **what a theory predicts they will draw**.

| Measure | When | How it is computed | What it would show |
|---|---|---|---|
| **Pre-diagnosis**: posterior over 5 theories | After 3 probe drawings (+1 backup if needed) | Bayesian posterior from chamfer distance between each drawing and each theory's simulated path | Which intuitive theory the learner's hand runs on, and how sure the engine is |
| **Ghost hit**: a falsifiable prediction | Ghost round (sling) | The MAP theory's path is sealed (FNV-1a hash shown on screen) *before* the learner draws; after, match % and whether the ghost's theory was the closest of all five | Whether the diagnosis is real: it predicted unseen behaviour |
| **Rebuild**: law changes | Engine room | Number of law switches flipped before all 4 scenes match reality | Whether the learner can identify *which* law was wrong (process data, not an outcome) |
| **Explanation**: concepts and misconceptions | After rebuild (optional) | Claude (or the offline rubric) tags 4 target concepts and 4 misconception types, each tied to a verbatim quote | Whether the learner can say the idea in words, separately from drawing it |
| **Post-diagnosis**: posterior over 5 theories | After 3 transfer drawings | Same engine, three *isomorphic* scenes (same physics, new surface: ledge/table, wheel/tube, drone/plane) | Conceptual change on unfamiliar problems |
| **Ghost escape**: the headline outcome | Transfer | Per scene: is the drawing closer to reality than to the old theory's prediction? Reported as "escaped in k of 3" | Behavioural evidence that the old theory no longer drives the hand |

The pre and post probes are **conceptually equivalent but not identical**. The same law decides each pair, but the objects, speeds, viewpoints and release angles differ. This guards against simply remembering a drawn shape.

### Built-in evaluation module

The report screen shows before → after posteriors for every theory, the ghost match before and after, match with reality on the new situations, and a downloadable **anonymous session record**: diagnoses, posteriors, ghost hit, number of law changes, explanation verdict and concept tags (never the text itself), transfer matches and input method (drawn or chosen). It contains no name, account, IP address or free text. A teacher or researcher can collect these by copy-paste; nothing is sent anywhere automatically.

**Result codes and the teacher dashboard.** The same record is packed into a short result code (`GL1-…`, with a checksum) that a learner copies into their class's usual form. `teacher.html` aggregates pasted codes per class: diagnosis before and after, a transition matrix, ghost hit rate, escapes per transfer scene, explanation concepts and verdicts, and retention results, with CSV export.

**One-week retention check.** If the learner opts in, the start and end of their session are saved in their browser. When they return, they draw three more unseen situations (an ice-rink barrier, a loading dock, a rescue helicopter) that pose the same physics as the probes, with no feedback until the end. Every pair of theories is separable on these scenes (tested), so the retention check gives its own diagnosis and its own ghost-escape count. A `?days=N` setting exists only for demonstrations and is labelled "demo setting" in the report.

**Which scenes count as an escape.** A scene counts only if the learner's old theory and reality draw clearly different paths there (separation above 0.02). For curve memory and the outward fling, only the top-view scene qualifies; for fading impetus and "motion needs a mover", all three do. This avoids crediting an "escape" that was never in question.

## 2. Is the instrument valid? Synthetic-learner validation

Before asking students for their time, we checked that the engine can tell the theories apart from imperfect human-like drawings. `scripts/validate.js` generates seeded simulated learners: each draws the path of one theory, with hand wobble, rotation error, wrong path length and start offset at three noise levels. The engine then diagnoses them. Full output, including confusion matrices, is in [VALIDATION_RESULTS.md](VALIDATION_RESULTS.md).

| Population (simulated) | n | Top-1 accuracy | Confident | Accuracy when confident | Ghost hit |
|---|---:|---:|---:|---:|---:|
| Careful drawers | 1,000 | 100% | 100% | 100% | 100% |
| Typical drawers | 1,000 | 100% | 99.9% | 100% | 99.6% |
| Sloppy drawers | 1,000 | 99.5% | 95.9% | 100% | 89.9% |
| Theory parameters 2× off from the engine's | 200 | 95.5% | 89.5% | 100% | 88.5% |
| Inconsistent learners (random theory per drawing) | 500 | n/a | **42%** (lower is better) | n/a | n/a |

What this shows: the five theories make clearly different predictions in these scenes. The diagnosis survives noisy drawings and learners whose "fade rate" differs from ours. The engine mostly **abstains** when drawings don't follow any single theory instead of inventing one. That last row was 80.8% before we added the consistency and fit checks; the fix came from this test.

What this does **not** show: real hands differ from our noise model. Real students may hold **mixed or context-dependent** theories that are not among the five. And nothing here measures learning. These are simulated learners, not students.

## 3. Proposed classroom pilot (not yet run)

**Question.** After one 6–10 minute Ghostline session, do students' drawings on new situations move away from their diagnosed intuitive theory, and does this persist after a week?

**Participants.** Two or more classes of 13–18-year-olds before or early in a mechanics unit. Target n ≥ 60 in total, enough to estimate effect sizes, not to make strong claims.

**Design.** Randomised by student, using the same device time:
- *Ghostline group:* full journey.
- *Comparison group:* the same 7 situations shown with the correct strobe animations and a short written explanation, but no diagnosis, ghost or rebuild. This isolates the mechanism from simply seeing correct motion.

**Instruments.**
1. *Pre-test and post-test (paper, both groups):* 6 multiple-choice items on the same concepts (curvilinear motion after release, projectile motion from a moving carrier, motion without a sustaining force), written **in the style of** published concept inventories (the Force Concept Inventory, Hestenes et al. 1992). Copyrighted items will not be reproduced, and items will be parallel between pre and post.
2. *In-app:* pre/post posteriors, ghost hit and escape count (Ghostline group only).
3. *Explanation:* one written "why" question on paper, scored blind by two raters against the 4-concept rubric, with inter-rater agreement reported.
4. *Delayed retest at one week:* the built-in retention check (three new isomorphic scenes, no feedback), plus the paper test again.
5. *Confidence and difficulty:* two 5-point items after each session. Reported, but never treated as evidence of learning.

**Analysis.** For each group: normalised gain on the paper test (Hake 1998's ⟨g⟩, so results can be compared with published interactive-engagement and traditional-lecture gains), with confidence intervals. Proportion of non-Newtonian students who escape their ghost in most of the scenes where escaping is possible, both immediately and after one week. Agreement between engine diagnosis and paper answers (is the drawing diagnosis valid?). All results will be reported, including null and negative ones.

**Threats we already know.**
- Drawing on a phone versus with a mouse may change noise. We will log input method (already in the session record).
- Students might copy the reality animation from memory instead of reasoning. The transfer scenes are new surfaces, and the one-week retest helps.
- The five theories are not exhaustive. Students the engine abstains on are counted and examined, not excluded.

## 4. Privacy and consent (users may be minors)

- No accounts, names, emails, cookies, analytics or tracking. Diagnosis runs entirely in the browser.
- The only data that leaves the device is the optional one-or-two-sentence explanation, sent to our server only if an AI key is configured. It is capped at 600 characters, not stored or logged, and the model is instructed to treat it as data. The UI tells students not to include personal information.
- The session record contains no free text and no identifiers. Collecting it is a manual, visible act (copy/paste).
- A pilot would require school approval, parent or guardian consent for under-16s (or as local law requires), student assent, and an opt-out with no penalty. Data would be stored by session code only.

## 5. Honest summary

| Claim | Status |
|---|---|
| The engine distinguishes 5 intuitive theories from drawings | **Supported in simulation** (above); untested on real hands |
| The ghost can predict a learner's next drawing | **Supported in simulation**; the seal makes it checkable in every live session |
| Students' intuitions change after the session | **Not yet tested.** The pilot above is designed to test it |
| Change lasts | **Not yet tested.** Delayed retest planned |
