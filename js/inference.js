// Ghostline inference: which intuitive theory produced this drawing?
//
// For every candidate theory we simulate the scene, then measure how far the
// learner's drawn path is from the simulated one (a symmetric "chamfer" distance on
// arc-length-resampled curves, normalised by the scene size). Distances become
// likelihoods under a Gaussian noise model; likelihoods across items multiply into
// a posterior over theories. No language model is involved: the diagnosis is
// deterministic, inspectable and reproducible.

import { THEORIES, simulate } from './physics.js';

export const SIGMA = 0.07; // drawing noise, as a fraction of the scene's larger side
export const MAX_D = 0.3; // distances are capped so one wild stroke cannot dominate
export const CONFIDENT = 0.7; // posterior needed before the ghost commits to one theory
const N = 64;

const pathCache = new Map();

/** Simulated path for a theory (or any set of laws) in a scene, memoised. */
export function modelPath(scenario, laws) {
  const key = `${scenario.id}|${laws.inertia}|${laws.curve}|${laws.fling}`;
  if (!pathCache.has(key)) pathCache.set(key, simulate(scenario, laws));
  return pathCache.get(key);
}

export function sceneScale(scenario) {
  const b = scenario.bounds;
  return Math.max(b.xmax - b.xmin, b.ymax - b.ymin);
}

export function resample(points, n = N) {
  const pts = points.map((p) => [p.x ?? p[0], p.y ?? p[1]]);
  if (pts.length === 0) return [];
  if (pts.length === 1) return Array.from({ length: n }, () => pts[0]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const total = cum[cum.length - 1];
  if (total === 0) return Array.from({ length: n }, () => pts[0]);
  const out = [];
  let j = 1;
  for (let k = 0; k < n; k++) {
    const s = (total * k) / (n - 1);
    while (j < cum.length - 1 && cum[j] < s) j++;
    const seg = cum[j] - cum[j - 1] || 1;
    const f = Math.min(1, Math.max(0, (s - cum[j - 1]) / seg));
    out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * f, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * f]);
  }
  return out;
}

function pointSegDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function meanDistToPolyline(pts, poly) {
  let sum = 0;
  for (const p of pts) {
    let best = Infinity;
    for (let i = 1; i < poly.length; i++) best = Math.min(best, pointSegDist(p, poly[i - 1], poly[i]));
    if (poly.length === 1) best = Math.hypot(p[0] - poly[0][0], p[1] - poly[0][1]);
    sum += best;
  }
  return sum / pts.length;
}

/** Symmetric chamfer distance between two curves, as a fraction of the scene size. */
export function curveDistance(a, b, scale) {
  const A = resample(a);
  const B = resample(b);
  return (0.5 * (meanDistToPolyline(A, B) + meanDistToPolyline(B, A))) / scale;
}

/** Make sure a learner stroke starts at the release point (people begin a little off). */
export function anchorStroke(stroke, scenario) {
  const p0 = scenario.release.p;
  if (!stroke.length) return [p0];
  const first = stroke[0];
  const gap = Math.hypot(first[0] - p0[0], first[1] - p0[1]) / sceneScale(scenario);
  return gap > 0.015 ? [p0, ...stroke] : stroke;
}

/** Fit of one drawing against every theory: [{id, d, fit}] sorted best first. */
export function scoreDrawing(scenario, stroke) {
  const scale = sceneScale(scenario);
  const s = anchorStroke(stroke, scenario);
  return THEORIES.map((th) => {
    const d = curveDistance(s, modelPath(scenario, th.laws), scale);
    return { id: th.id, d, fit: matchPercent(d) };
  }).sort((x, y) => x.d - y.d);
}

/** Human-readable closeness of two curves: 100% identical, 0% at or beyond 0.2 of the scene. */
export function matchPercent(d) {
  return Math.round(Math.max(0, 1 - d / 0.2) * 100);
}

/**
 * Posterior over theories after a list of drawings.
 * items: [{scenario, stroke}]  ->  {posterior: {id: p}, ranked: [{id,p}], perItem: [...]}
 */
export function infer(items, { sigma = SIGMA, prior } = {}) {
  const logp = Object.fromEntries(THEORIES.map((t) => [t.id, Math.log(prior?.[t.id] ?? 1 / THEORIES.length)]));
  const perItem = [];
  for (const { scenario, stroke } of items) {
    const scores = scoreDrawing(scenario, stroke);
    perItem.push({ scenarioId: scenario.id, scores });
    for (const s of scores) {
      const d = Math.min(s.d, MAX_D);
      logp[s.id] += -(d * d) / (2 * sigma * sigma);
    }
  }
  const max = Math.max(...Object.values(logp));
  let z = 0;
  const post = {};
  for (const [id, lp] of Object.entries(logp)) {
    post[id] = Math.exp(lp - max);
    z += post[id];
  }
  for (const id of Object.keys(post)) post[id] /= z;
  const ranked = Object.entries(post)
    .map(([id, p]) => ({ id, p }))
    .sort((a, b) => b.p - a.p);
  const top = ranked[0].id;

  // Two honesty checks before the engine is allowed to commit to a diagnosis:
  // 1. consistency: the top theory must explain (nearly) best on most drawings,
  //    not win on one and lose on the rest.
  // 2. fit: the top theory must actually be close to the drawings. If nothing we
  //    know fits, say so instead of picking the least-bad label.
  let agree = 0;
  let fitSum = 0;
  for (const it of perItem) {
    const best = it.scores[0].d;
    const mine = it.scores.find((s) => s.id === top).d;
    if (mine - best <= CONSISTENCY_TOL) agree++;
    fitSum += mine;
  }
  const consistency = perItem.length ? agree / perItem.length : 0;
  const meanFit = perItem.length ? fitSum / perItem.length : Infinity;
  const reasons = [];
  if (ranked[0].p < CONFIDENT) reasons.push('close-call');
  if (consistency < MIN_CONSISTENCY) reasons.push('inconsistent');
  if (meanFit > MAX_FIT) reasons.push('no-theory-fits');
  return {
    posterior: post,
    ranked,
    perItem,
    consistency,
    meanFit,
    reasons,
    confident: reasons.length === 0,
  };
}

export const CONSISTENCY_TOL = 0.03;
export const MIN_CONSISTENCY = 0.75;
export const MAX_FIT = 0.11;

/** Expected information from adding a scene: how differently would the top theories draw it? */
export function separation(scenario, idA, idB) {
  const A = THEORIES.find((t) => t.id === idA).laws;
  const B = THEORIES.find((t) => t.id === idB).laws;
  return curveDistance(modelPath(scenario, A), modelPath(scenario, B), sceneScale(scenario));
}
