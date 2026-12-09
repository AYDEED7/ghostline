// Ghostline teacher dashboard: class links, pasted result codes, class summary.
// Everything runs in this browser. Codes are kept in localStorage on this device only.

import { theoryById } from './physics.js';
import { scenarioById, byPhase } from './scenarios.js';
import { infer, matchPercent } from './inference.js';
import { rng, NOISE, drawLike, lawsOf } from './synthetic.js';
import { escapeRows, ghostScore } from './scoring.js';
import { IDS, CONCEPTS, parseCodes, aggregate, toCSV, encodeResult, sanitizeClassCode } from './classdata.js';

const STORE = 'ghostline.v1.teacher';
const SIM_CLASS = 'DEMO-SIM';
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pct = (n, of) => (of ? `${Math.round((100 * n) / of)}%` : '–');
const NAME = (id) => theoryById[id].name;

// ---------- storage ----------
function loadCodes() {
  try {
    const a = JSON.parse(localStorage.getItem(STORE));
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
function saveCodes(codes) {
  try {
    localStorage.setItem(STORE, JSON.stringify(codes));
  } catch {
    /* storage blocked: the dashboard still works for this visit */
  }
}
let codes = loadCodes();
let filter = 'all';

// ---------- 1. class link ----------
$('#make').addEventListener('click', () => {
  const label = sanitizeClassCode($('#label').value).slice(0, 10);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => alphabet[b % alphabet.length]).join('');
  const code = label ? `${label}-${rand}` : `CLASS-${rand}`;
  const url = new URL('./', location.href);
  url.searchParams.set('class', code);
  $('#linkval').value = url.href;
  $('#linkbox').hidden = false;
  $('#linkmsg').textContent = `Class code ${code}`;
});
$('#copylink').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('#linkval').value);
    $('#linkmsg').textContent = 'Link copied.';
  } catch {
    $('#linkval').select();
    $('#linkmsg').textContent = 'Selected: press Ctrl+C (or ⌘C) to copy.';
  }
});

// ---------- 2. codes ----------
$('#add').addEventListener('click', () => {
  const text = $('#paste').value;
  const { records, errors, duplicates, found } = parseCodes(text);
  const before = new Set(codes);
  const fresh = records.map((r) => r.code).filter((c) => !before.has(c));
  codes = [...codes, ...fresh];
  saveCodes(codes);
  const already = records.length - fresh.length;
  const parts = [];
  if (!found) parts.push('No result codes found. Codes start with GL1-.');
  if (fresh.length) parts.push(`Added ${fresh.length} code${fresh.length === 1 ? '' : 's'}.`);
  if (already + duplicates) parts.push(`${already + duplicates} duplicate${already + duplicates === 1 ? ' was' : 's were'} skipped.`);
  if (errors.length) parts.push(`${errors.length} could not be read: ${errors.map((e) => `${e.token} (${e.reason})`).join('; ')}.`);
  $('#addmsg').textContent = parts.join(' ');
  if (fresh.length) $('#paste').value = '';
  render();
});
$('#clear').addEventListener('click', () => {
  if (!confirm('Remove all result codes from this browser? This cannot be undone.')) return;
  codes = [];
  saveCodes(codes);
  filter = 'all';
  $('#addmsg').textContent = 'All codes removed.';
  render();
});
$('#sim').addEventListener('click', () => {
  $('#sim').disabled = true;
  $('#addmsg').textContent = 'Simulating a class…';
  setTimeout(() => {
    const sim = simulateClass(24, 2026);
    const have = new Set(codes);
    codes = [...codes, ...sim.filter((c) => !have.has(c))];
    saveCodes(codes);
    filter = SIM_CLASS;
    $('#sim').disabled = false;
    $('#addmsg').textContent = `Added ${sim.length} codes from 24 simulated students (class ${SIM_CLASS}). They are made up: remove them before you add real codes.`;
    render();
  }, 30);
});

