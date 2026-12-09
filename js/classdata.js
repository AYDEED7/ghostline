// Anonymous result codes and class statistics.
//
// A learner's report can produce a short "result code": the numbers from their session
// (diagnoses, ghost hit, transfer escapes, explanation tags) packed into one line of text.
// It holds no name, no free text and no drawings. The learner copies it to their teacher
// any way the class already uses (a form, the class chat); nothing is uploaded by
// Ghostline. The teacher dashboard decodes many codes and summarises the class.
//
// Format: GL1-<payload>-<checksum>
//   payload  compact JSON, base64 with '+' -> '_' and '/' -> '.', no padding
//   checksum 4 hex digits of FNV-1a over the payload (catches typos and truncation)

import { THEORIES } from './physics.js';
import { byPhase } from './scenarios.js';
import { informative, escapeSummary } from './scoring.js';

export const IDS = THEORIES.map((t) => t.id);
export const TRANSFER_IDS = byPhase('transfer').map((s) => s.id);
export const RETEST_IDS = byPhase('retest').map((s) => s.id);
export const VERDICTS = ['not-yet', 'partial', 'solid'];
export const CONCEPTS = ['inertia', 'noForceNeeded', 'straightLine', 'gravityOnly'];

const PREFIX = 'GL1';

export function sanitizeClassCode(raw) {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 16);
}

function checksum(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h >>> 16).toString(16).toUpperCase().padStart(4, '0');
}

const toB64 = (s) => btoa(s).replace(/\+/g, '_').replace(/\//g, '.').replace(/=+$/, '');
const fromB64 = (s) => atob(s.replace(/_/g, '+').replace(/\./g, '/'));
const idx = (id) => {
  const i = IDS.indexOf(id);
  if (i < 0) throw new Error(`unknown theory ${id}`);
  return i;
};
const pInts = (post) => IDS.map((id) => Math.round((post?.[id] ?? 0) * 100));
// Numbers from a code are clamped to their range; anything else becomes the fallback.
const num = (v, lo, hi, fallback = null) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fallback);
const pObj = (ints) => Object.fromEntries(IDS.map((id, i) => [id, num(Array.isArray(ints) ? ints[i] : 0, 0, 100, 0) / 100]));
const bit = (v) => (v ? 1 : 0);
export const today = (d = new Date()) => d.toISOString().slice(0, 10);

/**
 * Pack a session or retest result into a code.
 * session: { kind:'session', classCode, date, before, beforeP, beforeConfident, extraProbe,
 *            ghostHit, ghostMatch, after, afterP, afterConfident, escaped[3], matchReality[3],
 *            lawChanges, explanation:{verdict, concepts, source}|null, drawn, total }
 * retest:  { kind:'retest', classCode, date, days, before, thenEscaped, after, afterP,
 *            afterConfident, escaped[3], matchReality[3] }
 */
export function encodeResult(r) {
  const common = {
    v: 1,
    c: sanitizeClassCode(r.classCode),
    d: r.date || today(),
    b: idx(r.before),
    a: idx(r.after),
    ap: pInts(r.afterP),
    ac: bit(r.afterConfident),
    e: (r.escaped || []).map(bit),
    r: (r.matchReality || []).map((x) => Math.round(x)),
  };
  let o;
  if (r.kind === 'retest') {
    o = { ...common, k: 'r', days: Math.max(0, Math.round(r.days || 0)), t: r.thenEscaped ?? null };
  } else {
    const q = r.explanation
      ? [VERDICTS.indexOf(r.explanation.verdict), CONCEPTS.reduce((m, c, i) => m | (r.explanation.concepts?.[c] ? 1 << i : 0), 0), r.explanation.source === 'claude' ? 1 : 0]
      : null;
    o = {
      ...common,
      k: 's',
      bp: pInts(r.beforeP),
      bc: bit(r.beforeConfident),
      x: bit(r.extraProbe),
      g: r.ghostHit == null ? null : bit(r.ghostHit),
      gm: r.ghostMatch == null ? null : Math.round(r.ghostMatch),
      l: r.lawChanges ?? 0,
      q,
      m: r.drawn ?? 0,
      mt: r.total ?? 0,
    };
  }
  const payload = toB64(JSON.stringify(o));
  return `${PREFIX}-${payload}-${checksum(payload)}`;
}

