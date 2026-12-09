import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate, THEORIES, theoryById, theoryForLaws } from '../js/physics.js';
import { infer, modelPath, anchorStroke, curveDistance, sceneScale, resample } from '../js/inference.js';
import { scenarioById, byPhase } from '../js/scenarios.js';
import { analyzeExplanationLocally } from '../js/coach-rubric.js';

const toXY = (path) => path.map((p) => [p.x, p.y]);
const last = (a) => a[a.length - 1];

test('Newtonian ball off a table lands at the analytic range', () => {
  const s = scenarioById.table;
  const end = last(simulate(s, theoryById.newton.laws));
  const t = Math.sqrt((2 * 0.92) / 9.8);
  assert.ok(Math.abs(end.x - 1.8 * t) / (1.8 * t) < 0.01, `range ${end.x}`);
  assert.equal(end.y, 0);
});

test('fading impetus lands short of Newton, and "motion needs a mover" drops almost straight down', () => {
  const s = scenarioById.plane;
  const newton = last(simulate(s, theoryById.newton.laws)).x;
  const fade = last(simulate(s, theoryById.impetus.laws)).x;
  const stop = last(simulate(s, theoryById.aristotle.laws)).x;
  assert.ok(fade < newton * 0.5);
  assert.ok(stop < fade * 0.5);
  assert.ok(stop < 40);
});

test('outward fling leaves the sling radially; Newton leaves along the tangent', () => {
  const s = scenarioById.sling;
  const [x0, y0] = s.release.p;
  const n = simulate(s, theoryById.newton.laws)[50];
  const c = simulate(s, theoryById.centrifugal.laws)[50];
  assert.ok(n.x > x0 && Math.abs(n.y - y0) < 1e-9, 'Newton moves along +x');
  assert.ok(c.y > y0 && Math.abs(c.x - x0) < 1e-9, 'fling moves along +y (away from centre)');
});

test('every theory has a unique set of laws', () => {
  const keys = new Set(THEORIES.map((t) => JSON.stringify(t.laws)));
  assert.equal(keys.size, THEORIES.length);
  assert.equal(theoryForLaws({ inertia: 'keep', curve: false, fling: false }).id, 'newton');
  assert.equal(theoryForLaws({ inertia: 'stop', curve: true, fling: true }), null);
});

test('a perfect drawing of each theory is diagnosed as that theory, confidently', () => {
  for (const th of THEORIES) {
    const items = byPhase('probe').map((s) => ({ scenario: s, stroke: toXY(modelPath(s, th.laws)) }));
    const r = infer(items);
    assert.equal(r.ranked[0].id, th.id, `expected ${th.id}, got ${r.ranked[0].id}`);
    assert.ok(r.confident, `${th.id} should be confident: ${r.reasons}`);
  }
});

test('contradictory drawings are not given a confident diagnosis', () => {
  const pick = { tube: 'centrifugal', table: 'aristotle', plane: 'newton' };
  const items = byPhase('probe').map((s) => ({ scenario: s, stroke: toXY(modelPath(s, theoryById[pick[s.id]].laws)) }));
  const r = infer(items);
  assert.equal(r.confident, false);
  assert.ok(r.reasons.includes('inconsistent'));
});

test('a scribble that matches no theory is flagged as no-theory-fits', () => {
  const s = scenarioById.table;
  const [x, y] = s.release.p;
  const scribble = [[x, y], [x - 0.5, y + 0.4], [x - 0.8, y + 0.5], [x - 0.85, y + 0.55]];
  const r = infer(byPhase('probe').map((sc) => ({ scenario: sc, stroke: sc.id === 'table' ? scribble : [[sc.release.p[0] - 0.3 * sceneScale(sc), sc.release.p[1] + 0.3 * sceneScale(sc)]] })));
  assert.equal(r.confident, false);
});

test('strokes that start away from the ball are anchored to the release point', () => {
  const s = scenarioById.table;
  const stroke = [[0.3, 0.9], [0.5, 0.5]];
  assert.deepEqual(anchorStroke(stroke, s)[0], s.release.p);
});

test('curve distance is zero for identical curves and symmetric', () => {
  const s = scenarioById.tube;
  const a = toXY(modelPath(s, theoryById.newton.laws));
  const b = toXY(modelPath(s, theoryById.curve.laws));
  assert.ok(curveDistance(a, a, 1) < 1e-9);
  assert.ok(Math.abs(curveDistance(a, b, 1) - curveDistance(b, a, 1)) < 1e-9);
  assert.equal(resample(a, 10).length, 10);
});

test('consequence: under fading impetus the Moon falls into Earth; under Newton it completes an orbit', () => {
  const s = scenarioById.orbit;
  const n = simulate(s, theoryById.newton.laws);
  const f = simulate(s, theoryById.impetus.laws);
  const r = (p) => Math.hypot(p.x, p.y);
  assert.ok(Math.abs(r(last(n)) - 0.95) < 0.02, 'Newtonian orbit stays at radius');
  assert.ok(r(last(f)) <= 0.23, 'impetus moon hits Earth');
});

test('offline rubric recognises inertia and flags "runs out" reasoning', () => {
  const good = analyzeExplanationLocally('Once it leaves the tube nothing pushes it sideways, so it just keeps going straight at the same speed. Inertia.');
  assert.ok(good.concepts.inertia);
  assert.equal(good.misconceptions.length, 0);
  const bad = analyzeExplanationLocally('The force from the throw runs out so it slows down and curves.');
  assert.ok(bad.misconceptions.some((m) => m.id === 'impetus'));
});
