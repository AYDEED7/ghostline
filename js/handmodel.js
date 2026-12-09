// The hand model: what a learner's drawings show about each law of motion, separately.
//
// The five named theories are combinations of three laws. A learner can fix one law and
// keep another (stop believing motion "runs out" but still draw curves after a tube), so
// a single theory label hides what changed. Here every drawing is scored law by law:
//
//   For law L, compare the best fit among all 12 law combinations that use Newton's value
//   of L with the best fit among those that use a misconception value. The difference is
//   evidence about L, and only counts if this scene can show L at all (in a side view, a
//   released ball has no curve to remember and no centre to fly away from).
//
// Deterministic, cheap (paths are memoised) and honest: "not enough evidence" is a state.

import { LAWS } from './physics.js';
import { modelPath, curveDistance, sceneScale, anchorStroke, MAX_FIT } from './inference.js';

export const LAW_IDS = ['inertia', 'curve', 'fling'];
export const NEWTON_LAWS = { inertia: 'keep', curve: false, fling: false };

/** Every combination of the three laws (3 × 2 × 2 = 12), named theories included. */
export const ALL_LAWS = LAWS.inertia.options.flatMap((i) =>
  LAWS.curve.options.flatMap((c) => LAWS.fling.options.map((f) => ({ inertia: i.value, curve: c.value, fling: f.value }))),
);

/** A law setting is evidence only if it changes the path by more than this (fraction of scene). */
export const TESTABLE_MIN = 0.02;
/** One side must fit better by at least this much for a drawing to count as evidence. */
export const DECISIVE = 0.01;

export const LAW_TEXT = {
  inertia: {
    name: 'Motion keeps going',
    newton: 'keeps its speed with nothing pushing it',
    old: { fade: 'runs out of motion', stop: 'stops when the push stops' },
    short: 'motion keeps going',
  },
  curve: {
    name: 'Released objects go straight',
    newton: 'goes straight once it leaves a curve',
    old: { true: 'keeps curving after release' },
    short: 'no curve memory',
  },
  fling: {
    name: 'No outward fling',
    newton: 'leaves along the direction it was moving',
    old: { true: 'flies outward, away from the centre' },
    short: 'no outward fling',
  },
};

const testableCache = new Map();
/** Can this scene show the difference between Newton's value of `law` and a misconception? */
export function testable(scenario, law) {
  const key = `${scenario.id}|${law}`;
  // Seen from above with no gravity, "motion runs out" only shortens the line, and a short
  // line is indistinguishable from someone who stopped drawing early. Inertia evidence
  // therefore comes only from scenes where fading changes the shape of the path.
  if (law === 'inertia' && !scenario.gravity?.down) return false;
  if (!testableCache.has(key)) {
    const scale = sceneScale(scenario);
    const toXY = (p) => p.map((q) => [q.x, q.y]);
    let best = 0;
    for (const base of ALL_LAWS.filter((l) => l[law] === NEWTON_LAWS[law])) {
      for (const v of LAWS[law].options.map((o) => o.value).filter((v) => v !== NEWTON_LAWS[law])) {
        const d = curveDistance(toXY(modelPath(scenario, base)), toXY(modelPath(scenario, { ...base, [law]: v })), scale);
        best = Math.max(best, d);
      }
    }
    testableCache.set(key, best > TESTABLE_MIN);
  }
  return testableCache.get(key);
}

/**
 * Evidence from one drawing, law by law.
 * Returns {fits: number (best fit of any combination), laws: {inertia: {...}, curve, fling}} where
 * each law is {testable, verdict: 'newton'|'old'|'unclear'|'untestable', strength, oldValue}.
 */
export function drawingEvidence(scenario, rawStroke) {
  const stroke = anchorStroke(rawStroke, scenario);
  const scale = sceneScale(scenario);
  const ds = ALL_LAWS.map((laws) => ({ laws, d: curveDistance(stroke, modelPath(scenario, laws), scale) }));
  const bestFit = Math.min(...ds.map((x) => x.d));
  const laws = {};
  for (const law of LAW_IDS) {
    if (!testable(scenario, law)) {
      laws[law] = { testable: false, verdict: 'untestable', strength: 0 };
      continue;
    }
    const newt = ds.filter((x) => x.laws[law] === NEWTON_LAWS[law]);
    const old = ds.filter((x) => x.laws[law] !== NEWTON_LAWS[law]).sort((a, b) => a.d - b.d);
    const dN = Math.min(...newt.map((x) => x.d));
    const dO = old[0].d;
    const diff = dO - dN; // > 0: Newton's version of this law fits better
    let verdict = diff > DECISIVE ? 'newton' : diff < -DECISIVE ? 'old' : 'unclear';
    // A scribble that fits no combination is not evidence about anything.
    if (bestFit > MAX_FIT) verdict = 'unclear';
    laws[law] = { testable: true, verdict, strength: Math.abs(diff), oldValue: String(old[0].laws[law]) };
  }
  return { fit: bestFit, laws };
}

/**
 * Aggregate evidence into a status per law. `entries` are in the order they were drawn:
 * [{sceneId, title, phase, confidence: 'sure'|'unsure'|null, evidence: drawingEvidence(...)}]
 *
 * status:
 *   untested  no decisive drawing yet
 *   old       the most recent decisive drawings all follow the misconception
 *   shaky     the most recent decisive drawings disagree with each other
 *   emerging  one decisive drawing, and it follows Newton
 *   solid     at least two recent decisive drawings, all Newtonian
 * strong: a recent misconception drawing was locked in as "I'm sure".
 */