/** Unpack a code. Throws an Error with a short, human-readable reason. */
export function decodeResult(code) {
  const m = /^GL1-([A-Za-z0-9_.]+)-([0-9A-Fa-f]{4})$/.exec(String(code).trim());
  if (!m) throw new Error('not a Ghostline result code');
  const [, payload, sum] = m;
  if (checksum(payload) !== sum.toUpperCase()) throw new Error('checksum does not match (mistyped or cut off?)');
  let o;
  try {
    o = JSON.parse(fromB64(payload));
  } catch {
    throw new Error('the code is damaged');
  }
  if (o.v !== 1 || !IDS[o.b] || !IDS[o.a] || !Array.isArray(o.e) || o.e.length !== 3) throw new Error('unsupported or damaged code');
  const base = {
    classCode: sanitizeClassCode(o.c),
    date: typeof o.d === 'string' && /^d{4}-d{2}-d{2}$/.test(o.d) ? o.d : '',
    before: IDS[o.b],
    after: IDS[o.a],
    afterP: pObj(o.ap),
    afterConfident: !!o.ac,
    escaped: o.e.map(Boolean),
    matchReality: (Array.isArray(o.r) ? o.r : []).slice(0, 3).map((v) => num(v, 0, 100)),
  };
  if (o.k === 'r') return { kind: 'retest', ...base, scenes: RETEST_IDS, days: num(o.days, 0, 3650, 0), thenEscaped: num(o.t, 0, 3) };
  if (o.k !== 's') throw new Error('unsupported or damaged code');
  return {
    kind: 'session',
    ...base,
    scenes: TRANSFER_IDS,
    beforeP: pObj(o.bp),
    beforeConfident: !!o.bc,
    extraProbe: !!o.x,
    ghostHit: o.g == null ? null : !!o.g,
    ghostMatch: num(o.gm, 0, 100),
    lawChanges: num(o.l, 0, 99, 0),
    explanation: Array.isArray(o.q)
      ? { verdict: VERDICTS[num(o.q[0], 0, 2, 0)], concepts: Object.fromEntries(CONCEPTS.map((c, i) => [c, !!(num(o.q[1], 0, 15, 0) & (1 << i))])), source: o.q[2] ? 'claude' : 'rubric' }
      : null,
    drawn: num(o.m, 0, 20, 0),
    total: num(o.mt, 0, 20, 0),
  };
}

/** Find every code in pasted text (any separators). Exact duplicates are counted once. */
export function parseCodes(text) {
  const tokens = String(text).match(/GL1-[^\s,;]+/g) || [];
  const seen = new Set();
  const records = [];
  const errors = [];
  let duplicates = 0;
  for (const raw of tokens) {
    // A code ends with its 4-digit checksum; anything after it (a full stop, a bracket from a
    // chat app) is ignored.
    const token = (/^GL1-[A-Za-z0-9_.]+-[0-9A-Fa-f]{4}/.exec(raw) || [raw])[0];
    if (seen.has(token)) {
      duplicates++;
      continue;
    }
    seen.add(token);
    try {
      records.push({ code: token, ...decodeResult(token) });
    } catch (e) {
      errors.push({ token: token.length > 24 ? `${token.slice(0, 24)}…` : token, reason: e.message });
    }
  }
  return { records, errors, duplicates, found: tokens.length };
}

