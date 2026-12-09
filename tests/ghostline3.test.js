import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEORIES, theoryById } from '../js/physics.js';
import { SCENARIOS } from '../js/scenarios.js';
import { modelPath, separation } from '../js/inference.js';
import { drawingEvidence, summarize, testable, compact, expand, sayDo, LAW_IDS, NEWTON_LAWS } from '../js/handmodel.js';
import { generate, FAMILIES } from '../js/generator.js';
import { chooseRound, scoreRound, nextLevel, ghostStrength, finished, calibration, targetLaws } from '../js/duel.js';
import { analyzeExplanationLocally, cleanHand } from '../js/coach-rubric.js';
import { rng, NOISE, drawLike } from '../js/synthetic.js';

const toXY = (p) => p.map((q) => [q.x, q.y]);
const DRAWABLE = SCENARIOS.filter((s) => s.phase !== 'consequence');
const entry = (s, stroke, phase = 'duel', confidence = null) => ({ sceneId: s.id, title: s.title, phase, confidence, evidence: drawingEvidence(s, stroke) });

// ---------- hand model ----------
test('the hand model reads every law correctly from a perfect drawing of every theory', () => {
  for (const s of DRAWABLE) {
    for (const t of THEORIES) {
      const ev = drawingEvidence(s, toXY(modelPath(s, t.laws)));
      for (const law of LAW_IDS) {
        const e = ev.laws[law];
        if (!e.testable || e.verdict === 'unclear') continue;
        assert.equal(e.verdict, t.laws[law] === NEWTON_LAWS[law] ? 'newton' : 'old', `${s.id} ${t.id} ${law}`);
      }
    }
  }
});

test('laws are only tested where a scene can show them', () => {
  const side = SCENARIOS.find((s) => s.id === 'table');
  const top = SCENARIOS.find((s) => s.id === 'tube');
  assert.equal(testable(side, 'inertia'), true);
  assert.equal(testable(side, 'curve'), false, 'nothing to remember off a table');
  assert.equal(testable(side, 'fling'), false);
  assert.equal(testable(top, 'curve'), true);
  assert.equal(testable(top, 'inertia'), false, 'a short line from above could just be a short drawing');
});

test('noisy drawings rarely give the wrong law verdict', () => {
  const rand = rng(3);
  let wrong = 0;
  let total = 0;
  for (const s of DRAWABLE) {
    for (const t of THEORIES) {
      for (let i = 0; i < 6; i++) {
        const ev = drawingEvidence(s, drawLike(s, t.laws, NOISE.typical, rand));
        for (const law of LAW_IDS) {
          const e = ev.laws[law];
          if (!e.testable || e.verdict === 'unclear') continue;
          total++;
          if (e.verdict !== (t.laws[law] === NEWTON_LAWS[law] ? 'newton' : 'old')) wrong++;
        }
      }
    }
  }
  assert.ok(wrong / total < 0.02, `${wrong}/${total}`);
});

test('the hand model separates a learner who fixed one law but kept another', () => {
  const by = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));
  // Fading impetus at first, then Newtonian side views but still curving from above.
  const entries = [
    entry(by.table, toXY(modelPath(by.table, theoryById.impetus.laws)), 'probe'),
    entry(by.tube, toXY(modelPath(by.tube, theoryById.impetus.laws)), 'probe'),
    entry(by.ledge, toXY(modelPath(by.ledge, theoryById.newton.laws)), 'transfer'),
    entry(by.drone, toXY(modelPath(by.drone, theoryById.newton.laws)), 'transfer'),
    entry(by.plane, toXY(modelPath(by.plane, theoryById.newton.laws)), 'transfer'),
    entry(by.wheel, toXY(modelPath(by.wheel, theoryById.curve.laws)), 'transfer', 'sure'),
  ];
  const h = summarize(entries);
  assert.equal(h.inertia.status, 'solid');
  assert.equal(h.curve.status, 'old');
  assert.equal(h.curve.strong, true, 'drawn wrong while sure');
  assert.equal(h.fling.status, 'solid');
  assert.equal(summarize([]).inertia.status, 'untested');
});

test('the saved hand model round-trips and ignores junk', () => {
  const by = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));
  const entries = [entry(by.table, toXY(modelPath(by.table, theoryById.aristotle.laws)), 'probe', 'sure'), entry(by.wheel, toXY(modelPath(by.wheel, theoryById.centrifugal.laws)))];
  const back = expand(JSON.parse(JSON.stringify(compact(entries))));
  const a = summarize(entries);
  const b = summarize(back);
  for (const law of LAW_IDS) assert.equal(b[law].status, a[law].status, law);
  assert.equal(back[0].confidence, 'sure');
  assert.deepEqual(expand('nope'), []);
  assert.equal(expand([{ l: 'zz,<b>,9', p: 'hack', t: 'x'.repeat(500) }])[0].title.length, 80);
});

test('say vs do flags words that are right while the hand is not', () => {
  const by = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));
  const hand = summarize([entry(by.wheel, toXY(modelPath(by.wheel, theoryById.curve.laws))), entry(by.tube, toXY(modelPath(by.tube, theoryById.curve.laws)))]);
  const words = analyzeExplanationLocally('It keeps moving in a straight line because nothing pushes it.');
  const rows = Object.fromEntries(sayDo(words, hand).map((r) => [r.law, r]));
  assert.equal(rows.curve.say, 'right');
  assert.equal(rows.curve.gap, 'says-not-draws');
  const vague = analyzeExplanationLocally('it just goes there');
  assert.equal(vague.clarity, 'ambiguous');
  assert.ok(sayDo(vague, hand).every((r) => r.say === 'unclear'));
});

