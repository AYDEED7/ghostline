import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEORIES, theoryById } from '../js/physics.js';
import { infer, modelPath, separation } from '../js/inference.js';
import { scenarioById, byPhase } from '../js/scenarios.js';
import { escapeRows, escapeSummary, informative, ghostScore } from '../js/scoring.js';
import { encodeResult, decodeResult, parseCodes, aggregate, toCSV, sanitizeClassCode } from '../js/classdata.js';
import { rng, NOISE, drawLike, lawsOf } from '../js/synthetic.js';

const toXY = (path) => path.map((p) => [p.x, p.y]);
const IDS = THEORIES.map((t) => t.id);
const RETEST = byPhase('retest').map((s) => s.id);
const TRANSFER = byPhase('transfer').map((s) => s.id);
const drawingsOf = (ids, theory) => Object.fromEntries(ids.map((id) => [id, toXY(modelPath(scenarioById[id], theoryById[theory].laws))]));

// ---------- retention-check scenes ----------
test('every pair of theories draws a clearly different path in at least one retention scene', () => {
  for (let a = 0; a < IDS.length; a++) {
    for (let b = a + 1; b < IDS.length; b++) {
      const best = Math.max(...RETEST.map((id) => separation(scenarioById[id], IDS[a], IDS[b])));
      assert.ok(best > 0.03, `${IDS[a]} vs ${IDS[b]}: ${best.toFixed(3)}`);
    }
  }
});

test('noisy drawings on the retention scenes are diagnosed as the theory that drew them', () => {
  const rand = rng(7);
  for (const id of IDS) {
    let right = 0;
    for (let i = 0; i < 20; i++) {
      const items = RETEST.map((sid) => ({ scenario: scenarioById[sid], stroke: drawLike(scenarioById[sid], lawsOf(id), NOISE.typical, rand) }));
      if (infer(items).ranked[0].id === id) right++;
    }
    assert.ok(right >= 18, `${id}: ${right}/20`);
  }
});

// ---------- escapes only count where the ghost and reality disagree ----------
test('a scene is informative only where the old theory and reality draw different paths', () => {
  assert.equal(informative('ledge', 'curve'), false, 'curve memory = Newton off a ledge');
  assert.equal(informative('drone', 'centrifugal'), false);
  assert.equal(informative('wheel', 'curve'), true);
  assert.equal(informative('wheel', 'centrifugal'), true);
  for (const id of TRANSFER) assert.equal(informative(id, 'impetus'), true);
  for (const id of TRANSFER) assert.equal(informative(id, 'newton'), false);
});

test('a Newtonian drawing escapes the old ghost wherever escaping is possible', () => {
  const newtonDrawings = drawingsOf(TRANSFER, 'newton');
  const imp = escapeRows(TRANSFER, newtonDrawings, 'impetus');
  assert.deepEqual(escapeSummary(imp.map((r) => r.escaped), imp.map((r) => r.informative)), { k: 3, m: 3, most: true, all: true });
  const cur = escapeRows(TRANSFER, newtonDrawings, 'curve');
  assert.deepEqual(escapeSummary(cur.map((r) => r.escaped), cur.map((r) => r.informative)), { k: 1, m: 1, most: true, all: true });
  const stay = escapeRows(TRANSFER, drawingsOf(TRANSFER, 'impetus'), 'impetus');
  assert.equal(stay.filter((r) => r.escaped).length, 0, 'drawing the old theory again escapes nothing');
});

test('the ghost round scores a hit when the drawing follows the predicted theory', () => {
  const stroke = toXY(modelPath(scenarioById.sling, theoryById.centrifugal.laws));
  assert.equal(ghostScore(stroke, 'centrifugal').hit, true);
  assert.equal(ghostScore(stroke, 'newton').hit, false);
});

// ---------- result codes ----------
const session = {
  kind: 'session',
  classCode: '9b phys',
  before: 'impetus',
  beforeP: { impetus: 0.87, aristotle: 0.12, newton: 0.01 },
  beforeConfident: true,
  extraProbe: false,
  ghostHit: true,
  ghostMatch: 98,
  after: 'newton',
  afterP: { newton: 0.56, impetus: 0.37 },
  afterConfident: false,
  escaped: [true, true, false],
  matchReality: [90, 85, 40],
  lawChanges: 2,
  explanation: { verdict: 'solid', concepts: { inertia: true, gravityOnly: true }, source: 'rubric' },
  drawn: 7,
  total: 7,
};

