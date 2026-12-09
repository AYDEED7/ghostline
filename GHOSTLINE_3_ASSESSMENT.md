# Ghostline 3.0 assessment

Written after the 3.0 work on branch `ghostline-3`. It follows [GHOSTLINE_3_AUDIT.md](GHOSTLINE_3_AUDIT.md) and says what changed, what was actually tested, and what is still weak. Merged into `main` and deployed to https://aydeed7.github.io/ghostline/ on 9 December 2026. On the live site, one demo journey was checked through to the report and a duel round, with no console errors.

## The short version

Ghostline 2 diagnosed one label and then walked everyone through the same corridor. Ghostline 3 keeps the corridor (it works) and adds two capabilities on top:

1. **What your hand knows**: a learner model per law, not per theory. It can say "your hand now keeps motion going, but it still curves after release", and it can show where the learner's words and drawings disagree.
2. **The Ghost Duel**: an adaptive practice loop on situations generated for this learner. Each round, the ghost seals a prediction aimed at the law the hand still gets wrong. The learner wins by drawing reality. The ghost fades as it stops landing, and the duel ends when it can no longer predict them.

Together these close the loop from the brief: Discover (probes) → Understand (diagnosis, ghost, reality) → Challenge (rebuild) → Apply (transfer, duel) → Reflect (hand panel, say vs do, sure/not-sure calibration) → Improve (the duel aims at what is still wrong, and comes back tomorrow).

## What was improved

### Learning experience

- **Law-level learner model** (`js/handmodel.js`). Each drawing is compared with all 12 combinations of the three laws. A law gets a verdict only where the situation can show it (inertia only in side views with gravity; curve memory and fling only where the old and Newtonian settings draw paths at least 0.02 apart). The last 3 relevant drawings give a status: *Newtonian*, *Newtonian so far*, *Mixed*, *Old idea still there*, or *Not tested yet*.
- **Ghost Duel** (`js/duel.js`, `js/generator.js`). Seven families of generated situations (pipe, track, wheel, sling; ledge, table, plane/drone/helicopter drop) with seeded stories. Three difficulty levels set by how far the ghost's path is from reality. Two wins in a row move up a level; a miss moves down and gives a hint that gets more direct the second time. A story never repeats within 3 rounds. The duel ends as *mastered* or after 10 rounds, and shows the rounds as thumbnails.
- **Confidence becomes data.** Every duel drawing is locked in as "I'm sure" or "not sure". Wrong-while-sure drawings are flagged on the hand panel, raise that law's priority in the duel, and get their own line in the reveal. The summary shows a 2×2 calibration grid.
- **Say vs do.** The report and duel summary compare what the explanation says about each law with what the drawings show, and name the gap ("you can say it, but your hand doesn't draw it yet").

### AI

- The coach now receives one status word per law from the drawings, never the drawings themselves. It aims its Socratic question at a law the hand still gets wrong, and it is told never to reveal what the drawings show.
- New structured fields: `clarity` (clear or ambiguous) and `focus` (which law the question targets). A vague explanation is marked *ambiguous* instead of wrong, and say vs do then shows "unclear" instead of guessing.
- The offline rubric implements the same fields, so the static site behaves the same way without a key.
- Nothing about the diagnosis, the duel or the hand model uses AI. It is all deterministic and traceable.

### Product and design

- A numbered step track in a sticky blurred header (with a Duel step), a mono kicker style, press states, a loading spinner on the coach button, short screen transitions (skipped under reduced motion), and focus moved to the verdict after each duel reveal.
- The report puts "What your hand knows" before the posterior detail, and offers the duel as the main next step.
- The scoreboard's ghost path fades with the ghost's hit rate over the last 4 rounds. This is the intended memorable moment: you watch your old intuition lose its grip, and it is a real number, not decoration.

### Continuity

- The opt-in save now holds the compact hand evidence (scene id, title, phase, sure/not sure, one letter per law) and duel totals: nothing typed.
- Welcome back offers a fresh duel every day (new seed, starting from the saved hand model) as well as the one-week retention check.

### Demo mode

- `?demo` now shows a labelled panel: choose a drawing style, skip to the diagnosis and sealed ghost, skip to the duel, or reset this browser.
- Demo sessions show a "Demo session" ribbon on every screen, never save or update a saved result, give no teacher code, and mark the result card "demo, not a real result". Pre-drawn drawings cannot be confused with a learner's.

## Testing actually performed

**Automated** (all run on this branch):

- `npm test`: **33 tests, all pass**. The 11 new tests cover:
  - the hand model reading perfect drawings of all 5 theories in all 10 drawable scenes law by law with 0 wrong calls;
  - the testability rules;
  - under 2% wrong law calls on noisy simulated drawings;
  - a learner who fixed inertia but kept curve memory (while "sure");
  - the save format round trip and junk input;
  - say vs do;
  - coach ambiguity and focus;
  - every generated family (3:2 frame, release inside the picture, more than one story);
  - duel targeting and separation at every level for every ghost;
  - scoring of Newtonian and ghost-like noisy drawings;
  - level changes and calibration;
  - whole simulated duels: a changed learner reaches *mastered* and an unchanged one hits the round limit.
