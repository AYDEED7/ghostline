# Ghostline

**We'll predict your mistake before you make it.**

Ghostline is a 6-minute web experience for learners aged 13 and up. They draw how a few objects move: a puck leaving a curved tube, a ball rolling off a table, a crate dropped from a plane. Ghostline works out which *intuitive theory of motion* their hand is running. It then **seals a prediction of their next drawing** before they make it and reveals that it was right. Next the learner rebuilds the laws of motion in an "engine room" until their world matches reality. Then three new situations test whether the old theory, the "ghost", can still predict them.

Ghostline 3 adds a **law-level learner model** ("what your hand knows") and the **Ghost Duel**: generated situations that the ghost predicts in advance, aimed at whichever law the learner's hand still gets wrong, until the ghost can no longer predict them.

A week later the learner can come back for a **retention check**: three more unseen situations, no feedback until the end, scored against the ghost they started with. Teachers get a **class dashboard** built from anonymous result codes, and learners can download a **result card** image.

The question is not whether the learner can recite Newton's first law. It is **whether their hand still draws like Aristotle.**

- [What it does](#the-journey)
- [Run it](#run-it)
- [How it works](#how-it-works)
- [Where AI is (and is not) used](#where-ai-is-and-is-not-used)
- [Testing and validation](#testing-and-validation)
- [Privacy](#privacy)
- [Limitations](#limitations)
- Docs: [research](docs/HACKATHON_WINNER_RESEARCH.md) · [ideation](docs/IDEATION.md) · [evaluation](docs/EVALUATION.md) · [validation results](docs/VALIDATION_RESULTS.md) · [submission](SUBMISSION.md) · [judging readiness](JUDGING_READINESS.md)

## The journey

| Step | What the learner does | What Ghostline does |
|---|---|---|
| **Predict** | Draws 3 paths with mouse, finger or stylus (or picks one of 5 paths A–E, for accessibility) | Records each stroke in world coordinates |
| **Diagnose** | Sees their drawings next to the best-fitting theory, simulated | Bayesian inference over 5 executable theories. If the drawings disagree, it **abstains** and asks one extra probe |
| **Ghost** | Draws a 4th situation | A prediction of that drawing was computed and **sealed** (hash shown) before the screen appeared. It is revealed with a match score and the seal is verified |
| **Reality** | Watches all drawings replayed against strobe-photo reality | Shows a consequence: *if your theory ran the universe, the Moon would hit Earth in about N days* (or a hammer-thrower's hammer lands in the crowd) |
| **Rebuild** | Flips 3 law switches (inertia, curve memory, outward fling) | Re-simulates 4 scenes live until all match reality, then asks for a 1–2 sentence explanation and gives feedback |
| **Transfer** | Draws 3 new "twin" situations | Checks each drawing: is it closer to reality or to the old ghost? |
| **Report** | Sees "You escaped your old ghost in k of m situations" | Before/after posteriors, transfer figures, **what your hand knows** per law, **say vs do** (does the explanation match the drawings?), explanation summary, honest limits. Offers three optional next steps: save for a retention check, download a result card, copy a result code for a teacher |
| **Duel** | Draws newly generated situations and locks each one in as "I'm sure" or "not sure" | Picks the law the hand gets wrong most, generates a situation where the ghost and reality draw clearly different paths, seals the ghost's prediction, scores the drawing, gives a hint after a miss, and makes situations subtler after two wins in a row. It ends when the hand is Newtonian on every law the ghost gets wrong (or after 10 rounds), with a sure/not-sure calibration grid |
| **Coming back** | Opens Ghostline on the same device | Offers a fresh duel (new situations every day, starting from the saved hand model) or, after about a week, the retention check: 3 unseen situations compared with the saved start and end of the session |

**For teachers** (`teacher.html`): create a class link, collect the result codes students paste into the usual class form, and paste them all into the dashboard. It shows each student's before → after diagnosis, a transition matrix, escape rates per situation, which ideas appeared in explanations, retention results, and teaching ideas for the most common misconception. It can export CSV. A **simulated class** button fills it with made-up learners, clearly labelled, to show what it does.

## Run it

Requires Node.js 18 or newer. There is no build step and no runtime dependencies.

```powershell
npm start
```

Then open http://localhost:5173. Without an API key, explanation feedback comes from an offline rubric, and everything else works the same.

**Optional: turn on the Claude explanation coach.** Install the SDK (an optional dependency) and give the server a key. The key is read only by the server and never sent to the browser.

```powershell
npm install
```

```powershell
$env:ANTHROPIC_API_KEY = "<your key>"; npm start
```

`GET /api/coach` reports whether the AI coach is active. The model defaults to `claude-opus-5-5`; override it with `GHOSTLINE_MODEL`.

**Demo mode.** `http://localhost:5173/?demo` (or `?demo=impetus`, `newton`, `aristotle`, `curve`, `centrifugal`) shows a labelled demo panel on the start screen: pick a drawing style, skip to the diagnosis and sealed ghost, skip straight to the Ghost Duel, or reset this browser's saved Ghostline data. Skipping pre-fills the three probe drawings with the chosen theory. From then on every screen carries a "Demo session" ribbon, and a demo session never saves a result on the device, never updates an existing saved result, and gives no teacher code (the result card is marked "demo, not a real result"). It is designed so a presenter can show diagnosis → sealed ghost → one duel round in under two minutes (two clicks to the ghost round, one drawing, then the duel); this has not been timed with a real presenter.

**More demo shortcuts.** `/?class=9B` tags results with a class label (letters, digits and dashes only). `/?days=8` pretends the saved result is 8 days old so the retention check can be shown without waiting. `/teacher.html` is the dashboard.

**Live version.** https://aydeed7.github.io/ghostline/ is served by GitHub Pages straight from `main`. Because Pages is static, the explanation coach there uses the offline rubric.

**Deploying with the Claude coach.** `api/coach.js` is a Vercel-style serverless function with the same contract as the local server, and the rest is static files. Set `ANTHROPIC_API_KEY` as a server-side environment variable on the host. This path has **not been verified** yet.

## How it works

```
index.html, css/app.css
js/
  physics.js     5 theories = combinations of 3 laws; one simulator runs them all
  scenarios.js   13 scenes (3 probes, 1 backup, 1 ghost round, 3 transfer twins, 3 retention twins, 2 consequences)
  inference.js   stroke resampling, chamfer distance, Bayesian posterior, abstention rules
  render.js      canvas stage: graph paper, drawing, ghost/reality/strobe layers, animation
  app.js         the journey (screens, state, report, duel, retention check, save, result code, demo panel)
  handmodel.js   law-level learner model: per-drawing law evidence, status per law, say vs do, compact save format
  generator.js   procedural situations (tube, track, wheel, sling seen from above; ledge, table, carrier seen from the side)
  duel.js        Ghost Duel: law targeting, difficulty levels, scoring, ghost strength, end conditions, calibration
  views.js       shared HTML for the hand panel, say vs do, scoreboard and hints
  scoring.js     ghost-round and escape scoring shared by app, dashboard and tests
  classdata.js   result codes (encode, decode, checksum), paste parsing, class summary, CSV
  card.js        1200×630 result card image
  teacher.js     teacher dashboard and simulated class
  synthetic.js   simulated learners (validation, tests and the simulated class)
  coach.js       client: POST /api/coach with timeout, falls back to coach-rubric.js
  coach-rubric.js offline rubric + output validator (shared by client and server)
lib/coach.js     server-side Claude call (structured JSON output, fallbacks)
server.js        zero-dependency Node server: static whitelist + /api/coach, rate limit, body cap
api/coach.js     the same endpoint as a serverless function
scripts/         validation report generator
tests/           node --test suite
```

**Executable intuitive theories.** Each theory is a real simulation, not a label. Velocity is split into the motion the object was given (which a theory may fade, stop, bend or fling) and the velocity gravity adds (the same in every theory).

| Theory | Inertia | Curve memory | Outward fling | Roots |
|---|---|---|---|---|
| Newton's inertia | keeps | no | no | Newton (1687) |
| Fading impetus | fades | yes | no | Medieval impetus theory; McCloskey (1983) |
| Motion needs a mover | stops | no | no | Aristotle |
| Curve memory | keeps | yes | no | McCloskey, Caramazza & Green (1980) |
| The outward fling | keeps | no | yes | Everyday "centrifugal force" talk |

**Inference.** Strokes are resampled to 64 points by arc length. A symmetric chamfer distance to each theory's path, normalised by scene size, gives a Gaussian likelihood. These are combined with a uniform prior. A diagnosis is *confident* only when the top posterior is ≥ 0.7, that theory is the best or near-best fit on ≥ 75% of drawings, and the mean fit is good. Otherwise Ghostline asks one extra probe instead of guessing.

**Escapes count only where escaping is possible.** In some situations an old theory draws the same path as reality: curve memory and the outward fling both predict Newton's path off a table. Such a situation cannot show whether the learner escaped, so it is marked "ghost = reality here" and left out of the count. A learner holding curve memory is therefore scored on 1 transfer situation, and a learner holding fading impetus on all 3.

**What your hand knows.** A theory label hides which part of it a learner has fixed. For each drawing, Ghostline compares the stroke with the paths of all 12 combinations of the three laws and asks, law by law, whether the best path with the Newtonian setting fits clearly better (by at least 0.01) than the best with the old setting. A law is only judged where the situation can show it: inertia only in side views with gravity, curve memory and outward fling only where the old and Newtonian settings draw paths at least 0.02 apart. The last 3 relevant drawings give each law a status: *Newtonian*, *Newtonian so far*, *Mixed*, *Old idea still there* or *Not tested yet*, and drawings that were wrong while locked in as "I'm sure" are flagged. On perfect simulated drawings of all 5 theories in all 10 drawable scenes this made 0 wrong law calls; with typical simulated noise the test suite requires under 2% wrong calls.

**The Ghost Duel.** Each round targets one law the ghost gets wrong, weighted toward laws the hand still gets wrong (and toward ones wrong while "sure"). The generator tries up to 36 seeded situations from the families that can test that law and keeps one whose ghost-vs-reality separation fits the level: *Clear* (≥ 0.07), *Subtle* (0.045–0.07) or *Fine* (0.026–0.045), never repeating a story from the last 3 rounds. A drawing wins when it is closer to reality than to the ghost (for a Newtonian ghost, when Newton is the closest theory). Two wins in a row at a level move up; a miss moves down and shows a hint, which gets more direct the second time. The scoreboard's ghost fades as its hit rate over the last 4 rounds drops. The duel ends as *mastered* after at least 3 rounds when every targeted law is Newtonian and the last two rounds were won, or after 10 rounds.

**Result codes.** A code like `GL1-…-3F2A` is compact JSON (diagnoses, posteriors, escapes, match scores, explanation verdict and concept flags, class label, date) in URL-safe base64 with a 16-bit checksum that catches most typos. It contains no name, no drawing and none of the learner's text. Decoding checks every field against a whitelist.

**The seal.** The ghost's predicted path is hashed (FNV-1a) and the hash is shown before the learner draws. After the reveal, the hash is recomputed from the displayed path and shown as verified. It is a demonstration of honesty, not cryptographic security.

## Where AI is (and is not) used

The diagnosis, ghost prediction, rebuild and transfer scoring are **deterministic code**. The same drawings always give the same result, and every number can be traced to a simulation.

Claude is used in one place: reading the learner's written explanation. `lib/coach.js` sends only that text (capped at 600 characters), the diagnosed theory's name and, when known, one status word per law from the drawings (for example `curve: old`), never the drawings themselves. It asks for structured JSON: which of 4 key concepts are present, which misconceptions appear (each with a quote that must occur **verbatim** in the learner's text, or it is dropped), a verdict, one sentence of feedback, one Socratic question, whether the explanation is clear enough to judge (`clarity`) and which law the question is about (`focus`). The question is aimed at a law the drawings still get wrong, but the model is told never to tell the learner what their drawings show. A vague explanation is marked *ambiguous* rather than wrong, and the say-vs-do table then shows "unclear" instead of guessing. The system prompt tells the model to treat the learner's text as data, not instructions. If the key is missing, the request fails, times out (25 s), is refused or returns invalid output, the offline rubric answers instead. The UI always says which one answered.

This project was built with the help of Claude Code (an AI coding assistant).

## Testing and validation

```powershell
npm test
```

There are 33 unit tests. The 11 added in Ghostline 3 cover the hand model (perfect drawings of every theory read correctly law by law, testability rules, noisy drawings under 2% wrong calls, a learner who fixed one law but not another, the save format round trip and junk input), say vs do, the coach's ambiguity and focus, generated situations (valid, 3:2, release inside the picture, more than one story per family), the duel (targeting, separation ≥ 0.026 at every level, scoring of Newtonian and ghost drawings, level changes, calibration) and whole simulated duels (a changed learner reaches mastery, an unchanged one hits the round limit). The earlier tests cover theory behaviour, inference on perfect, contradictory and scribbled drawings, stroke anchoring, the orbit consequence, the rubric, the retention scenes (every pair of theories separable; noisy simulated drawings diagnosed correctly), escape scoring, result-code round trips, typo detection and rejection of hand-made codes, paste parsing and the class summary. All pass.

```powershell
npm run validate
```

This regenerates [docs/VALIDATION_RESULTS.md](docs/VALIDATION_RESULTS.md): seeded simulated learners at three noise levels, learners whose parameters differ from the engine's, and inconsistent learners. Headline results (**simulated, not students**): 100% top-1 accuracy at typical noise, 99.5% when sloppy, 100% accuracy whenever the engine says it is confident, and 42% confident on random-theory learners (it mostly abstains).

The retention check, the save/forget flow, the result card and the teacher dashboard (real and simulated codes, duplicates, a damaged code, clearing) were also checked in the browser, desktop and 375 px. The full journey was checked by hand in a desktop browser (dark and light themes) and at a 375 px phone width, with no console errors. For Ghostline 3 the demo panel, a 10-round duel driven by simulated pointer strokes (one ghost-like drawing, then Newtonian ones), the duel summary, the full journey to the report with the hand panel and say vs do, the welcome-back duel from a saved result, the "choose a path" alternative and the lock-in buttons by keyboard, the duel at 375 px and the teacher page were checked in the built-in browser with no console errors. Screen-reader and real touch-device testing have not been done yet.

## Privacy

Users may be minors, so Ghostline collects as little as possible:

- No accounts, names, cookies, analytics or tracking. Diagnosis runs entirely in the browser.
- Drawings never leave the device.
- The optional explanation is the only learner text sent to the server, and only when the learner asks for feedback. With it go the diagnosed theory's name and one status word per law, never drawings. It is not stored or logged, and the UI asks for no personal details.
- The API key stays on the server. The server serves only a whitelist of static files, caps request bodies at 4 KB and rate-limits the coach endpoint to 20 requests per minute per IP.
- The report's session record and the result code have no free text and no identifiers. Sharing a code is a manual copy action by the learner.
- Saving is opt-in. The saved record holds the diagnoses, per-drawing law verdicts (scene id, title, phase, sure/not sure, one letter per law) and duel totals, nothing typed. It is stored only in that browser's localStorage, can be undone straight away, and "Forget my saved result" removes it.
- The teacher dashboard runs in the teacher's browser. Pasted codes are kept in that browser's localStorage only and "Remove all codes" deletes them. Class labels are reduced to letters, digits and dashes, and the page tells teachers never to use a student's name.

## Limitations

- **One domain.** Only motion after release (inertia, projectile, curvilinear) for now. The method (executable misconceptions, sealed prediction, escape test) is general, but the other domains are not built.
- **No real-student data yet.** Validation uses simulated learners. Whether learning happens, and whether it lasts, is untested. See [docs/EVALUATION.md](docs/EVALUATION.md) for the planned pilot.
- **Five theories are not every theory.** Learners with mixed or other ideas get an abstention, not a diagnosis.
- **Drawing noise model** is our assumption, not measured from human hands.
- **The simulated class is not evidence.** Its learning rates are numbers we chose to exercise the dashboard.
- **The hand model has only three laws.** Ideas outside them (for example "heavier things fall faster") are not represented.
- **Generated situations are checked by the engine, not by teachers.** Their stories and pictures are simple and some families look alike.
- **Mastery in the duel is short-term.** "The ghost can no longer predict you" means a few recent drawings, not lasting change; that is what the retention check is for.
- **Retention is a single check** on one device. It cannot tell forgetting apart from a bad day, and a learner on a shared or cleared browser loses their saved result.

## License

MIT