// ---------- simulated class ----------
// Simulated students run through the same engine as real ones: they draw (imperfectly) with
// a theory, get diagnosed, face the ghost, then draw the transfer scenes after a "lesson"
// that changes some of them. The numbers that come out are only a demonstration.
function simulateClass(n, seed) {
  const rand = rng(seed);
  const pickWeighted = (pairs) => {
    const total = pairs.reduce((a, [, w]) => a + w, 0);
    let x = rand() * total;
    for (const [v, w] of pairs) if ((x -= w) <= 0) return v;
    return pairs[pairs.length - 1][0];
  };
  const PROBES = byPhase('probe').map((s) => s.id);
  const TRANSFER = byPhase('transfer').map((s) => s.id);
  const RETEST = byPhase('retest').map((s) => s.id);
  const drawSet = (ids, theoryFor) => Object.fromEntries(ids.map((id) => [id, drawLike(scenarioById[id], lawsOf(theoryFor(id)), NOISE.typical, rand)]));
  const out = [];
  for (let i = 0; i < n; i++) {
    const held = pickWeighted([['newton', 4], ['impetus', 8], ['curve', 5], ['aristotle', 3], ['centrifugal', 4]]);
    const probes = drawSet(PROBES, () => held);
    const pre = infer(PROBES.map((id) => ({ scenario: scenarioById[id], stroke: probes[id] })));
    const predicted = pre.ranked[0].id;
    const g = ghostScore(drawLike(scenarioById.sling, lawsOf(held), NOISE.typical, rand), predicted);
    const learned = held === 'newton' || rand() < 0.6;
    const after = (stick) => (id) => (rand() < stick ? 'newton' : held);
    const transfer = drawSet(TRANSFER, after(learned ? 0.85 : 0.2));
    const post = infer(TRANSFER.map((id) => ({ scenario: scenarioById[id], stroke: transfer[id] })));
    const rows = escapeRows(TRANSFER, transfer, predicted);
    const explained = rand() < 0.75;
    const c = (p) => rand() < p;
    out.push(
      encodeResult({
        kind: 'session',
        classCode: SIM_CLASS,
        before: predicted,
        beforeP: pre.posterior,
        beforeConfident: pre.confident,
        extraProbe: false,
        ghostHit: g.hit,
        ghostMatch: g.match,
        after: post.ranked[0].id,
        afterP: post.posterior,
        afterConfident: post.confident,
        escaped: rows.map((r) => r.escaped),
        matchReality: rows.map((r) => matchPercent(r.dReal)),
        lawChanges: held === 'newton' ? 0 : 1 + Math.floor(rand() * 3),
        explanation: explained
          ? (() => {
              const concepts = { inertia: c(learned ? 0.8 : 0.35), noForceNeeded: c(learned ? 0.6 : 0.2), straightLine: c(learned ? 0.55 : 0.2), gravityOnly: c(learned ? 0.45 : 0.15) };
              const k = Object.values(concepts).filter(Boolean).length;
              return { verdict: k >= 3 ? 'solid' : k >= 1 ? 'partial' : 'not-yet', concepts, source: 'rubric' };
            })()
          : null,
        drawn: 7,
        total: 7,
      }),
    );
    if (rand() < 0.6) {
      const kept = learned && rand() < 0.7;
      const re = drawSet(RETEST, after(kept ? 0.85 : 0.3));
      const now = infer(RETEST.map((id) => ({ scenario: scenarioById[id], stroke: re[id] })));
      const rrows = escapeRows(RETEST, re, predicted);
      out.push(
        encodeResult({
          kind: 'retest',
          classCode: SIM_CLASS,
          days: 6 + Math.floor(rand() * 4),
          before: predicted,
          thenEscaped: rows.filter((r) => r.escaped).length,
          after: now.ranked[0].id,
          afterP: now.posterior,
          afterConfident: now.confident,
          escaped: rrows.map((r) => r.escaped),
          matchReality: rrows.map((r) => matchPercent(r.dReal)),
        }),
      );
    }
  }
  return out;
}

