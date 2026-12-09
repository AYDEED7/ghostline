# Ghostline 3.0 audit

An honest look at Ghostline 2 (commit `451724c`, live on GitHub Pages), written before any 3.0 change. It is based on reading every source file and running the app: the full journey with real drawn strokes, the `?demo` shortcut, the retention check, the teacher dashboard, and desktop and 375 px widths.

## What is already impressive (keep)

- **Executable misconceptions.** Five theories are real simulations built from three law switches. That is the foundation, and it is sound.
- **The sealed ghost.** Ghostline predicts the learner's next drawing and proves it predicted it first. It is still the most memorable moment in the product.
- **Honest inference.** Bayesian posterior, abstention on inconsistent drawings, and validation on 1,000+ seeded simulated learners.
- **Learning measured as the ghost's failure,** now including the escape-only-where-possible fix.
- **Privacy.** No accounts, opt-in local save, anonymous result codes, a teacher dashboard with no database.
- **The visual language.** Strobe photograph on graph paper, with consistent pen, ghost and reality colours.

## What is functional but basic

- **The journey is a corridor.** Seven fixed screens run in a fixed order, and everyone sees the same 7 to 10 scenes. Ghostline adapts exactly once, with the backup probe. After the report, the only option is "Start again" with the same scenes.
- **The learner model is one label.** Ghostline says "you are Fading impetus", but impetus is two separate ideas: motion runs out, and curves are remembered. A learner can fix one and keep the other, and the product can't see or show that. Mixed learners get only "your drawings mix theories".
- **Transfer is three drawings with no feedback.** It is a good measurement but not practice. A learner who still holds the old theory at the report has nowhere to go.
- **Confidence is invisible.** A wild guess and a firmly held wrong belief look the same. Teachers care most about the second.
- **The explanation step is isolated.** The coach grades the sentence, but nothing compares what the learner *says* with what their hand *does*. That gap ("says inertia, draws curves") is the central insight of the misconceptions literature, and Ghostline has the data to show it.
- **The AI sees almost no context.** It gets the sentence and the starting diagnosis, not what the drawings show now, so its Socratic question can't target the idea the learner still gets wrong. It also has no way to say "I can't tell what you mean".

## What feels like a student project

- The header progress pills read as a list, not a product navigation element.
- Screens swap with no transition, so the "reveal" moments land harder than the navigation between them.
- Buttons have hover styles but no press feedback, and the coach button has no loading state beyond text.
- The report is a long scroll of equally weighted blocks. The most important thing (what changed in your hand) doesn't stand out.
- Demo mode is a URL parameter only presenters know about, with no reset and no jump to the defining moments.
- Nothing gives a reason to come back tomorrow. The retention check is a one-off, a week later.

## What a demanding judge would say

1. "The ghost round is great, but after that it's a slideshow with a quiz at the end."
2. "Where is the adaptivity? Everyone gets the same seven scenes."
3. "You diagnose one label. Real learners are mixed. Can you show *which part* of their thinking changed?"
4. "The AI is a sentence grader bolted on at the end."
5. "I'd like to see the defining moment in under two minutes without drawing seven paths."

## 3.0 decisions

| Area | Decision |
|---|---|
| Learner model | Replace "one label" with a **law-level hand model**: for each of the three laws, evidence from every drawing where that law can be tested, with counts and an honest "not enough evidence" state. Keep the theory posterior for the diagnosis and the ghost. |
| New capability 1 | **Ghost Duel.** Adaptive practice against your old ghost on *procedurally generated* situations. The ghost seals a prediction each round. The engine targets the law you still get wrong, makes situations subtler as you win, brings back laws you got wrong, and stops when the ghost can no longer predict you. |
| New capability 2 | **Confidence vs. evidence.** Every duel drawing is locked in as "I'm sure" or "not sure". Confidently wrong drawings mark a law as strongly held, which the duel prioritises and the report shows. |
| AI | The coach gets the hand model as context and aims its question at the weakest law. It can flag an explanation as ambiguous instead of guessing. A deterministic **say vs. do** check compares the explanation's ideas with the hand model, so it works without AI. |
| Memorable moment | The duel scoreboard: the ghost line visibly fades as it loses its power to predict you. Its opacity comes from real round results, not a script. |
| Continuity | The opt-in save includes the hand model. A returning learner can duel their saved ghost on fresh situations every day, as well as take the retention check. |
| Design | Header progress track, screen transitions, press and loading states, a clearer type scale, and the hand model as the report's signature visual. Keep the strobe-on-graph-paper identity. |
| Demo | A judge's demo panel (`?demo`): jump straight to the sealed ghost or the duel with clearly labelled pre-drawn probes, plus a one-click reset. |
| Not doing | Accounts, a backend database, a chatbot, more theories or domains. |