test('the coach aims its question at a law the drawings still get wrong', () => {
  const r = analyzeExplanationLocally('Gravity only pulls it down.', { inertia: 'solid', curve: 'old', fling: 'solid' });
  assert.equal(r.focus, 'curve');
  assert.match(r.question, /sideways/);
  assert.deepEqual(cleanHand({ inertia: 'old', curve: 'nonsense', extra: 'x' }), { inertia: 'old' });
  assert.equal(cleanHand('x'), null);
});

// ---------- generated situations ----------
test('generated situations are valid, varied and testable', () => {
  for (const family of Object.keys(FAMILIES)) {
    const titles = new Set();
    for (let seed = 1; seed <= 12; seed++) {
      const s = generate(family, seed);
      titles.add(s.title);
      const b = s.bounds;
      assert.ok(Math.abs((b.xmax - b.xmin) / (b.ymax - b.ymin) - 1.5) < 1e-6, `${s.id} is 3:2`);
      const [x, y] = s.release.p;
      assert.ok(x > b.xmin && x < b.xmax && y > b.ymin && y < b.ymax, `${s.id} release inside the picture`);
      assert.ok(modelPath(s, NEWTON_LAWS).length > 20, `${s.id} path`);
      for (const law of FAMILIES[family].laws) {
        if (family !== 'wheel' && family !== 'sling' && law === 'fling') continue;
        assert.ok(testable(s, law) || law === 'fling', `${s.id} tests ${law}`);
      }
    }
    assert.ok(titles.size >= 2, `${family} has more than one story`);
  }
});

// ---------- the duel ----------
test('the duel targets the laws where the ghost is wrong, and its scenes keep ghost and reality apart', () => {
  assert.deepEqual(targetLaws('impetus').sort(), ['curve', 'inertia']);
  assert.deepEqual(targetLaws('centrifugal'), ['fling']);
  assert.equal(targetLaws('newton').length, 3);
  for (const ghost of THEORIES.map((t) => t.id).filter((id) => id !== 'newton')) {
    for (let level = 1; level <= 3; level++) {
      const r = chooseRound({ ghostId: ghost, hand: summarize([]), history: [], level, seedBase: 77 });
      assert.ok(targetLaws(ghost).includes(r.law));
      assert.ok(testable(r.scenario, r.law), `${ghost} L${level} tests ${r.law}`);
      assert.ok(separation(r.scenario, ghost, 'newton') >= 0.026, `${ghost} L${level} separation`);
    }
  }
});

test('the duel scores drawings fairly and adapts its level', () => {
  const rand = rng(5);
  for (const ghost of ['impetus', 'aristotle', 'curve', 'centrifugal']) {
    for (let i = 0; i < 6; i++) {
      const r = chooseRound({ ghostId: ghost, hand: summarize([]), history: [], level: 1 + (i % 3), seedBase: 300 + i });
      assert.equal(scoreRound(r.scenario, drawLike(r.scenario, NEWTON_LAWS, NOISE.typical, rand), ghost).win, true, `${ghost} newton drawing`);
      assert.equal(scoreRound(r.scenario, drawLike(r.scenario, theoryById[ghost].laws, NOISE.typical, rand), ghost).win, false, `${ghost} ghost drawing`);
    }
  }
  const W = (level) => ({ win: true, level });
  assert.equal(nextLevel(1, [W(1), W(1)]), 2);
  assert.equal(nextLevel(2, [W(1), W(2)]), 2, 'two wins at the same level are needed');
  assert.equal(nextLevel(2, [W(2), { win: false, level: 2 }]), 1);
  assert.equal(ghostStrength([]), 1);
  assert.equal(ghostStrength([{ win: false }, { win: true }, { win: true }, { win: true }, { win: true }]), 0);
  assert.deepEqual(calibration([{ win: false, confidence: 'sure' }, { win: true, confidence: 'unsure' }]), { sureRight: 0, sureWrong: 1, unsureRight: 1, unsureWrong: 0 });
});

test('a learner who has really changed reaches mastery; one who has not does not', () => {
  for (const [ghost, draws, expect] of [
    ['impetus', 'newton', 'mastered'],
    ['centrifugal', 'newton', 'mastered'],
    ['impetus', 'impetus', 'limit'],
  ]) {
    const rand = rng(17);
    let level = 1;
    const history = [];
    const entries = [];
    let end = null;
    while (!end) {
      const r = chooseRound({ ghostId: ghost, hand: summarize(entries), history, level, seedBase: 9 });
      const stroke = drawLike(r.scenario, theoryById[draws].laws, NOISE.typical, rand);
      const sc = scoreRound(r.scenario, stroke, ghost);
      entries.push(entry(r.scenario, stroke, 'duel', 'sure'));
      history.push({ law: r.law, family: r.family, title: r.scenario.title, win: sc.win, level });
      level = nextLevel(level, history);
      end = finished(ghost, summarize(entries), history);
    }
    assert.equal(end, expect, `${ghost} drawing ${draws}`);
  }
});
