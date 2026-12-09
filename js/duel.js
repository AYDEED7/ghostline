// The Ghost Duel: adaptive practice against the ghost of your old theory.
//
// Each round the engine
//   1. picks the law your hand model says needs the most work (misconceptions you were
//      sure about first, then ones that came back, then ones never tested),
//   2. generates a fresh situation that can test that law and where your old ghost and
//      reality draw clearly different paths, at a separation set by your level: big and
//      obvious at first, subtler as you keep winning,
//   3. seals the ghost's prediction before you draw, and scores who was closer.
// The ghost's strength is its hit rate over the last four rounds, so it fades only when
// it genuinely stops predicting you.

import { theoryById, THEORIES } from './physics.js';
import { modelPath, curveDistance, sceneScale, anchorStroke, separation } from './inference.js';
import { FAMILIES, generate } from './generator.js';
import { LAW_IDS, NEWTON_LAWS, need, testable } from './handmodel.js';
import { ESCAPE_MARGIN } from './scoring.js';

const toXY = (path) => path.map((p) => [p.x, p.y]);

/** Separation bands (ghost vs reality, fraction of the scene) for levels 1-3. */
export const LEVELS = [
  null,
  { min: 0.07, max: Infinity, name: 'Clear' },
  { min: 0.045, max: 0.07, name: 'Subtle' },
  { min: 0.026, max: 0.045, name: 'Fine' },
];
export const MAX_ROUNDS = 10;

/** Laws the duel can target: where the ghost differs from Newton, or all of them for a Newtonian start. */
export function targetLaws(ghostId) {
  const g = theoryById[ghostId].laws;
  const diff = LAW_IDS.filter((l) => g[l] !== NEWTON_LAWS[l]);
  return diff.length ? diff : [...LAW_IDS];
}

/** Separation used for difficulty: ghost vs reality, or the law flip itself for a Newtonian ghost. */
function sceneSeparation(s, ghostId, law) {
  if (ghostId !== 'newton') return separation(s, ghostId, 'newton');
  const flipped = { ...NEWTON_LAWS, [law]: law === 'inertia' ? 'fade' : true };
  return curveDistance(toXY(modelPath(s, NEWTON_LAWS)), toXY(modelPath(s, flipped)), sceneScale(s));
}

/** Which law to aim at next. Ties prefer less evidence, then not the law of the last round. */
export function pickLaw(ghostId, hand, history) {
  const last = history[history.length - 1]?.law;
  return targetLaws(ghostId)
    .map((law) => ({ law, score: need(hand[law]) - (law === last ? 0.3 : 0) - hand[law].decisive * 0.01 }))
    .sort((a, b) => b.score - a.score)[0].law;
}

/** Families that can test `law`, freshest first (not used in the last two rounds). */
function familiesFor(law, history) {
  const recent = history.slice(-2).map((h) => h.family);
  const all = Object.keys(FAMILIES).filter((f) => FAMILIES[f].laws.includes(law));
  return [...all.filter((f) => !recent.includes(f)), ...all.filter((f) => recent.includes(f))];
}

/**
 * Generate the next situation. Deterministic for a given seed base, so a session can be
 * replayed exactly; a different seed base (e.g. today's date) gives fresh situations.
 */
export function chooseRound({ ghostId, hand, history, level, seedBase }) {
  const law = pickLaw(ghostId, hand, history);
  const band = LEVELS[level];
  const fams = familiesFor(law, history);
  const recentTitles = history.slice(-3).map((h) => h.title);
  let best = null;
  for (let i = 0; i < 36; i++) {
    const family = fams[i % Math.min(fams.length, i < 18 ? 2 : fams.length)];
    const s = generate(family, seedBase * 101 + history.length * 37 + i);
    if (!testable(s, law) || recentTitles.includes(s.title)) continue;
    const sep = sceneSeparation(s, ghostId, law);
    if (sep < 0.026) continue; // too close to tell apart: never use it
    const miss = sep < band.min ? band.min - sep : sep > band.max ? sep - band.max : 0;
    if (!best || miss < best.miss) best = { s, sep, miss, family };
    if (miss === 0) break;
  }
  if (!best) throw new Error('no usable situation');
  return { scenario: best.s, law, family: best.family, separation: best.sep, level };
}

/** Score a duel drawing: did the learner beat the ghost? */
export function scoreRound(s, rawStroke, ghostId) {
  const stroke = anchorStroke(rawStroke, s);
  const sc = sceneScale(s);
  const dReal = curveDistance(stroke, modelPath(s, NEWTON_LAWS), sc);
  const dGhost = curveDistance(stroke, modelPath(s, theoryById[ghostId].laws), sc);
  const all = THEORIES.map((t) => ({ id: t.id, d: curveDistance(stroke, modelPath(s, t.laws), sc) })).sort((a, b) => a.d - b.d);
  const closest = all[0].id;
  // Against an old ghost: closer to reality than to the ghost. For a Newtonian start (no
  // ghost to escape) the round is won when reality is the best-fitting theory.
  const win = ghostId === 'newton' ? closest === 'newton' || all.find((x) => x.id === 'newton').d - all[0].d < ESCAPE_MARGIN : dReal + ESCAPE_MARGIN < dGhost;
  return { dReal, dGhost, closest, win };
}

/** Level after a round: up after two wins in a row, down after a loss. */
export function nextLevel(level, history) {
  const last = history[history.length - 1];
  if (!last) return level;
  if (!last.win) return Math.max(1, level - 1);
  const prev = history[history.length - 2];
  return prev && prev.win && prev.level === level ? Math.min(3, level + 1) : level;
}

/** The ghost's hit rate over the last four rounds (1 before any round). */
export function ghostStrength(history) {
  const last = history.slice(-4);
  if (!last.length) return 1;
  return last.filter((h) => !h.win).length / last.length;
}

/** Done when every target law is solid and the ghost lost the last two rounds, or at the round limit. */
export function finished(ghostId, hand, history) {
  if (history.length >= MAX_ROUNDS) return 'limit';
  const solid = targetLaws(ghostId).every((l) => hand[l].status === 'solid');
  const lastTwo = history.slice(-2);
  if (history.length >= 3 && solid && lastTwo.length === 2 && lastTwo.every((h) => h.win)) return 'mastered';
  return null;
}

/** Calibration: how sure the learner was, against how they did. */
export function calibration(history) {
  const c = { sureRight: 0, sureWrong: 0, unsureRight: 0, unsureWrong: 0 };
  for (const h of history) {
    if (h.confidence === 'sure') c[h.win ? 'sureRight' : 'sureWrong']++;
    else c[h.win ? 'unsureRight' : 'unsureWrong']++;
  }
  return c;
}
