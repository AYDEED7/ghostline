// Synthetic learners: simulated people who hold a known theory and draw it imperfectly.
// Used to test whether the inference engine can recover a theory it was not told.

import { THEORIES, simulate } from '../js/physics.js';
import { modelPath, resample, sceneScale } from '../js/inference.js';

export function rng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export const NOISE = {
  careful: { wobble: 0.01, rotateDeg: 4, lengthMin: 0.85, lengthMax: 1.1, startJitter: 0.01 },
  typical: { wobble: 0.025, rotateDeg: 8, lengthMin: 0.65, lengthMax: 1.2, startJitter: 0.02 },
  sloppy: { wobble: 0.045, rotateDeg: 14, lengthMin: 0.45, lengthMax: 1.35, startJitter: 0.035 },
};

/**
 * A human-like drawing of `laws` in `scenario`: wrong length, slightly rotated,
 * wobbly, starting a little off the release point.
 */
export function drawLike(scenario, laws, noise, rand, simOpts) {
  const scale = sceneScale(scenario);
  const truth = resample(simOpts ? simulate(scenario, laws, simOpts) : modelPath(scenario, laws), 80);
  const keep = noise.lengthMin + rand() * (noise.lengthMax - noise.lengthMin);
  let pts = truth.slice(0, Math.max(3, Math.round(truth.length * Math.min(1, keep))));
  // over-long drawings continue in the final direction
  if (keep > 1 && pts.length >= 2) {
    const a = pts[pts.length - 2];
    const b = pts[pts.length - 1];
    const extra = Math.round((keep - 1) * truth.length);
    for (let i = 1; i <= extra; i++) pts.push([b[0] + (b[0] - a[0]) * i, b[1] + (b[1] - a[1]) * i]);
  }
  const [ox, oy] = pts[0];
  const ang = ((rand() * 2 - 1) * noise.rotateDeg * Math.PI) / 180;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const f1 = 1 + rand() * 2;
  const f2 = 3 + rand() * 3;
  const p1 = rand() * 6.28;
  const p2 = rand() * 6.28;
  const amp = noise.wobble * scale;
  const jx = (rand() * 2 - 1) * noise.startJitter * scale;
  const jy = (rand() * 2 - 1) * noise.startJitter * scale;
  const n = pts.length;
  return pts.map(([x, y], i) => {
    const u = i / Math.max(1, n - 1);
    let dx = x - ox;
    let dy = y - oy;
    [dx, dy] = [dx * c - dy * s, dx * s + dy * c];
    const w = amp * (Math.sin(f1 * 6.28 * u + p1) * 0.7 + Math.sin(f2 * 6.28 * u + p2) * 0.3) * u;
    return [ox + dx + jx + w * 0.7, oy + dy + jy + w * 0.7];
  });
}

export const THEORY_IDS = THEORIES.map((t) => t.id);
export const lawsOf = (id) => THEORIES.find((t) => t.id === id).laws;
