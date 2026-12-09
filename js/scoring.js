// Scoring rules shared by the learner app, the teacher dashboard's simulated class and
// the tests, so all three judge a drawing the same way.

import { THEORIES, theoryById } from './physics.js';
import { scenarioById } from './scenarios.js';
import { modelPath, curveDistance, sceneScale, matchPercent, separation } from './inference.js';

const toXY = (path) => path.map((p) => [p.x, p.y]);
const NEWTON = theoryById.newton.laws;

/** Ghost escape margin: the drawing must be closer to reality than to the old theory by this much. */
export const ESCAPE_MARGIN = 0.005;

/** Below this separation the old theory and reality draw (almost) the same path in a scene. */
export const INFORMATIVE_MIN = 0.02;

/**
 * Can this scene show whether a learner escaped their old theory? Only if the old theory
 * and reality disagree there. Curve memory and the outward fling, for example, predict
 * exactly Newton's path off a table, so a side-view scene says nothing about them.
 */
export function informative(sceneId, oldTheoryId) {
  return oldTheoryId !== 'newton' && separation(scenarioById[sceneId], oldTheoryId, 'newton') > INFORMATIVE_MIN;
}

/**
 * For each scene: distance of the drawing to the old theory's path (the ghost) and to
 * reality, whether the scene can tell them apart, and whether the learner escaped the ghost.
 */
export function escapeRows(sceneIds, drawings, oldTheoryId) {
  const oldLaws = theoryById[oldTheoryId].laws;
  return sceneIds.map((id) => {
    const s = scenarioById[id];
    const sc = sceneScale(s);
    const dGhost = curveDistance(drawings[id], toXY(modelPath(s, oldLaws)), sc);
    const dReal = curveDistance(drawings[id], toXY(modelPath(s, NEWTON)), sc);
    const inf = informative(id, oldTheoryId);
    return { id, dGhost, dReal, informative: inf, escaped: inf && dReal + ESCAPE_MARGIN < dGhost };
  });
}

/** k escapes out of m informative scenes; "most" means more than half of them. */
export function escapeSummary(escapedFlags, informativeFlags) {
  const m = informativeFlags.filter(Boolean).length;
  const k = escapedFlags.filter((e, i) => e && informativeFlags[i]).length;
  return { k, m, most: m > 0 && k > m / 2, all: m > 0 && k === m };
}

/**
 * The ghost round: how well the sealed prediction (one theory) matched the drawing, and
 * whether it was the closest of all theories (a tie within the margin counts as a hit).
 */
export function ghostScore(stroke, predictedId, sceneId = 'sling') {
  const s = scenarioById[sceneId];
  const scale = sceneScale(s);
  const ds = THEORIES.map((t) => ({ id: t.id, d: curveDistance(stroke, toXY(modelPath(s, t.laws)), scale) })).sort((a, b) => a.d - b.d);
  const d = ds.find((x) => x.id === predictedId).d;
  return { d, match: matchPercent(d), closest: ds[0].id, hit: ds[0].id === predictedId || Math.abs(ds[0].d - d) < ESCAPE_MARGIN };
}

export const meanMatch = (rows, key) => Math.round(rows.reduce((a, r) => a + matchPercent(r[key]), 0) / rows.length);