test('a session result code round-trips and carries no free text', () => {
  const code = encodeResult(session);
  assert.match(code, /^GL1-[A-Za-z0-9_.]+-[0-9A-F]{4}$/);
  const r = decodeResult(code);
  assert.equal(r.kind, 'session');
  assert.equal(r.classCode, '9BPHYS');
  assert.equal(r.before, 'impetus');
  assert.equal(r.after, 'newton');
  assert.equal(r.beforeP.impetus, 0.87);
  assert.deepEqual(r.escaped, [true, true, false]);
  assert.deepEqual(r.explanation.concepts, { inertia: true, noForceNeeded: false, straightLine: false, gravityOnly: true });
  const raw = JSON.parse(atob(code.split('-')[1].replace(/_/g, '+').replace(/\./g, '/')));
  assert.deepEqual(Object.keys(raw).sort(), ['a', 'ac', 'ap', 'b', 'bc', 'bp', 'c', 'd', 'e', 'g', 'gm', 'k', 'l', 'm', 'mt', 'q', 'r', 'v', 'x'].sort());
});

test('a retest code round-trips', () => {
  const r = decodeResult(encodeResult({ kind: 'retest', classCode: '9B', days: 8, before: 'curve', thenEscaped: 1, after: 'newton', afterP: { newton: 0.9 }, afterConfident: true, escaped: [true, false, false], matchReality: [95, 93, 90] }));
  assert.equal(r.kind, 'retest');
  assert.equal(r.days, 8);
  assert.equal(r.thenEscaped, 1);
  assert.deepEqual(r.scenes, RETEST);
});

test('damaged codes are rejected with a reason, and pasted text is parsed forgivingly', () => {
  const code = encodeResult(session);
  const typo = code.slice(0, 20) + (code[20] === 'A' ? 'B' : 'A') + code.slice(21);
  assert.throws(() => decodeResult(typo), /checksum/);
  assert.throws(() => decodeResult('hello'), /not a Ghostline/);
  const p = parseCodes(`Ali: ${code}.\nBen (${code})\n${typo}\nnothing here GL1-x-ZZZZ`);
  assert.equal(p.records.length, 1);
  assert.equal(p.duplicates, 1);
  assert.equal(p.errors.length, 2);
});

test('class codes are reduced to safe labels', () => {
  assert.equal(sanitizeClassCode(' 9b <script> phys '), '9BSCRIPTPHYS');
  assert.equal(sanitizeClassCode('--a--b--'), 'A-B');
  assert.equal(sanitizeClassCode(null), '');
});

// ---------- class summary ----------
test('the class summary counts students and escapes on informative scenes only', () => {
  const recs = [
    session,
    { ...session, before: 'curve', after: 'newton', escaped: [false, true, false] }, // only the wheel can show an escape: 1 of 1
    { ...session, before: 'newton', after: 'newton', escaped: [false, false, false], ghostHit: false },
    { kind: 'retest', classCode: '9B', days: 7, before: 'impetus', thenEscaped: 2, after: 'impetus', afterP: { impetus: 1 }, afterConfident: true, escaped: [false, false, false], matchReality: [10, 10, 10] },
  ].map((r) => decodeResult(encodeResult(r)));
  const A = aggregate(recs);
  assert.equal(A.sessions, 3);
  assert.equal(A.retests, 1);
  assert.equal(A.before.impetus, 1);
  assert.equal(A.before.curve, 1);
  assert.equal(A.after.newton, 3);
  assert.deepEqual(A.ghostHit, { n: 2, of: 3, rate: 2 / 3 });
  assert.equal(A.escape.of, 2);
  assert.equal(A.escape.most, 2, 'impetus 2 of 3, curve 1 of 1');
  assert.deepEqual(A.perScene.map((s) => [s.escaped, s.of]), [[1, 1], [2, 2], [0, 1]]);
  assert.equal(A.retest.escape.most, 0);
  assert.equal(A.dominant, 'impetus');
  const csv = toCSV(recs).split('\n');
  assert.equal(csv.length, 5);
  assert.ok(csv[0].startsWith('kind,class,date'));
});

test('a hand-made code cannot smuggle text or wild numbers into the dashboard or CSV', async () => {
  const { checksumOf, toB64 } = await import('../js/classdata.js');
  const payload = toB64(JSON.stringify({ v: 1, k: 's', c: '=HYPERLINK("x")', d: '<b>', b: 1, a: 0, ap: ['=1+1', 1e9], e: [1, 0, 0], r: ['=cmd', 500, -3], gm: 'x', l: 1e9, q: ['length', 1e9, 0], m: 'a', mt: 7 }));
  const r = decodeResult(`GL1-${payload}-${checksumOf(payload)}`);
  assert.equal(r.classCode, 'HYPERLINKX');
  assert.equal(r.date, '');
  assert.deepEqual(r.matchReality, [null, 100, 0]);
  assert.equal(r.afterP.newton, 0);
  assert.equal(r.afterP.impetus, 1);
  assert.equal(r.ghostMatch, null);
  assert.equal(r.lawChanges, 99);
  assert.equal(r.explanation.verdict, 'not-yet');
  assert.ok(!/[=<"]/.test(toCSV([r]).split('\n')[1]));
});