// ---------- 3. dashboard ----------
const TEACH = {
  impetus: {
    idea: 'a push is stored inside the object and slowly runs out',
    tries: [
      'Slide the same puck or coin on carpet, on a table and on ice or an air-hockey table. Ask: if motion "runs out", why does the surface change how far it goes? Name friction as the thing that stops it.',
      'Ask for a prediction with no friction at all (a spacecraft coasting). Many students who hold this idea still say it slows down. That is the moment to discuss.',
      'Project Ghostline’s engine room and switch inertia from "fades" to "keeps" together. Let students predict each scene before you switch.',
    ],
  },
  aristotle: {
    idea: 'moving needs a mover: when the push stops, the motion stops',
    tries: [
      'Throw a ball and pause: what is pushing it forward now, after it left your hand? List the forces on the ball in flight together.',
      'Compare a crate pushed across a rough floor (it stops when you stop) with one on ice. Separate "something stops it" from "nothing keeps it going".',
      'Use the supply-drop scene: students who hold this idea draw the crate falling straight down. Show the strobe replay and ask what changed their prediction.',
    ],
  },
  curve: {
    idea: 'a curved path is remembered for a while after the object is released',
    tries: [
      'Roll a marble through a curved track or a hoop with a gap cut in it and film it in slow motion on a phone.',
      'Ask how water leaves a curved garden hose, which many people predict correctly, then ask why a ball in a tube should be any different.',
      'Ask what would make the ball keep curving. Students must name a force, and there is none once it leaves the tube.',
    ],
  },
  centrifugal: {
    idea: 'an object spun in a circle flies straight outward when released',
    tries: [
      'Whirl a soft ball on a string (outdoors) and let go at a marked point. Film from above: it leaves along the tangent, not outward.',
      'Separate the feeling of being "pushed out" in a turning car from what an outside observer sees: you keep going straight while the car turns.',
      'Use the snapped-string scene from Ghostline and ask students to draw the velocity arrow just before the string breaks.',
    ],
  },
};

function bar(label, n, of, cls = '', extra = '') {
  const w = of ? (100 * n) / of : 0;
  return `<div class="bar ${cls} ${extra ? 'wide' : ''}"><span class="name">${esc(label)}</span><span class="track" role="img" aria-label="${esc(label)}: ${n} of ${of}"><span class="fill" style="width:${w.toFixed(1)}%"></span></span><span class="v">${n}${extra}</span></div>`;
}

