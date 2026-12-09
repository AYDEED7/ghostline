# Devpost submission draft: ConstructEd 2026

## Project name

**Ghostline**

## Elevator pitch (181 / 200 characters)

> Draw how objects move. Ghostline infers the hidden theory of motion in your hand, seals a prediction of your next mistake, then helps you rebuild physics until the prediction fails.

## About the project

### The problem that inspired it

Ask a class what happens when a ball shoots out of a curved tube, and many students draw it *still curving*. That isn't a random slip. In 1980, McCloskey, Caramazza and Green showed in *Science* that university students did exactly this, and later work found students reasoning like medieval "impetus" theorists: a push puts a store of motion into an object, and it slowly runs out.

These intuitive theories survive teaching. Hestenes, Wells and Swackhamer built the Force Concept Inventory (1992) because students who could solve textbook problems still chose Aristotelian answers on simple conceptual questions. Hake's survey of 62 physics courses (1998) found that traditional lecture courses produced much smaller conceptual gains than interactive-engagement courses. Students learn to *say* "an object in motion stays in motion" while their intuition keeps running the old theory.

### Why it matters

Mechanics is the gateway to physics and engineering, and misconceptions here compound. Most tools, AI tutors included, check whether you can *state* the right idea. They rarely find out which wrong idea you actually hold, and they almost never test whether it is gone. A student can pass a quiz with the ghost still in their head.

### The solution

Ghostline doesn't ask what you believe. It watches what you **draw**, then:

1. **diagnoses** which of five historical theories of motion your hand is running,
2. **predicts you**, sealing its prediction of your next drawing before you make it,
3. lets you **rebuild** the laws of motion until your world matches reality, and
4. **tests whether the ghost can still predict you** in three new situations.

The headline result is behavioural, not a score: *"You escaped your old ghost in 2 of 3 new situations."*

### How it works

You draw three paths with a finger, stylus or mouse: a puck leaving a spiral tube (seen from above), a ball rolling off a table, a crate dropped from a plane. Each of five theories (Newton, fading impetus, "motion needs a mover", curve memory, the outward fling) is an actual physics simulation built from three law switches. Ghostline compares your strokes to every theory's simulated path and uses Bayesian inference to find which one you run on. If your drawings contradict each other, it says so and asks one more question instead of guessing.

Then the ghost round. Before the fourth screen even appears, Ghostline computes how *you* will draw a ball whose string snaps, and shows a sealed fingerprint of that prediction. You draw, the ghost is revealed, usually almost on top of your line, and the seal is verified. Then reality plays as a strobe photograph, followed by the consequence: *if fading impetus ran the universe, the Moon would hit Earth in about a week.*

In the engine room you flip the laws (inertia: keep / fade / stop; curve memory; outward fling) and watch four scenes re-simulate until they match reality. You explain the idea in a sentence or two and get feedback. Finally, three "twin" situations with new objects and the same physics check whether your hand has changed.

Learning that vanishes by next week isn't much use, so the report offers three optional next steps. **Save for a retention check:** a week later, on the same device, you draw three more unseen situations with no feedback, and Ghostline tells you whether the change held. **Download a result card** to keep or share. **Copy a result code** for your teacher: a short anonymous string with your diagnoses and scores, no name and none of your text. On the **teacher dashboard**, a teacher creates a class link, pastes the class's codes, and sees which theory the class started on, where each student went, which situations still trip them up, what their explanations contained, how much lasted a week later, and classroom ideas aimed at the most common misconception. Everything stays in the browser. There is no account and no database.

### What makes it original

- **Misconceptions are executable.** Each wrong theory is a running simulation, so it can make predictions, not just appear as a label in a rubric.
- **Prediction as proof.** The sealed ghost turns the diagnosis into a falsifiable claim the learner checks themselves. It is also the "wait, how did it know?" moment that makes the problem personal.
- **Learning measured as the ghost's failure.** The outcome is whether the old theory can still predict new behaviour, not quiz points, time on task or messages sent.
- **Retention measured the same way.** A week later the same ghost is tested on new situations. Did the change last, or did the old theory come back?
- **Honest abstention.** The engine refuses to diagnose inconsistent drawings. Most tutoring tools never say "I'm not sure".

"Predict, then watch the simulation" is a well-known teaching move, and other hackathon projects use it well. Sketch Lab animates a student's hand-drawn setup after they predict. CounterWorlds and WrongWorlds let students explore a world running on their stated misconception. PreSense compares a prediction with a simulated outcome. In all of these, **the learner predicts the world**. In Ghostline, **the system predicts the learner**. The learner's theory is inferred from their own free-hand drawings, not from what they say they believe. The prediction is sealed before they draw, so anyone can check it. Learning is measured by whether that prediction stops coming true on new situations.