export function summarize(entries, { recent = 3 } = {}) {
  const out = {};
  for (const law of LAW_IDS) {
    const ev = entries
      .filter((e) => e.evidence.laws[law].testable)
      .map((e) => ({ sceneId: e.sceneId, title: e.title, phase: e.phase, confidence: e.confidence ?? null, ...e.evidence.laws[law] }));
    const decisive = ev.filter((e) => e.verdict === 'newton' || e.verdict === 'old');
    const last = decisive.slice(-recent);
    const k = last.filter((e) => e.verdict === 'newton').length;
    let status = 'untested';
    if (last.length) {
      if (k === last.length) status = last.length >= 2 ? 'solid' : 'emerging';
      else if (k === 0) status = 'old';
      else status = 'shaky';
    }
    const oldOnes = last.filter((e) => e.verdict === 'old');
    out[law] = {
      status,
      strong: oldOnes.some((e) => e.confidence === 'sure'),
      evidence: ev,
      decisive: decisive.length,
      recentNewton: k,
      recentOf: last.length,
      oldValue: oldOnes.length ? oldOnes[oldOnes.length - 1].oldValue : null,
    };
  }
  return out;
}

/** Human-readable basis for a law's status, e.g. "2 of your last 3 relevant drawings". */
export function basis(s) {
  if (s.status === 'untested') return s.evidence.length ? 'Your drawings so far were too close to call' : 'None of your drawings could test this yet';
  return `${s.recentNewton} of your last ${s.recentOf} relevant drawing${s.recentOf === 1 ? '' : 's'} followed Newton`;
}

export const STATUS_TEXT = {
  untested: 'Not enough evidence',
  old: 'Old idea still there',
  shaky: 'Mixed',
  emerging: 'Newtonian so far',
  solid: 'Newtonian',
};

/** How much a law needs practice (higher first). Used by the adaptive duel. */
export function need(s) {
  return { old: 3, shaky: 2.5, untested: 2, emerging: 1.5, solid: 0.5 }[s.status] + (s.strong ? 1 : 0);
}

/** Compact form for the opt-in on-device save: per law, the last 8 verdicts as letters. */
export function compact(entries) {
  return entries.slice(-24).map((e) => ({
    s: e.sceneId,
    t: e.title,
    p: e.phase,
    c: e.confidence === 'sure' ? 's' : e.confidence === 'unsure' ? 'u' : '',
    l: LAW_IDS.map((law) => {
      const x = e.evidence.laws[law];
      return x.testable ? { newton: 'n', old: 'o', unclear: 'u' }[x.verdict] + (x.oldValue && x.verdict === 'old' ? x.oldValue[0] : '') : '-';
    }).join(','),
  }));
}

/** Inverse of compact(): entries usable by summarize(). Unknown letters become 'unclear'. */
export function expand(saved) {
  if (!Array.isArray(saved)) return [];
  const old = { f: 'fade', s: 'stop', t: 'true' };
  return saved.slice(-24).map((e) => {
    const parts = String(e?.l || '').split(',');
    const laws = {};
    LAW_IDS.forEach((law, i) => {
      const code = parts[i] || '-';
      if (code === '-') laws[law] = { testable: false, verdict: 'untestable', strength: 0 };
      else laws[law] = { testable: true, verdict: { n: 'newton', o: 'old' }[code[0]] || 'unclear', strength: 0, oldValue: old[code[1]] || (law === 'inertia' ? 'fade' : 'true') };
    });
    return {
      sceneId: String(e?.s || '').slice(0, 40),
      title: String(e?.t || '').slice(0, 80),
      phase: ['probe', 'backup', 'ghost', 'transfer', 'retest', 'duel'].includes(e?.p) ? e.p : 'duel',
      confidence: e?.c === 's' ? 'sure' : e?.c === 'u' ? 'unsure' : null,
      evidence: { fit: 0, laws },
    };
  });
}

/**
 * Say vs do: what the learner's explanation says about each law, against what their hand
 * shows. `coachResult` is the validated coach output; `hand` is summarize(...).
 */
export function sayDo(coachResult, hand) {
  if (!coachResult) return null;
  const c = coachResult.concepts || {};
  const mis = new Set((coachResult.misconceptions || []).map((m) => m.id));
  const unclear = coachResult.clarity === 'ambiguous';
  const words = {
    inertia: { right: c.inertia || c.noForceNeeded, old: mis.has('impetus') || mis.has('aristotle') },
    curve: { right: c.straightLine, old: mis.has('curve') },
    fling: { right: c.straightLine, old: mis.has('centrifugal') },
  };
  return LAW_IDS.map((law) => {
    const w = words[law];
    const say = unclear ? 'unclear' : w.right && w.old ? 'mixed' : w.right ? 'right' : w.old ? 'old' : 'silent';
    const h = hand[law].status;
    const handRight = h === 'solid' || h === 'emerging';
    const handOld = h === 'old' || h === 'shaky';
    let gap = 'none';
    if (say === 'right' && handOld) gap = 'says-not-draws';
    else if ((say === 'old' || say === 'mixed') && handRight) gap = 'draws-not-says';
    else if (say === 'right' && handRight) gap = 'consistent';
    return { law, say, hand: h, gap };
  });
}
