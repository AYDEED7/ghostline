# Judging readiness: Ghostline at ConstructEd 2026

This is a self-assessment against the official criteria, written to be useful rather than flattering. Scores are our estimate of where a careful judge would land. We have not seen the competing entries, so this is not a prediction of placement.

## Estimated score

| Criterion | Weight | Estimate (out of 10) | Weighted | Why |
|---|---:|---:|---:|---|
| Educational problem | 30% | 8.0 | 2.40 | A well-documented, persistent problem (intuitive physics: McCloskey et al. 1980; FCI, Hestenes et al. 1992; Hake 1998) that standard teaching and most tutors miss: they check the stated answer, not the theory underneath. It is narrow (one topic in mechanics), but it is the gateway topic. |
| Creativity and originality | 25% | 8.5 | 2.13 | Executable misconceptions, a sealed falsifiable prediction of the learner, and learning measured as "the ghost stops predicting you". These are unusual among the projects we researched. Related "wrong-physics world" projects exist; we show the difference (behaviour-inferred, predictive, measured) instead of ignoring them. |
| Solution quality | 25% | 8.0 | 2.00 | A complete 7-step journey that works end to end, plus an opt-in one-week retention check, a downloadable result card and a privacy-first teacher dashboard (anonymous result codes, no accounts, no database). It is deterministic and explainable, has 33 passing tests, adds a law-level learner model and an adaptive Ghost Duel on generated situations (Ghostline 3; see GHOSTLINE_3_ASSESSMENT.md), keeps the AI narrow with a rubric fallback, works offline, offers an accessible alternative to drawing, and supports light/dark themes and phone width with no console errors. It is live on GitHub Pages. It loses points because the public version runs the offline rubric rather than Claude, and for no screen-reader or real-touch testing, and one domain. |
| Evaluation and planning | 20% | 7.0 | 1.40 | A strong instrument-validation story (seeded synthetic learners, a confusion matrix, an abstention test that caught and fixed a real flaw). The evaluation instruments are built into the product: pre/post on isomorphic scenes, a one-week retention check on unseen scenes, and a class dashboard with CSV export. There is also a concrete randomised pilot with a delayed retest and a consent plan. But **zero real-student data**, and judges weight evidence of learning. |
| **Total** | | | **7.9 / 10 (about 79/100)** | A realistic range is 72–86 depending on how much the judges value the mechanism vs. real-world evidence. |

## Thinking like a judge

| Question | Honest answer |
|---|---|
| Does it solve a significant educational problem? | Yes, and the write-up grounds it in published research rather than assertion. |
| Is it genuinely original? | The combination (diagnose from drawing → sealed prediction → rebuild laws → escape test) is not something we found elsewhere. Individual parts (concept inventories, simulations, misconception worlds) exist. |
| Can the mechanism be understood in seconds? | "We'll predict your mistake before you make it": yes, and the intro animation shows it without words. |
| Does the prototype prove the promise? | In a live demo, yes: the ghost visibly lands on the presenter's line. With real students, unproven. |
| Is the methodology thoughtful? | Yes: it measures behaviour, not engagement; isomorphic pre/post; abstains when unsure. |
| Is there credible evaluation? | Credible *validation of the instrument*, and the tools to run a real evaluation (retention check, class dashboard) are built. No evaluation of *learning* yet. |
| Is the UX polished? | Consistent visual language (strobe photo on graph paper), clear legend colours, responsive. Not yet tested by teenagers. |
| Is the demo memorable? | The seal-and-reveal moment and "the Moon hits Earth in about a week" are designed to be. |

## The three biggest weaknesses, and what to do before the deadline (Dec 29)

### 1. No real learners yet

This is the weakest criterion and the easiest place for a judge to discount the project.

*Already addressed:* the app and all documents say plainly that results are simulated. The evaluation plan is concrete. The instrument was stress-tested, including the abstention fix.

*Still worth doing before submitting:* run 5–10 short **informal** sessions with classmates or friends **aged 16 or older, or with a parent or guardian's consent**. No personal data is needed: share a class link from `teacher.html`, have each person paste their result code into a form, and paste the codes into the dashboard (remove the simulated class first). Ask them to come back a week later for the retention check. Report exactly what happened (for example, "the ghost matched 6 of 9 people within X%; 4 of 6 non-Newtonian drawers escaped in ≥ 2 of 3 scenes"), including failures, and label it as a pilot with no control group. Even a small, honest sample changes this criterion more than any feature would.

### 2. The live version doesn't show the AI coach

*Done:* the code is public at https://github.com/AYDEED7/ghostline and the app is live at https://aydeed7.github.io/ghostline/. A full journey was completed on the live site.

*Still to do:* GitHub Pages is static, so judges see the offline rubric, not Claude, when they explain their reasoning. To show the AI coach live, deploy the same repository to a host that runs `api/coach.js` (for example Vercel, importing the GitHub repo) and set `ANTHROPIC_API_KEY` as a server-side environment variable. Then check that `/api/coach` returns `"ai": true` and that the feedback says it came from Claude. Also try one journey on a real phone.

### 3. One domain, and a small AI role

A judge may ask: "Is this just one physics lesson?" or "Where is the AI?"

*Already addressed:* the write-up explains that the narrow AI role is a design choice. Every diagnostic number is traceable, and Claude does only what it is good at: reading student language and quoting evidence verbatim. The method is general (any domain where intuitive theories can be simulated), and the roadmap names the next ones (circuits, how code executes).

*Could still do:* add a short "how a teacher would add a new misconception" note showing that a new theory is one entry with three law values and a new scene is one object. This turns "one lesson" into "a platform with one lesson built".

## Smaller risks

- **The drawing-noise model is assumed.** Real strokes on phones may be noisier than our "sloppy" setting. Abstention limits the harm: the engine asks for another probe instead of mislabelling.
- **Five theories aren't exhaustive.** Students outside them get "your drawings don't follow one theory", which is honest but less satisfying.
- **Not yet checked with a screen reader.** The choose-a-path alternative and ARIA labels exist but have not been tested with assistive technology.
- **The simulated class could be mistaken for data.** It is labelled in a banner on the dashboard and in every document. Never show a screenshot of it without that banner.
- **Eligibility.** ConstructEd is for students aged 13 and up. Confirm that the submitting team meets the rules on the Devpost page before entering.
