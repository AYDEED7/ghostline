// Offline explanation analysis. Used when no AI service is configured or reachable,
// and as the shape every AI response must be validated into.
//
// The rubric looks for the ideas that matter in the learner's own words. It is
// deliberately conservative: it would rather say "I can't tell" than over-credit.

export const MISCONCEPTION_IDS = ['impetus', 'aristotle', 'curve', 'centrifugal', 'other'];
export const FOCUS_IDS = ['inertia', 'curve', 'fling', 'none'];
const HAND_STATUSES = ['untested', 'old', 'shaky', 'emerging', 'solid'];

/** Keep only a well-formed hand model summary: {inertia|curve|fling: status}. */
export function cleanHand(hand) {
  if (!hand || typeof hand !== 'object') return null;
  const out = {};
  for (const law of ['inertia', 'curve', 'fling']) if (HAND_STATUSES.includes(hand[law])) out[law] = hand[law];
  return Object.keys(out).length ? out : null;
}

// Which law an explanation's words address (right or wrong), for choosing the focus.
const SAYS = {
  inertia: (c, m) => c.inertia || c.noForceNeeded || m.has('impetus') || m.has('aristotle'),
  curve: (c, m) => c.straightLine || m.has('curve'),
  fling: (c, m) => c.straightLine || m.has('centrifugal'),
};
const RIGHT = { inertia: (c) => c.inertia || c.noForceNeeded, curve: (c) => c.straightLine, fling: (c) => c.straightLine };

/**
 * The law the next question should target: one the drawings still get wrong and the
 * words don't get right, preferring the misconception that is drawn most firmly.
 */
export function chooseFocus(concepts, misconceptions, hand) {
  const m = new Set(misconceptions.map((x) => x.id));
  const h = cleanHand(hand) || {};
  const order = ['old', 'shaky', 'untested'];
  for (const st of order) {
    const law = ['inertia', 'curve', 'fling'].find((l) => h[l] === st && !RIGHT[l](concepts));
    if (law && (st !== 'untested' || !SAYS[law](concepts, m))) return st === 'untested' ? 'none' : law;
  }
  if (m.has('impetus') || m.has('aristotle')) return 'inertia';
  if (m.has('curve')) return 'curve';
  if (m.has('centrifugal')) return 'fling';
  return 'none';
}

const FOCUS_Q = {
  inertia: 'A hockey puck slides across ice with nobody touching it. What would have to happen for it to slow down, and is anything doing that?',
  curve: 'Imagine the tube is cut away the instant the ball leaves it. What is still pushing the ball sideways to make it curve?',
  fling: 'Just before the string snaps, which way is the ball moving? What could turn it to fly straight outward instead?',
};

const NEG = /\b(not|n't|never|no longer|doesn't|does not|isn't|won't|without)\b[^.!?]{0,25}$/i;