const share = (n, d) => (d ? n / d : null);
const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Class summary. Every rate says what its denominator is, so small classes are not over-read. */
export function aggregate(records) {
  const S = records.filter((r) => r.kind === 'session');
  const R = records.filter((r) => r.kind === 'retest');
  const count = (arr, key) => Object.fromEntries(IDS.map((id) => [id, arr.filter((r) => r[key] === id).length]));
  // Escapes only count in scenes where the student's old theory and reality disagree.
  const infOf = (r) => r.scenes.map((id) => informative(id, r.before));
  const summary = (r) => escapeSummary(r.escaped, infOf(r));
  const nonNewton = S.filter((r) => r.before !== 'newton');
  const most = nonNewton.filter((r) => summary(r).most).length;
  const ghostRated = S.filter((r) => r.ghostHit !== null);
  const explained = S.filter((r) => r.explanation);
  const misconceptions = IDS.filter((id) => id !== 'newton').map((id) => [id, S.filter((r) => r.before === id).length]);
  misconceptions.sort((a, b) => b[1] - a[1]);

  const rNon = R.filter((r) => r.before !== 'newton');
  const rMost = rNon.filter((r) => summary(r).most).length;

  return {
    n: records.length,
    sessions: S.length,
    retests: R.length,
    before: count(S, 'before'),
    after: count(S, 'after'),
    transitions: Object.fromEntries(IDS.map((a) => [a, Object.fromEntries(IDS.map((b) => [b, S.filter((r) => r.before === a && r.after === b).length]))])),
    confidentBefore: { n: S.filter((r) => r.beforeConfident).length, of: S.length },
    ghostHit: { n: ghostRated.filter((r) => r.ghostHit).length, of: ghostRated.length, rate: share(ghostRated.filter((r) => r.ghostHit).length, ghostRated.length) },
    newtonBefore: { n: S.filter((r) => r.before === 'newton').length, of: S.length },
    newtonAfter: { n: S.filter((r) => r.after === 'newton').length, of: S.length },
    escape: { most, of: nonNewton.length, rate: share(most, nonNewton.length) },
    perScene: TRANSFER_IDS.map((id, i) => ({ id, escaped: nonNewton.filter((r) => informative(id, r.before) && r.escaped[i]).length, of: nonNewton.filter((r) => informative(id, r.before)).length, meanReality: S.length ? Math.round(S.reduce((a, r) => a + (r.matchReality[i] || 0), 0) / S.length) : null })),
    explanation: {
      of: S.length,
      n: explained.length,
      concepts: Object.fromEntries(CONCEPTS.map((c) => [c, explained.filter((r) => r.explanation.concepts[c]).length])),
      verdicts: Object.fromEntries(VERDICTS.map((v) => [v, explained.filter((r) => r.explanation.verdict === v).length])),
    },
    dominant: misconceptions[0] && misconceptions[0][1] > 0 ? misconceptions[0][0] : null,
    retest: {
      n: R.length,
      medianDays: median(R.map((r) => r.days)),
      newtonNow: { n: R.filter((r) => r.after === 'newton').length, of: R.length },
      escape: { most: rMost, of: rNon.length, rate: share(rMost, rNon.length) },
    },
  };
}

/** One row per code, for a spreadsheet. */
export function toCSV(records) {
  const head = ['kind', 'class', 'date', 'days_since_session', 'before', 'after', 'after_confident', 'ghost_hit', 'ghost_match', 'escaped_1', 'escaped_2', 'escaped_3', 'reality_1', 'reality_2', 'reality_3', 'law_changes', 'explanation_verdict', ...CONCEPTS.map((c) => `concept_${c}`), ...IDS.map((id) => `p_before_${id}`), ...IDS.map((id) => `p_after_${id}`)];
  const cell = (v) => (v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const rows = records.map((r) => [
    r.kind,
    r.classCode,
    r.date,
    r.kind === 'retest' ? r.days : '',
    r.before,
    r.after,
    r.afterConfident ? 1 : 0,
    r.kind === 'session' && r.ghostHit !== null ? (r.ghostHit ? 1 : 0) : '',
    r.kind === 'session' ? r.ghostMatch : '',
    ...r.escaped.map((e) => (e ? 1 : 0)),
    ...r.matchReality,
    r.kind === 'session' ? r.lawChanges : '',
    r.explanation ? r.explanation.verdict : '',
    ...CONCEPTS.map((c) => (r.explanation ? (r.explanation.concepts[c] ? 1 : 0) : '')),
    ...IDS.map((id) => (r.beforeP ? r.beforeP[id] : '')),
    ...IDS.map((id) => r.afterP[id]),
  ]);
  return [head, ...rows].map((row) => row.map(cell).join(',')).join('\n');
}

// Exported for tests.
export { checksum as checksumOf, toB64 };