function render() {
  $('#clear').hidden = !codes.length;
  const dash = $('#dash');
  const all = parseCodes(codes.join('\n')).records;
  if (!all.length) {
    dash.innerHTML = `<div class="panel side"><h2>3 · Class dashboard</h2><p class="note">No codes yet. Paste your students’ result codes above, or try a simulated class to see what the dashboard shows.</p></div>`;
    return;
  }
  const classes = [...new Set(all.map((r) => r.classCode || '(no class)'))].sort();
  if (filter !== 'all' && !classes.includes(filter)) filter = 'all';
  const recs = filter === 'all' ? all : all.filter((r) => (r.classCode || '(no class)') === filter);
  const A = aggregate(recs);
  const simulated = recs.some((r) => r.classCode === SIM_CLASS);
  const maxDist = Math.max(1, ...IDS.map((id) => Math.max(A.before[id], A.after[id])));
  dash.innerHTML = `
    <div class="side">
      <div class="row spread">
        <h2>3 · Class dashboard</h2>
        <label class="field inline">Showing
          <select id="filter">
            <option value="all">All classes (${all.length} code${all.length === 1 ? "" : "s"})</option>
            ${classes.map((c) => `<option value="${esc(c)}" ${c === filter ? 'selected' : ''}>${esc(c)} (${all.filter((r) => (r.classCode || '(no class)') === c).length})</option>`).join('')}
          </select>
        </label>
      </div>
      ${simulated ? `<p class="banner">Simulated students. These numbers come from made-up learners run through the real engine, to show what the dashboard does. They say nothing about real students.</p>` : ''}
    </div>

    <div class="figures four">
      <div class="figure"><div class="n">${A.sessions}</div><p>students who finished a session${A.retests ? `, plus ${A.retests} retention check${A.retests === 1 ? '' : 's'}` : ''}</p></div>
      <div class="figure"><div class="n">${pct(A.ghostHit.n, A.ghostHit.of)}</div><p>the sealed ghost predicted their drawing (${A.ghostHit.n} of ${A.ghostHit.of})</p></div>
      <div class="figure"><div class="n">${pct(A.escape.most, A.escape.of)}</div><p>escaped their old ghost in most new situations where it differs from reality (${A.escape.most} of ${A.escape.of} who started with a non-Newtonian theory)</p></div>
      <div class="figure"><div class="n">${pct(A.newtonBefore.n, A.sessions)} → ${pct(A.newtonAfter.n, A.sessions)}</div><p>drawings that follow Newton: before → after</p></div>
    </div>

    <div class="split">
      <div class="panel side">
        <h3>Theories of motion in this class</h3>
        <p class="note">Each student's main diagnosis from their first three drawings (before) and their three new situations (after).</p>
        <div class="pairs" role="list">${IDS.map(
          (id) => `<div class="pair" role="listitem"><span class="name">${esc(NAME(id))}</span>
            <span class="pbar"><span class="before" style="width:${((100 * A.before[id]) / maxDist).toFixed(1)}%"></span></span><span class="v">${A.before[id]}</span>
            <span class="pbar"><span class="after ${id === 'newton' ? 'newton' : ''}" style="width:${((100 * A.after[id]) / maxDist).toFixed(1)}%"></span></span><span class="v">${A.after[id]}</span></div>`,
        ).join('')}</div>
        <div class="legend"><span><i class="sw2 before"></i>Before</span><span><i class="sw2 after"></i>After</span></div>
      </div>
      <div class="panel side">
        <h3>Where each student went</h3>
        <div class="tablewrap"><table class="matrix">
          <caption class="note">Rows: diagnosis before. Columns: after. Each number is a count of students.</caption>
          <thead><tr><th scope="col">Before ↓ / After →</th>${IDS.map((id) => `<th scope="col">${esc(NAME(id))}</th>`).join('')}</tr></thead>
          <tbody>${IDS.map(
            (a) => `<tr><th scope="row">${esc(NAME(a))}</th>${IDS.map((b) => {
              const v = A.transitions[a][b];
              return `<td class="${v ? (b === 'newton' ? 'good' : a === b ? 'same' : 'hit') : ''}" style="--a:${A.sessions ? Math.min(1, v / Math.max(1, A.before[a])) : 0}">${v || ''}</td>`;
            }).join('')}</tr>`,
          ).join('')}</tbody>
        </table></div>
      </div>
    </div>

    <div class="split">
      <div class="panel side">
        <h3>The three new situations</h3>
        <p class="note">For each situation: how many students escaped their old ghost, out of those whose old theory predicts something different from reality there. (Curve memory and the outward fling predict the right path in the side views, so those students only count in the wheel.)</p>
        <div class="bars">${A.perScene.map((s) => bar(scenarioById[s.id].title, s.escaped, s.of, '', ` of ${s.of}`)).join('')}</div>
        <p class="note">Average match with reality: ${A.perScene.map((s) => `${esc(scenarioById[s.id].title)} ${s.meanReality ?? '–'}%`).join(' · ')}</p>
      </div>
      <div class="panel side">
        <h3>Explanations</h3>
        <p class="note">${A.explanation.n} of ${A.explanation.of} students wrote one. Share whose explanation contained each idea:</p>
        <div class="bars">${CONCEPTS.map((c) => bar({ inertia: 'Motion continues', noForceNeeded: 'No push needed', straightLine: 'Straight-line release', gravityOnly: 'Gravity only acts down' }[c], A.explanation.concepts[c], A.explanation.n, '', ` of ${A.explanation.n}`)).join('')}</div>
      </div>
    </div>

    ${
      A.retests
        ? `<div class="panel side">
        <h3>One week later: did it last?</h3>
        <div class="figures four">
          <div class="figure"><div class="n">${A.retest.n}</div><p>retention checks${A.retest.medianDays !== null ? `, median ${A.retest.medianDays} days after the session` : ''}</p></div>
          <div class="figure"><div class="n">${pct(A.retest.escape.most, A.retest.escape.of)}</div><p>still escaped their old ghost in most situations where it differs from reality (${A.retest.escape.most} of ${A.retest.escape.of})</p></div>
          <div class="figure"><div class="n">${pct(A.retest.newtonNow.n, A.retest.newtonNow.of)}</div><p>drawings that follow Newton at the retention check</p></div>
        </div>
        <p class="note">Retention checks use three situations the students have not seen, with the same physics.</p>
      </div>`
        : ''
    }

    ${
      A.dominant
        ? `<div class="panel side">
        <h3>What to try next: ${esc(NAME(A.dominant))} (${A.before[A.dominant]} student${A.before[A.dominant] === 1 ? '' : 's'})</h3>
        <p>The most common non-Newtonian theory here is that ${esc(TEACH[A.dominant].idea)}. Some ideas for the next lesson:</p>
        <ul class="tries">${TEACH[A.dominant].tries.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>`
        : ''
    }

    <div class="row">
      <button class="btn" id="csv">Download CSV</button>
      <span class="note">With fewer than about 10 students, one student moves a percentage a lot. Read counts, not just percentages.</span>
    </div>`;

  $('#filter').addEventListener('change', (e) => {
    filter = e.target.value;
    render();
  });
  $('#csv').addEventListener('click', () => {
    const blob = new Blob([toCSV(recs)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ghostline-${filter === 'all' ? 'all-classes' : filter}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
}

render();
export { simulateClass };
