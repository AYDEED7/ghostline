# Idea discovery and selection

## The educational problems we started from

1. **Right answers with wrong models.** Students can recite "an object in motion stays in motion" and still predict that a ball leaving a curved tube keeps curving. In McCloskey, Caramazza & Green (*Science*, 1980), many university students made this prediction, *including some who had taken physics*. Hestenes, Wells & Swackhamer (1992) built the Force Concept Inventory because standard exams missed these beliefs.
2. **Instruction rarely changes these beliefs.** Hake (1998) collected FCI results from about 6,000 students in 62 courses. Traditional lecture courses averaged a normalized gain of about 0.23. Courses with "interactive engagement" averaged about 0.48. Most of what students believe about motion survives a typical course.
3. **Assessment sees outcomes, not the generator.** A wrong answer marked ✗ says nothing about *which* coherent theory produced it, so feedback targets the answer, not the theory.
4. **Learners cannot report their own intuitive theories.** These beliefs are implicit. Asking "what do you believe?" brings out the textbook sentence, not the theory the student actually uses to predict.
5. **"Learning happened" is measured by scores, not by changes in the model.** No common tool shows a learner that *the way they think* has changed.

## 15 concepts, scored

Scoring: Educational significance /25 · Originality /25 · Prototype feasibility in 20 days /20 · Demonstrability /15 · Evaluation potential /15.

| # | Concept | One-line mechanism | Sig | Orig | Feas | Demo | Eval | **Total** | Main weakness |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Ghostline**: predict the learner's mistake | Learner draws predicted motion paths. Bayesian inference over *executable* intuitive-physics theories. The system **seals a prediction of the learner's next drawing**, reveals it, then has the learner rebuild the physics rules. A transfer test checks whether the old model can still predict them. | 24 | 23 | 16 | 15 | 14 | **92** | One domain (motion). Overlaps in spirit with "misconception worlds" (see research) |
| 2 | Misconception World (enter the world where you're right) | Turn a stated misconception into a simulated world | 22 | 9 | 15 | 13 | 8 | 67 | WrongWorlds and CounterWorlds already did this in 2026 |
| 3 | Prerequisite archaeology | An error triggers adaptive probing down a prerequisite graph to the deepest broken node | 22 | 12 | 14 | 9 | 13 | 70 | ALEKS / knowledge-space theory already do this; hard to demo |
| 4 | Teach-the-confused-AI (protégé) | Learner teaches an agent with a seeded misconception | 18 | 8 | 17 | 11 | 9 | 63 | Crowded (Betty's Brain, many hackathon clones); chat-shaped |
| 5 | Confusion-is-normal meter | Shows peers' anonymized confusion curves at the same point, to normalize struggle | 17 | 15 | 16 | 9 | 8 | 65 | Needs many users; hard to show impact solo |
| 6 | Explanation compressor | Learner must explain an idea in N words; AI scores which concepts survive | 15 | 13 | 18 | 10 | 10 | 66 | Measures writing more than understanding |
| 7 | Proof-step forensic | Students' algebra steps are scanned for the *rule* they applied (e.g. distributing the square over a sum) | 21 | 15 | 12 | 12 | 13 | 73 | Handwriting/OCR risk; Eedi/Kaggle MAP already map maths misconceptions |
| 8 | Concept-map diff | Learner builds a concept map; AI diffs it against an expert map | 18 | 9 | 17 | 10 | 11 | 65 | Many concept-map tools (GapMap, Clarylight) |
| 9 | Transfer-gym | Same deep structure in 10 surface disguises; tracks whether the learner recognizes structure | 20 | 15 | 16 | 10 | 14 | 75 | Content-heavy; low "wow" |
| 10 | Socratic adversary | AI argues the misconception persuasively; learner must refute it with evidence | 16 | 13 | 18 | 11 | 8 | 66 | Chat-based; risk of reinforcing the misconception |
| 11 | Code mental-model tracer | Learners predict variable states in code; infer which notional machine they hold (e.g. "assignment links variables") | 22 | 18 | 15 | 12 | 14 | 81 | Strong runner-up. Less visual drama than physics; narrower audience |
| 12 | Fraction intuition lab | Infer whole-number bias from where learners place fractions on a number line | 21 | 16 | 17 | 11 | 13 | 78 | Very similar engine to #1 but a smaller "wow" |
| 13 | Historical-thinker mirror | "Your reasoning matches Aristotle, 4th c. BC." Maps learner answers to historical theories | 16 | 17 | 15 | 12 | 9 | 69 | Fun but shallow unless backed by inference. **Folded into #1** as a framing device |
| 14 | Productive-struggle coach | Detects frustration from interaction timing; adjusts hint level | 18 | 10 | 14 | 8 | 9 | 59 | Emotion inference is unreliable; privacy concerns for minors |
| 15 | Lab-video predictor | Learner predicts frames of real experiment videos before playback | 19 | 14 | 13 | 13 | 11 | 70 | Video sourcing; diagnosis is weaker than with executable models |
| 16 | Circuit intuition (current "used up") | Infer "current is consumed" from predicted bulb brightness | 21 | 15 | 15 | 11 | 13 | 75 | Good second domain for Ghostline later |

## Selection: Ghostline (92/100)

**What it can do that existing tools fundamentally cannot.** It builds an *executable model of the learner's intuition* from what they draw, not from what they say. It then proves the model is real by **predicting their next answer before they give it**. Quizzes see answers. Tutors see sentences. Ghostline sees the theory that produces them.

**New capability.** Conceptual change is measured by *the ghost's failure*. After the lesson, the ghost still runs the learner's old theory. If it can no longer predict the learner, their mind has moved. This is a behavioural measure of conceptual change that needs no extra test.

**Educational assumption it challenges.** That a wrong answer is noise to correct. Ghostline treats it as evidence of a coherent, *historically famous* theory: 14th-century impetus, Aristotle's "motion needs a mover", the "centrifugal fling". A coherent theory is replaced by being out-predicted, not by being told it is wrong (Posner et al., 1982: dissatisfaction, then an intelligible and plausible alternative).

**Why learners would want to use it.** Being predicted is unsettling and fun. Beating your own ghost is a clear goal. Finding out your intuition matches Jean Buridan's is a story you want to tell.

**Why a judge remembers it.** The ghost reveal: the judge draws a curve, and a sealed dotted line appears almost exactly on top of it, drawn *before* they touched the screen.

**How it differs from the research comparisons.** WrongWorlds and CounterWorlds start from a belief the learner *types*, and the LLM generates or interprets the world. Ghostline starts from *drawn behaviour*. Its theories are hand-built physics laws with real numerical integration. Its claim, "we can predict you", can be falsified live, so it is testable. Its evaluation is built in.

**Is it "ChatGPT for education"?** No. The core runs with no language model at all. The LLM has one bounded job: reading the learner's written explanation and returning structured feedback. Deterministic code keeps authority over diagnosis.

### Runner-up kept for the roadmap
#11 (code mental-model tracer) and #16 (circuits) use **the same engine**: executable candidate theories, likelihood from learner predictions, and a sealed ghost prediction. That makes Ghostline a *platform mechanism*, not a single lesson, and gives the "beyond the hackathon" story.