### How it was built

Plain HTML, CSS and JavaScript modules with no framework and no build step, drawn on canvas in the style of a strobe photograph on graph paper. A single simulator runs all five theories by splitting velocity into the motion an object was given (which a theory may fade, stop, bend or fling) and the velocity gravity adds. Inference resamples strokes by arc length and uses a chamfer distance, a Gaussian likelihood and a posterior over theories, with abstention rules. A zero-dependency Node server serves the app and one endpoint, `/api/coach`, where Claude reads the learner's written explanation and returns structured JSON. The deterministic engine owns the diagnosis. The AI's job is narrow: tag concepts and misconceptions with **verbatim** evidence quotes (invented quotes are dropped), give one line of feedback, and ask one Socratic question. With no API key, or if anything fails, an offline rubric answers instead and the UI says which one did.

### Technologies

JavaScript (ES modules), HTML5 Canvas, CSS (light and dark themes via `light-dark()`), Node.js, the Anthropic Claude API (`@anthropic-ai/sdk`, structured JSON output), the Node test runner, IBM Plex fonts.

### Challenges

- **Making theories distinguishable.** A diagnosis is only possible if every pair of theories draws a different path in at least one probe. Newton, curve memory and the outward fling draw *identical* paths off a table or out of a plane, so only the top-down tube can tell them apart. Fading impetus and "motion needs a mover" are close everywhere. Choosing three probes (top view, side view, moving carrier) that separate every pair, and measuring that separation in code, shaped the whole design. The closest pair is also where the engine's rare errors happen.
- **Overconfidence.** Our first engine confidently diagnosed 81% of *simulated learners whose every drawing followed a different random theory*. That is a dangerous failure in a teaching tool. We added consistency and fit checks, and it now commits on 42% of those learners and abstains on the rest.
- **The Moon test.** Our orbit consequence initially let the impetus Moon swing past Earth instead of hitting it. Fixing the collision radius and writing a test for it taught us to test the story as well as the code.
- **Counting escapes honestly.** Our first transfer score counted a curve-memory learner as having "escaped" in a side-view scene where curve memory and Newton draw exactly the same path. We now count escapes only where the old theory and reality disagree, and the report shows the other scenes as "ghost = reality here".
- **Keeping AI in its lane.** It is tempting to let a language model "diagnose" students. We kept every diagnostic number deterministic and traceable, and gave Claude only the job it is good at: reading a sentence of student language.

### How it was evaluated

We have **not yet tested Ghostline with students**, and we say so in the app. What we have done:

- **Synthetic-learner validation** (`npm run validate`, seeded and reproducible): simulated learners draw one theory's path with hand wobble, rotation and length errors. At typical noise the engine identifies the right theory for 100% of 1,000 simulated learners, and 99.5% at sloppy noise. It is 100% accurate whenever it says it is confident. The sealed ghost predicts the next drawing 99.6% of the time (89.9% when sloppy). With theory parameters up to 2× different from the engine's, accuracy is 95.5%.
- **22 automated tests** and a full manual walk-through on desktop (light and dark) and phone width, including the retention check and the teacher dashboard.
- **A built-in evaluation module:** pre/post posteriors on conceptually equivalent scenes, ghost escape per transfer scene, an opt-in one-week retention check on three further unseen scenes, and anonymous result codes that a teacher dashboard aggregates per class (with CSV export).
- **A planned classroom pilot**, randomised against a "show the correct animation" control, with a paper pre/post test in the style of concept inventories and a one-week delayed retest (see `docs/EVALUATION.md`).

### What we learned

Diagnosing a misconception and *proving* you diagnosed it are different things. The sealed prediction forced us to make the engine good enough to bet on, and the abstention test showed it was betting too often. We also learned that the most convincing feedback isn't an explanation. It is seeing your own line lying on top of a 14th-century theory.

### Limitations

- Only one domain so far (motion after release).
- No real-student data. The noise model for drawing is our assumption.
- Five theories don't cover every student. Mixed ideas get an abstention, not a diagnosis.
- One short session. The one-week retention check is built but has not been run with students. It is a single check on one device.
- The dashboard's "simulated class" uses learning rates we made up, to show what the dashboard does. It is labelled as such and is not evidence.

### What's next