const CONCEPT_PATTERNS = {
  inertia: [
    /\binertia\b/i,
    /\bkeeps? (on )?(moving|going|travell?ing)\b/i,
    /\bcontinues? (to move|moving|going|in a straight line|straight)\b/i,
    /\bstays? (in motion|moving)\b/i,
    /\b(same|constant) (speed|velocity)\b/i,
    /\bkeeps? (its|the same) (speed|velocity|momentum)\b/i,
    /\bfirst law\b/i,
  ],
  noForceNeeded: [
    /\bno (force|push|pull)\b/i,
    /\bnothing (is )?(pushing|pulling|pushes|pulls|acting)\b/i,
    /\b(doesn't|does not|don't|do not) need (a |any )?(force|push)\b/i,
    /\bno (net |sideways |horizontal )?force\b/i,
    /\bforces? (are )?balanced\b/i,
  ],
  straightLine: [/\bstraight (line|path|ahead|on)?\b/i, /\btangent\b/i, /\bdirection it was (moving|going|travell?ing)\b/i],
  gravityOnly: [
    /\bgravity (only )?(pulls|acts|works) (it )?(down|downward|vertically)\b/i,
    /\bonly (force|thing).{0,20}gravity\b/i,
    /\bhorizontal (speed|velocity|motion).{0,30}(stays|same|constant|doesn't change|unchanged)\b/i,
    /\bforward (speed|motion).{0,30}(stays|same|constant|keeps)\b/i,
    /\bsame (horizontal|forward) speed as the (plane|drone)\b/i,
  ],
};

const MISCONCEPTION_PATTERNS = {
  impetus: [
    /\b(force|push|energy|momentum|power|impetus|speed)\b[^.!?]{0,30}\b(runs? out|wears? off|used up|dies? (out|down)|fades?|is lost|gets lost)\b/i,
    /\b(loses|lost|losing) (its |the )?(force|push|energy|momentum|power|impetus)\b/i,
    /\bforce (of|from) the (throw|push|tube|plane|kick|string|spin)\b/i,
    /\bcarr(y|ies|ied) (the |a )?(force|push)\b/i,
    /\b(slows|slow) down (and|then) (stops|falls|drops)\b/i,
  ],
  aristotle: [
    /\bnothing (is )?(pushing|moving) it (forward|anymore)\b[^.!?]{0,30}\b(so|then) it (stops|falls straight|drops straight)\b/i,
    /\b(falls|drops) straight down\b/i,
    /\bneeds? (a |constant )?(force|push) to keep (moving|going)\b/i,
    /\bstops (moving )?(when|once|because) (the )?(push|force)\b/i,
  ],
  curve: [
    /\bkeeps? (on )?curving\b/i,
    /\bremembers? (the )?(curve|spin|circle|path)\b/i,
    /\bcontinues? (to curve|curving|in a curve|the curve|spinning)\b/i,
    /\b(spin|curve) (stays|carries on|continues)\b/i,
  ],
  centrifugal: [
    /\bcentrifugal\b/i,
    /\b(flung|flies|thrown|pushed|pulled) (straight )?out(ward|wards)?\b/i,
    /\baway from the (centre|center|middle)\b/i,
    /\boutward (force|pull|push)\b/i,
  ],
};

function firstMatch(text, patterns, { negatable }) {
  for (const re of patterns) {
    const m = re.exec(text);
    if (!m) continue;
    if (negatable && NEG.test(text.slice(0, m.index))) continue;
    return m[0];
  }
  return null;
}

export function analyzeExplanationLocally(raw, hand) {
  const text = String(raw || '').slice(0, 800);
  const concepts = {};
  for (const [k, pats] of Object.entries(CONCEPT_PATTERNS)) concepts[k] = Boolean(firstMatch(text, pats, { negatable: false }));
  const misconceptions = [];
  for (const [id, pats] of Object.entries(MISCONCEPTION_PATTERNS)) {
    const q = firstMatch(text, pats, { negatable: true });
    if (q) misconceptions.push({ id, evidence: q });
  }
  const core = concepts.inertia || concepts.noForceNeeded;
  let verdict = 'not-yet';
  if (core && misconceptions.length === 0) verdict = concepts.straightLine || concepts.gravityOnly ? 'solid' : 'partial';
  else if (core) verdict = 'partial';

  // The rubric can only see keywords. If it finds no idea at all, it says it can't tell
  // rather than calling the explanation wrong.
  const clarity = !Object.values(concepts).some(Boolean) && misconceptions.length === 0 ? 'ambiguous' : 'clear';
  const focus = chooseFocus(concepts, misconceptions, hand);
  const fb = feedbackFor(verdict, concepts, misconceptions);
  if (focus !== 'none' && verdict !== 'solid') fb.question = FOCUS_Q[focus];
  if (clarity === 'ambiguous') fb.feedback = 'I can’t tell yet what you think happens to the motion after release. Say what happens to its speed and its direction.';
  return finalize({ concepts, misconceptions, verdict, clarity, focus, ...fb }, 'rubric', text);
}

function feedbackFor(verdict, concepts, misconceptions) {
  if (text0(misconceptions)) {
    const m = misconceptions[0].id;
    const byId = {
      impetus: ['You describe the motion as something that gets used up.', 'If motion runs out on its own, why does a puck on ice glide much farther than one on carpet?'],
      aristotle: ['You describe motion as needing a constant push.', 'After the crate leaves the plane, what could be pushing it backwards to cancel the forward speed it already has?'],
      curve: ['You describe the curve as something the object keeps after it is released.', 'Once the tube or string is gone, what is still pushing the object sideways to bend its path?'],
      centrifugal: ['You describe an outward force throwing the object away from the centre.', 'While it was spinning, which way was the ball actually moving at the instant the string broke?'],
      other: ['Part of your explanation does not match what the simulation showed.', 'What is pushing or pulling the object after it is released?'],
    }[m];
    return { feedback: byId[0], question: byId[1] };
  }
  if (verdict === 'solid') {
    return {
      feedback: 'That is the key idea: with nothing pushing it sideways, the object keeps the motion it already has, and only gravity changes it.',
      question: 'If you drop your keys while walking at a steady pace, where do they land relative to your feet?',
    };
  }
  if (verdict === 'partial') {
    return {
      feedback: 'You have the core idea that motion continues without a push.',
      question: concepts.gravityOnly
        ? 'Can you say which direction the object moves at the moment it is released, and why that direction?'
        : 'For the crate: gravity pulls down, but what happens to its forward speed while it falls?',
    };
  }
  return {
    feedback: 'I could not find the key idea yet. Look at the replay: what is the object doing just after it is released?',
    question: 'After release, is anything still pushing the object forward or sideways? If not, what does that mean for its speed and direction?',
  };
}

function text0(m) {
  return m && m.length > 0;
}

/**
 * Normalise any analysis (from the rubric or an AI model) into the app's contract.
 * Evidence quotes that do not literally appear in the learner's text are dropped,
 * so a model cannot put words in a student's mouth.
 */
export function finalize(a, source, learnerText) {
  const text = String(learnerText || '').toLowerCase();
  const concepts = {
    inertia: Boolean(a?.concepts?.inertia),
    noForceNeeded: Boolean(a?.concepts?.noForceNeeded),
    straightLine: Boolean(a?.concepts?.straightLine),
    gravityOnly: Boolean(a?.concepts?.gravityOnly),
  };
  const misconceptions = (Array.isArray(a?.misconceptions) ? a.misconceptions : [])
    .filter((m) => m && MISCONCEPTION_IDS.includes(m.id))
    .map((m) => ({ id: m.id, evidence: String(m.evidence || '').slice(0, 160) }))
    .filter((m) => !m.evidence || text.includes(m.evidence.toLowerCase()))
    .slice(0, 3);
  const verdict = ['solid', 'partial', 'not-yet'].includes(a?.verdict) ? a.verdict : 'not-yet';
  return {
    concepts,
    misconceptions,
    verdict,
    clarity: a?.clarity === 'ambiguous' ? 'ambiguous' : 'clear',
    focus: FOCUS_IDS.includes(a?.focus) ? a.focus : 'none',
    feedback: String(a?.feedback || '').slice(0, 400),
    question: String(a?.question || '').slice(0, 300),
    source,
  };
}