- `npm run validate`: regenerated; headline numbers unchanged from Ghostline 2.

**In the built-in browser** (local server, desktop width unless stated):

- The demo panel.
- A 10-round duel driven by simulated pointer strokes along engine paths: one ghost-like drawing, then Newtonian ones, mixing "sure" and "not sure". It reached *mastered* after 7 rounds and moved through levels 1 → 3.
- The reveal, hints, the scoreboard update and the duel summary (hand panel, calibration grid, round thumbnails).
- The full journey from the demo to the report: hand panel and say vs do with a written explanation (offline rubric).
- A normal, non-demo journey with drawn strokes to the report: result code shown, saving works, and the saved record holds the hand evidence.
- Demo labelling: the ribbon on intro skip, duel, rounds, summary and report; no save button, no code, and nothing written to storage.
- The welcome-back duel from a saved result: it started from the saved hand model, aimed at the law still marked old, and updated the save.
- Keyboard: starting the duel, "Choose a path instead", picking a path and locking in, all with Enter and Tab.
- The duel round and reveal at 375 px, with no horizontal overflow.
- The teacher page still loads.
- The console showed no errors in any of these.

**Bugs found and fixed during this QA:**

- The scoreboard kept stale text after a round.
- The same story could appear in consecutive rounds.
- On phones the canvas shrank after the reveal.
- A legend was duplicated after the reveal.
- Focus stayed on a removed button after locking in.
- Step numbers were wrong when steps were hidden.
- The status labels *Changing* / *Starting to change* were unclear.
- Demo drawings could be saved or sent as a teacher code.

**Not tested:**

- With a screen reader.
- On a real touch device or with a real stylus.
- In the dark theme for the new components.
- With a live Claude API call carrying the new `hand`, `clarity` and `focus` fields. The server code and schema changed but were exercised only through the offline fallback path.
- The demo has not been timed with a real presenter.
- No real learners have used any of it.

## Remaining weaknesses

- **Still no real-student evidence.** Every accuracy number comes from simulated learners. This remains the largest gap for the evaluation criterion.
- **Mastery is short-term.** "The ghost can no longer predict you" means the last few drawings, not lasting change.
- **Generated situations are simple.** Some families look alike (a ledge and a table), and their stories are one line. A teacher has not reviewed them.
- **The teacher dashboard does not see the law-level model.** Result codes still carry theory labels, not per-law statuses.
- **Three laws only.** Misconceptions outside them, such as "heavier things fall faster", are invisible to the hand model.
- **The AI's role is still narrow by design.** A judge looking for "more AI" will not find it. We think that is right for a diagnostic tool, but it is a scoring risk.

## Limitations (unchanged in kind)

- One domain: motion after release.
- The drawing-noise model is assumed, not measured on human hands.
- Saving is per device and per browser.
- The public site is static, so its coach is the offline rubric.

## Estimated scores

These are our estimates, not a prediction of placement. They use the same weights as [JUDGING_READINESS.md](JUDGING_READINESS.md).

| Criterion | Weight | Ghostline 2 | Ghostline 3 | Why it moved |
|---|---:|---:|---:|---|
| Educational problem | 30% | 8.0 | 8.0 | Same problem. Say vs do makes the "can say it, can't do it" gap visible, but the problem itself did not change. |
| Creativity and originality | 25% | 8.5 | 8.8 | A duel against a sealed model of your own misconception, aimed per law, with the ghost visibly fading, is unusual. |
| Solution quality | 25% | 8.0 | 8.6 | Adaptive practice instead of a corridor, a richer learner model, confidence as data, a context-aware coach that handles ambiguity, labelled demo mode, 33 tests. Held back by untested assistive tech and real devices. |
| Evaluation and planning | 20% | 7.0 | 7.2 | Calibration and per-law evidence are now built into the product, but there is still no real-learner data. |
| **Total** | | **7.9** | **about 8.2 / 10** | A realistic range is 75–88 out of 100. A small honest pilot would move evaluation more than any feature. |

## Top 3 future improvements

1. **Run a small, honest pilot.** Five to ten consenting learners (16+, or with guardian consent) should do the journey, one duel and the retention check a week later. Report exactly what happened, including the failures.
2. **Law-level result codes for teachers.** Add the per-law status to the result code (version 2, still no free text) so the dashboard can show "most of the class fixed inertia; curve memory survives".
3. **Accessibility and a hosted coach.** Test with a screen reader and on real touch devices, and deploy the serverless coach with a server-side key so judges see Claude's `clarity` and `focus` live.