1. Run the pilot with two or three classes, with consent, and publish whatever we find.
2. Calibrate the drawing-noise model on real strokes (phone vs mouse).
3. Apply the same method to other domains where intuitive theories are executable: electric circuits ("current gets used up"), and how beginner programmers think code runs.
4. Test the teacher dashboard with teachers, and let them add their own scenes (a new theory is one entry with three law values; a new scene is one object).

## Built with

`javascript` · `html5` · `canvas` · `css3` · `node.js` · `anthropic` · `claude` · `claude-api` · `bayesian-inference` · `physics-simulation`

## Try it out

- **Live prototype:** https://aydeed7.github.io/ghostline/ (no login. It runs on GitHub Pages, a static host, so explanation feedback comes from the built-in offline rubric. The Claude coach needs the Node server or a serverless host with an API key. See the README.)
- **Source code:** https://github.com/AYDEED7/ghostline

Both links were checked by completing a full journey on the live site.

## Demonstration video script (about 2:40)

**[0:00–0:15] Hook.** *Screen: the intro canvas loops: a blue hand-drawn line, then a dashed magenta ghost landing on it, then orange strobe dots going somewhere else.*
> "In about two minutes, this app is going to predict a mistake I haven't made yet, and prove it predicted it before I made it."

**[0:15–0:40] Problem.** *Screen: the spiral tube drawing screen, empty.*
> "Here's a classic physics question: a puck shoots out of a curved tube. Where does it go? Since 1980, researchers have found that many students, university students included, draw it still curving. They're not guessing. Their intuition runs a theory of motion that's centuries old. Physics classes teach them to *say* Newton's first law, but the old theory keeps running underneath."

**[0:40–1:05] Product.** *Screen: draw the three probes live, naturally, without rushing.*
> "Ghostline doesn't ask what I believe. It watches what I draw. Three situations: the tube, a ball rolling off a table, a crate dropped from a plane."

*Screen: the diagnosis appears: "Fading impetus", with bars.*
> "Each of these five theories is a real physics simulation. My drawings fit 'fading impetus', the medieval idea that a push stores motion that runs out."

**[1:05–1:35] Live demo, the ghost.** *Screen: the ghost round. Point at the seal code.*
> "Now the ghost round. Before this screen appeared, Ghostline already computed how *I'll* draw this snapped string, and sealed it. Here's the seal."

*Draw. Reveal: the magenta ghost lands on the line. "The ghost predicted you", with the match score and "seal verified".*
> "That's my line, and that's the ghost's prediction from before I drew it."

*Click "Show what really happens": orange strobe dots go straight.*
> "And that's reality."

*Scroll to the consequence: the Moon spiralling into Earth.*
> "If my theory ran the universe, the Moon would hit Earth in about a week."

**[1:35–2:05] Rebuild and transfer.** *Screen: engine room. Flip "Inertia: fades" to "keeps", then turn curve memory off. Counter: 0 → 2 → 4 of 4 scenes match.*
> "So I rebuild the laws until my world matches reality. Two switches."

*Type one sentence; the feedback chips light up.*
> "I explain it in my own words. Claude reads that sentence and quotes back exactly what I got right or wrong. It never decides my diagnosis; the physics engine does."

*Screen: three new twin situations, drawn quickly. Report: "You escaped your old ghost in 2 of 3 new situations."*
> "Then three new situations. The ghost keeps predicting with my *old* theory. Learning means it stops being right."

**[2:05–2:30] Innovation.** *Screen: the report's "What your hand knows" panel (one law fixed, one still old), one Ghost Duel round where the scoreboard's ghost fades, then the "Check that it lasts" panel, then the teacher dashboard filled with the clearly labelled simulated class, then a glimpse of VALIDATION_RESULTS.md.*
> "Most learning tools measure whether you can repeat the right answer. Ghostline measures whether your old theory still predicts your behaviour, today and again a week later. A teacher sees the whole class's theories from anonymous codes, with no accounts. It refuses to diagnose when your drawings disagree, and we validated the engine on thousands of simulated learners before asking a single student for their time. A classroom pilot is next."

**[2:30–2:40] Close.** *Screen: the logo over the intro loop.*
> "Ghostline. We'll predict your mistake, then help you make sure we can't."

*Recording tips: use `?demo=impetus` only as a backup if live drawing goes wrong (its screens are labelled as a demo session). `?demo` also has a "Skip to the Ghost Duel" button for showing the duel. Record the live drawing on a tablet with a stylus if possible. Keep the browser at 1280 px wide.*
