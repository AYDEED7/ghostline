# Hackathon Winner Intelligence Report

*Prepared 9 Dec 2026 for the ConstructEd 2026 submission.*

## How this research was done, and what it can and cannot support

- **Method.** Web search, plus reading pages directly. Devpost returns HTTP 403 to automated fetchers, so Devpost project pages were opened in a real browser and their text was read there. News and university pages were fetched directly.
- **Depth varies.** Eight projects were read in full on their own Devpost pages, with story, build notes and award badges. About fifteen more are known only from a news article or a winners list, which usually gives a one-line description and no judging rationale. The two groups are marked **[full page]** and **[listing only]** below.
- **No judge comments were found** except where quoted below. Judging rationale is almost never published, so most "why it won" statements are **my interpretation** and are labelled that way.
- **Not done:** watching demo videos, or running other teams' repositories. Two pages could not be read: the JetBrains judging blog (HTTP 403) and a NY EdTech Hackathon 2025 page (HTTP 404).
- **The best natural experiment found** is OpenAI Build Week 2026 on Devpost. Its project gallery lists **8,014 submissions**, and the gallery's winners are badged. That makes it possible to compare winners with strong non-winners from the same event, including two education projects whose core idea is close to some of ours.

---

## 1. Projects investigated

| # | Project | Event / year | Recognition | Depth | Source |
|---|---|---|---|---|---|
| 1 | **Dấu – See your Vietnamese tones** | OpenAI Build Week 2026 | **Winner, 2nd Place, Education** | full page | [devpost.com/software/d-u-see-your-vietnamese-tones](https://devpost.com/software/d-u-see-your-vietnamese-tones) |
| 2 | **Mechanica – A Digital Museum of Ancient Chinese Machines** | OpenAI Build Week 2026 | Winner (badge in gallery; category not captured) | full page | [devpost.com/software/xiaoqiang](https://devpost.com/software/xiaoqiang) |
| 3 | **Second Voice** | OpenAI Build Week 2026 | **Winner, 1st Place, Apps for Your Life** | full page | [devpost.com/software/second-voice-uk1peq](https://devpost.com/software/second-voice-uk1peq) |
| 4 | **Pulse** (cardiac-arrest state tracker) | OpenAI Build Week 2026 | **Winner, 2nd Place, Work & Productivity** | full page | [devpost.com/software/pulse-ewjaf9](https://devpost.com/software/pulse-ewjaf9) |
| 5 | **veTriage** | OpenAI Build Week 2026 | Winner (gallery badge) | full page (partial) | [devpost.com/software/veterinary-four-color-triage-app](https://devpost.com/software/veterinary-four-color-triage-app) |
| 6 | AirBridge, Echo Canvas, Sentinel | OpenAI Build Week 2026 | Winners (gallery badge) | gallery tagline only | [openai.devpost.com/project-gallery](https://openai.devpost.com/project-gallery) |
| 7 | **WrongWorlds** *(comparison: not shown as a winner)* | OpenAI Build Week 2026 | No winner badge seen | full page | [devpost.com/software/wrongworlds](https://devpost.com/software/wrongworlds) |
| 8 | **CounterWorlds** *(comparison: not shown as a winner)* | OpenAI Build Week 2026 | No winner badge seen | full page | [devpost.com/software/counterworlds](https://devpost.com/software/counterworlds) |
| 9 | **Hawkwatch** | TreeHacks 2025 | Grand prize ($11,000) | listing only | [Stanford Daily, 18 Feb 2025](https://stanforddaily.com/2025/02/18/treehacks-awards-200000-in-prizes-to-students-from-around-the-world/) |
| 10 | BlinkAI · OmNom | TreeHacks 2025 | Best Beginner · Most Creative | listing only | same |
| 11 | **Shepherd** (smart cane) | TreeHacks 2026 | Grand prize | listing only | [Stanford Daily, 15 Feb 2026](https://stanforddaily.com/2026/02/15/12th-annual-treehacks/) |
| 12 | **Maestro** (any object becomes an instrument) | TreeHacks (year not stated on page, probably 2026) | 2nd place, music track | article | [EdTech Innovation Hub](https://www.edtechinnovationhub.com/news/stanford-team-wins-treehacks-with-ai-system-that-turns-a-broom-into-a-playable-instrument) |
| 13 | **Dyscover** | Wharton Hack-AI-thon 2025 | 1st place, AI for Education | article | [Wharton AI & Analytics](https://ai-analytics.wharton.upenn.edu/news/fighting-dyslexia-breaking-chatbots-inside-the-winning-projects-of-whartons-2025-hack-ai-thon/) |
| 14 | Team Hacktopi (prompt-hacking challenge) | Wharton Hack-AI-thon 2025 | Winner (no placement given) | article | same |
| 15 | **RetiNova** · Homesuite | IrvineHacks 2025 | Best Overall · Runner-Up | listing only | [UCI ICS](https://ics.uci.edu/2025/02/13/11-teams-recognized-at-irvinehacks-2025/) |
| 16 | ChatEDU · Dialogues Through Time · Insight · EquEdu | Microsoft AI Classroom Hackathon 2024 | 1st / 2nd / 3rd technical, Honorable Mention | listing only | [Microsoft Education Blog, May 2024](https://www.microsoft.com/en-us/education/blog/2024/05/meet-the-winners-of-the-microsoft-ai-classroom-hackathon/) |

Secondary sources on judging (practitioner opinion, not data): [Kurbaitaev, "What judges actually score"](https://dev.to/kurbaitaev/what-judges-actually-score-notes-from-a-year-of-hackathon-judging-3p4l), [Beaulieu, "What AI hackathon winners actually have in common"](https://dev.to/jsb-securedme/what-ai-hackathon-winners-actually-have-in-common-1kla), [DoraHacks submission guide](https://dev.to/dorahacks/what-does-a-good-hackathon-submission-look-like-5398), [Deepgram recap](https://dev.to/deepgram/a-deepgram-hackathon-recap-what-makes-a-good-submission-4504). The only quantitative study found is [Falk et al. 2025, arXiv:2503.04290](https://arxiv.org/html/2503.04290v1). It covers 193,353 Devpost projects, but it measures *creativity among winners*, not what *causes* a win.

---

## 2. Individual case studies

### Dấu: 2nd Place, Education, OpenAI Build Week 2026 [full page]
- **Problem.** Vietnamese is tonal. Learners get a red X and never see what their voice actually did. The origin story is personal: the author's family laughs when they mispronounce a word.
- **Central mechanism.** The learner records a syllable. A browser worker extracts pitch (YIN) and compares it with validated tone templates using constrained dynamic time warping. **Your pitch curve is overlaid on the reference curve**, and you get one physical correction.
- **Architecture principle.** The author's rule: signal processing judges the tone, and the language model only coaches.
- **Evaluation.** 91.7% held-out accuracy at the acoustic-family level. Two reference recordings that failed validation were *withheld rather than shipped*. The system abstains ("please record again") instead of giving a confident wrong verdict. Total API spend was about $12.
- **Works with no API key.** Grading runs locally.
- **Lesson.** It makes an invisible mistake visible as an overlay of *your behaviour* against *the correct model*. Judging authority is deterministic and measured, and the page states its limits openly.

### Mechanica: Winner, OpenAI Build Week 2026 [full page]
- **Problem.** Ancient machines survive only as short texts, and reading about them is not the same as watching them work.
- **Mechanism.** Physically simulated 3D reconstructions, with no keyframed animation. Every dimension cites its source and labels its *epistemic status*: text-attested, artifact-measured, or scholarly inference. Rival reconstructions can be swapped with one click.
- **Rule:** "Data is law": code may not invent a number. 267 unit tests and 67 browser scenarios.
- **Lesson.** Real simulation rather than illustration, with uncertainty represented honestly. The visitor *operates* the knowledge instead of reading it.

### Second Voice: 1st Place, Apps for Your Life [full page]
- **Problem.** People with dysarthria. Existing tools need 50+ training phrases before they work.
- **Mechanism.** Transcript, personal phrasebook and context produce 2–3 ranked candidate sentences. The user confirms before anything is spoken.
- **Evaluation story.** The author's first prompt made the word error rate *worse* (22.3% → 32.0%). That was traced to personal context overriding the acoustic evidence, and the fix was "evidence-first" prompting with an abstention rule. The author says running a real evaluation, rather than trusting a polished demo, was the turning point.
- **Lesson.** A precise, named user, a clear contrast with the existing alternative ("zero training" versus 50 phrases), and an honest evaluation that includes a regression.

### Pulse: 2nd Place, Work & Productivity [full page]
- **Problem.** During a cardiac arrest, the team leader holds rhythm, shocks, drug timings and pauses in their head. The author is a cardiologist.
- **Mechanism.** Speech becomes evidence, evidence becomes events, and a deterministic state machine advances. No language model is in the clinical loop. The whole thing runs offline with a fake ASR so judges can evaluate it without credentials.
- **Challenges named concretely.** Silence produced hallucinated transcripts, and echoes double-counted shocks, which led to a deduplication window per event type.
- **Lesson.** Domain authenticity, bounded AI, reproducibility for judges, and specific failure modes described plainly.

### veTriage: Winner [full page, partial]
- Built by a veterinarian with no coding experience. It is **in routine pilot use** at a real hospital. It is a deterministic, capacity-aware triage workflow.
- **Lesson.** Real-world use is the strongest evidence available. Even a small pilot outranks any amount of polish.

### WrongWorlds: not badged as a winner [full page], an important comparison
- **Idea.** "Your wrong answer becomes a world you must investigate, fracture, rebuild, and escape." The LLM turns the learner's *stated* belief into a structured belief model, and deterministic engines run the world. It has five acts, bilingual support, 143 Vitest tests and 26 Playwright tests, deterministic replay and a public evidence archive.
- **Observation.** It is exceptionally polished and well-engineered, yet it was not among the badged winners when the gallery was viewed. **My interpretation (hypothesis, not verified):** the problem is abstract (causal reasoning, illustrated with a marketing example), the learner is generic, the world is a scripted single scenario, and it measures no learning outcome. Polish and test counts alone did not separate it from about 8,000 other entries.

### CounterWorlds: not badged as a winner [full page], an important comparison
- **Idea.** A teacher collects *written* student beliefs, the AI identifies the dominant misconception, and it generates two synchronized worlds: misconception versus canonical model. Students predict, experiment and revise. The AI-generated HTML runs inside a sandboxed iframe.
- **Interpretation.** It is close in spirit to WrongWorlds. Both depend on students *articulating* a belief in words, and both have an LLM *generate* the world, which makes the physics only as trustworthy as the generated code.

### TreeHacks, Wharton, IrvineHacks, Microsoft [listing only]
- **Hawkwatch** (TreeHacks 2025 grand prize): watches many camera feeds at once and raises real-time alerts for crime or life-threatening events. **Shepherd** (TreeHacks 2026 grand prize): a smart cane that steers a visually impaired user around obstacles. **Maestro**: "If you have a broom, you have an instrument" — computer vision maps gestures on everyday objects to notes.
- **Dyscover** (Wharton 2025, 1st in AI for Education): handwriting analysis that flags signs of dyslexia with **confidence scores**, plus lesson plans for teachers. Judges reportedly praised its technical rigour, its practical application, and that it broke from the usual ed-tech mould (paraphrased from the article).
- **IrvineHacks 2025 Best Overall, RetiNova:** AI analysis of eye photos. **Microsoft 2024 1st place, ChatEDU:** tutoring from any file. Its 3rd-place winner and graduate-app winner were both notes-to-flashcards tools. This shows that in 2024 a "generic AI study tool" could still win a smaller sponsor hackathon. The OpenAI 2026 results suggest that bar has risen.

---

## 3. Patterns across winners (supported by the pages above)

1. **A precise user, a precise pain, often first-hand.** Seen in Dấu, Second Voice, Pulse, veTriage, Shepherd and Dyscover. None of the full-page winners targeted "students" in general.
2. **The AI's authority is limited, and a deterministic model is the judge.** Dấu (signal processing judges), Pulse (no LLM in the clinical loop), Mechanica ("data is law"), veTriage (deterministic workflow). The language model interprets messy input or coaches, and never decides ground truth.
3. **Abstaining honestly and reporting real evaluation numbers, including failures.** Dấu (91.7%, two items withheld), Second Voice (word error rate got worse, then fixed). These read as credible *because* they are not perfect.
4. **Invisible things are made visible as an overlay of the user against a reference.** Dấu's pitch curve over the reference curve. Hawkwatch and Pulse surface state a human cannot track.
5. **Real simulation or measurement, not generated illustration.** Mechanica's physics, Dấu's signal processing, Maestro's computer vision.
6. **Judges can run it without credentials.** Dấu needs no key, Pulse runs offline with a fake ASR, veTriage is live.
7. **A one-line identity.** "If you have a broom, you have an instrument." "See your Vietnamese tones." "Zero training."

## 4. Uncommon winning characteristics (rare among ordinary submissions)

- **Calibrated confidence and abstention** (Dấu, Second Voice, Dyscover's confidence scores). Most AI submissions answer confidently every time.
- **A regression reported in the write-up** (Second Voice). Almost no submission admits its first version made things worse.
- **Data provenance, or epistemic status on every value** (Mechanica).
- **Real deployment with real users** (veTriage).
- **Judge-runnable determinism** (Pulse's fake ASR, Dấu's local grading).

## 5. Common weaknesses of non-winning projects

From the gallery's non-badged entries, and from the practitioner sources. These are **opinion or anecdote, not measured**:
- A generic or abstract user ("learners", "teams").
- The language model as decoration: removing it changes nothing essential.
- Many features and no centre. Kurbaitaev reports that narrow scope scored higher than platform ambition.
- Opening with market context instead of what the product *is*.
- Broken links, private repositories, a demo that needs the builder's API key (DoraHacks).
- No evidence that the user's state changed. Most education entries, WrongWorlds and CounterWorlds included, describe a learning journey but **do not measure** whether the learner's understanding changed.

## 6. Unexpected insights

1. **"Misconception becomes a world" is already a crowded idea in the most recent big competition.** WrongWorlds and CounterWorlds both use it. Any project built on that metaphor alone will not look original to a judge who has seen them. *(Verified from their pages.)*
2. **Polish did not guarantee a badge.** WrongWorlds' engineering and accessibility work is near the top of anything seen in this research. The winners we read differ mainly on *concreteness of user and problem* and *measured truth*, not on polish. *(Interpretation.)*
3. **Every education-adjacent winner diagnoses from behaviour rather than self-report.** Dấu uses your actual pitch, not what you think you said. Dyscover uses handwriting. Nobody asks the learner to describe their mistake. Meanwhile, the two misconception projects that were not badged both rely on the learner *writing down* their belief. *(Pattern observed in a small sample; hypothesis.)*
4. **A low budget is a selling point.** Dấu reports about $12 of total API spend. Cheapness signals that the work is engineering, not raw API spend.

## 7. Transferable lessons for ConstructEd

| Winning characteristic | Evidence from research | How we will implement it |
|---|---|---|
| A memorable core idea, stated in one line | Dấu "see your tones"; Maestro "broom → instrument" | **"We predict your mistake before you make it."** The system seals a prediction of the learner's next drawing, then reveals it. |
| Diagnosis from behaviour, judged by a deterministic model | Dấu (signal processing judges, LLM coaches); Pulse; Mechanica | Learners **draw** predicted motion paths. A Bayesian model comparison over *executable* physics theories does the diagnosis. The LLM only reads the learner's written explanation and coaches. |
| User behaviour overlaid on a reference | Dấu pitch overlay | Three lines on one canvas: your drawing, the "ghost" (our prediction of you), and reality, simulated live. |
| Calibrated confidence and abstention | Dấu abstention; Dyscover confidence scores | Show a posterior over theories. If evidence is mixed, the app says "not enough evidence yet" and asks for one more probe, rather than labelling the learner. |
| Credible evaluation, failures included | Second Voice WER regression; Dấu 91.7% held-out | (a) **Synthetic-learner validation:** can the engine recover a known theory from noisy drawings? Report the confusion matrix and probes-to-confidence. (b) A built-in **pre/post measure**: the posterior on isomorphic transfer items. (c) A protocol for a real classroom pilot, with no invented results. |
| Judges can run it without credentials | Dấu no-key mode; Pulse fake ASR | Static site. All diagnosis runs in the browser. AI feedback is optional and server-side, with a rubric fallback that runs offline. |
| Precise user and pain | Second Voice, Pulse, Dấu | Students aged 13–18 starting physics who *can recite* Newton's first law yet still predict motion like a 14th-century philosopher. This is documented in the misconceptions literature. |

### The five characteristics we must incorporate
1. A one-line, demonstrable "wow" mechanism: the sealed ghost prediction.
2. Deterministic, inspectable judging (executable theories plus Bayesian inference), with the LLM limited to explanations.
3. A visual overlay of the learner against reality.
4. Honest, measured evaluation, including where the engine fails.
5. Runs for anyone, instantly, with no key and no account.

### Three things we will deliberately avoid
1. **A chat interface as the product.** No chat window. The learner's main input is a drawn line.
2. **The "misconception world" metaphor as the headline.** It is already taken. Our headline is *prediction of the learner*. Consequence simulation is a supporting beat, not the identity.
3. **Feature sprawl and invented impact numbers.** One domain (motion), one journey, and no claimed learning gains we have not measured.

## 8. Competitive opportunities

- **Nobody measures whether a mental model changed.** Our ghost does it naturally. If the ghost, still running the learner's *old* theory, stops predicting their drawings after the lesson, the learner has *outgrown the model of themselves*. That is a behavioural, quantitative signal of conceptual change, not a quiz score.
- **Implicit beliefs, not stated ones.** Research on intuitive physics (McCloskey, Caramazza & Green, 1980; McCloskey, 1983) found that people often predict curved paths for objects leaving curved tubes, even after physics instruction. They hold theories they would not state. Systems that start from what the learner *writes* cannot see these theories.
- **Executable, inspectable theories.** Each misconception is a real simulation law the learner can toggle in an "engine room". It is not an LLM-generated page.

## 9. Sources and confidence

| Claim | Status |
|---|---|
| Placements of Dấu, Second Voice, Pulse | **Verified** (Devpost badges read on the project pages) |
| Mechanica, veTriage, AirBridge, Echo Canvas, Sentinel are winners | **Verified** (Winner badge in gallery); exact category not captured for all |
| WrongWorlds / CounterWorlds did not win | **Partially verified.** No badge in the gallery's first 24 results, which list the winners first, and none seen on their pages. Not confirmed against an official winners list. |
| Technical details and numbers for each project | **Verified as self-reported** by the teams on their pages, not independently reproduced |
| TreeHacks, Wharton, IrvineHacks, Microsoft results | **Verified from news or university articles** |
| "Why it won" explanations | **Interpretation**, except Dyscover's paraphrased judge praise |
| Practitioner judging advice | **Opinion or anecdote**, no data |
| Falk et al. 2025 creativity study | **Peer-preprint data** (193,353 projects); measures creativity, not winning |
