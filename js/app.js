// Ghostline app: one learner journey.
// Predict (3 drawings) -> Diagnose -> Ghost round (sealed prediction) -> Reality
// -> Rebuild the laws + explain -> Transfer (3 new drawings) -> Report.

import { THEORIES, theoryById, LAWS, lawsEqual, simulate } from './physics.js';
import { scenarioById, byPhase } from './scenarios.js';
import { infer, modelPath, curveDistance, sceneScale, anchorStroke, matchPercent, CONFIDENT } from './inference.js';
import { Stage } from './render.js';
import { coach } from './coach.js';
import { encodeResult, sanitizeClassCode } from './classdata.js';
import { renderCard, cardBlob } from './card.js';
import { escapeRows, escapeSummary, ghostScore, meanMatch } from './scoring.js';
import { drawingEvidence, summarize, compact, expand, sayDo, LAW_IDS, LAW_TEXT } from './handmodel.js';
import { chooseRound, scoreRound, nextLevel, ghostStrength, finished, calibration, targetLaws, MAX_ROUNDS } from './duel.js';
import { handPanel, sayDoPanel, scoreboard, hint } from './views.js';

const app = document.getElementById('app');
const NEWTON = theoryById.newton.laws;

// ---------- class mode and on-device memory (both opt-in) ----------
// ?class=CODE comes from a teacher's link. It is only a label, carried in result codes so
// the teacher can tell classes apart; nothing is sent anywhere.
const params = new URLSearchParams(location.search);
const CLASS = sanitizeClassCode(params.get('class'));
const SAVE_KEY = 'ghostline.v1.saved';
const DEMO = params.has('demo') ? (theoryById[params.get('demo')] ? params.get('demo') : 'impetus') : null;
function loadSaved() {
  try {
    const r = JSON.parse(localStorage.getItem(SAVE_KEY));
    return r && r.v === 1 && theoryById[r.before] ? r : null;
  } catch {
    return null;
  }
}
function writeSaved(r) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(r));
    return true;
  } catch {
    return false;
  }
}
function forgetSaved() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* storage unavailable: nothing was saved */
  }
}
// ?days=N (demo and testing only) pretends N days have passed since the result was saved.
function daysSince(saved) {
  if (params.has('days') && Number(params.get('days')) >= 0) return Math.floor(Number(params.get('days')));
  return Math.max(0, Math.floor((Date.now() - saved.savedAt) / 86400000));
}
const laterPhrase = (d) => (d === 0 ? 'Later the same day' : d === 1 ? 'One day later' : `${d} days later`);
if (CLASS) {
  const chip = document.getElementById('classchip');
  if (chip) {
    chip.textContent = `Class ${CLASS}`;
    chip.hidden = false;
  }
}

const S = freshState();
function freshState() {
  return {
    step: 'intro',
    drawings: {}, // sceneId -> stroke [[x,y],...]
    method: {}, // sceneId -> 'drawn' | 'chosen'
    pre: null,
    usedBackup: false,
    ghost: null,
    laws: null,
    lawChanges: 0,
    coach: null,
    post: null,
    entries: [], // every locked-in drawing with its law-by-law evidence, in order
    duel: null,
    saveRecord: null,
    startedAt: new Date().toLocaleString(),
  };
}

// ---------- tiny DOM helpers ----------
let stages = [];
let alive = 0; // increments on every screen change; async loops check it
function mountStage(fig, scenario, opts) {
  const s = new Stage(fig, scenario, opts);
  stages.push(s);
  return s;
}
// True once demo mode has pre-drawn any drawing. A demo session is labelled on every
// screen and never produces a saved result or a teacher code.
const isDemo = () => Object.values(S.method).includes('demo');
const DEMO_RIBBON = '<p class="demoribbon" role="note"><b>Demo session</b> · the first drawings were pre-drawn by the computer, not by a learner. Nothing here is a real result.</p>';

function screen(step, html) {
  stages.forEach((s) => s.destroy());
  stages = [];
  alive++;
  S.step = step;
  app.innerHTML = (isDemo() ? DEMO_RIBBON : '') + html;
  const order = ['predict', 'diagnose', 'ghost', 'rebuild', 'transfer', 'report', 'duel'];
  const i = order.indexOf(step);
  document.querySelectorAll('#steps li').forEach((li, j) => {
    li.classList.toggle('now', j === i);
    li.classList.toggle('done', i > -1 && j < i);
    li.toggleAttribute('aria-current', j === i);
  });
  app.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
  // A short rise-and-fade so each step reads as a change of place, not a page flash.
  if (app.firstElementChild && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    app.firstElementChild.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
  }
  return alive;
}
const $ = (sel, root = app) => root.querySelector(sel);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pct = (p) => `${Math.round(p * 100)}%`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toXY = (path) => path.map((p) => [p.x, p.y]);

function fingerprint(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
}
function sealOf(sceneId, theoryId) {
  const path = modelPath(scenarioById[sceneId], theoryById[theoryId].laws);
  return fingerprint(sceneId + theoryId + path.filter((_, i) => i % 25 === 0).map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(';'));
}

const legend = (items) =>
  `<div class="legend">${items
    .map((k) => ({ pen: '<span><i class="sw pen"></i>Your drawing</span>', ghost: '<span><i class="sw ghost"></i>Ghost (our prediction of you)</span>', real: '<span><i class="sw real"></i>Reality (strobe photo)</span>', engine: '<span><i class="sw engine"></i>Your engine</span>' })[k])
    .join('')}</div>`;

// ---------- intro ----------
function intro() {
  const saved = loadSaved();
  const d = saved ? daysSince(saved) : 0;
  const back = saved
    ? `<div class="panel welcome">
        <p class="kicker">Welcome back${saved.classCode ? ` · class ${esc(saved.classCode)}` : ''}</p>
        <p>${d === 0 ? 'Earlier today' : d === 1 ? 'Yesterday' : `${d} days ago`}, your drawings followed <b>${esc(theoryById[saved.before].name)}</b>${saved.after !== saved.before ? ` and by the end they followed <b>${esc(theoryById[saved.after].name)}</b>` : ''}. Did the change last?</p>
        ${saved.duel ? `<p class="note">Last duel: ${saved.duel.wins} of ${saved.duel.rounds} rounds won${saved.duel.mastered ? ', and the ghost could no longer predict you' : ''}.</p>` : ''}
        <div class="row">
          <button class="btn ${d < 5 ? 'primary' : ''}" id="wduel">Duel your ghost · new situations</button>
          <button class="btn ${d >= 5 ? 'primary' : ''}" id="retest">Take the retention check</button>
          <button class="btn link" id="forget">Forget my saved result</button>
        </div>
        <p class="note">${d < 5 ? 'The retention check means most after about a week; the duel is fresh every day.' : 'It has been long enough for the retention check to mean something: three new situations, about 2 minutes.'}</p>
      </div>`
    : '';
  const demoPanel = DEMO
    ? `<div class="panel demo">
        <p class="kicker">Demo mode</p>
        <p>Skip the first drawings: the computer pre-draws them in the style of <select id="demostyle" aria-label="Theory for the pre-drawn drawings">${THEORIES.map((t) => `<option value="${t.id}" ${t.id === DEMO ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>. Everything after that is the live engine, and pre-drawn drawings are marked “demo” in the session data.</p>
        <div class="row"><button class="btn primary" id="demo-diag">Skip to the diagnosis and sealed ghost</button><button class="btn" id="demo-duel">Skip to the Ghost Duel</button><button class="btn link" id="demo-reset">Reset this browser</button></div>
      </div>`
    : '';
  const token = screen(
    'intro',
    `<section class="hero">
      <div class="side">
        ${demoPanel}
        ${back}
        <p class="kicker">Intuitive physics, made visible</p>
        <h1>We’ll predict your mistake before you make it.</h1>
        <p class="lede">Draw how a few objects move. Ghostline works out the theory of motion your intuition actually runs on, seals a prediction of your next drawing, and then helps you rebuild the laws until your world matches the real one.</p>
        <div class="row"><button class="btn primary" id="go">Start drawing</button><a class="btn link" href="#how">How it works</a></div>
        <p class="note">About 6 minutes · 7 drawings · ages 13+ · no account · nothing saved unless you choose</p>
      </div>
      <div>
        <div class="fig" id="demo"><span class="tag">A puck leaves a curved tube, seen from above</span></div>
        ${legend(['pen', 'ghost', 'real'])}
      </div>
    </section>
    <section class="how" id="how" aria-label="How it works">
      <div><b>1 · Draw</b><p>Predict three paths: a puck leaving a curved tube, a ball rolling off a table, a crate dropped from a plane. No answers are shown.</p></div>
      <div><b>2 · Diagnose</b><p>Each of five historical theories of motion is a real simulation. Bayesian inference finds which one your drawings follow, and says when it can’t tell.</p></div>
      <div><b>3 · Get predicted</b><p>Before you draw a new situation, the ghost seals its prediction of your line. Then you see it, and reality.</p></div>
      <div><b>4 · Rebuild</b><p>Flip the laws of your engine until it matches reality, and explain why. Ghostline compares what you say with what your hand draws.</p></div>
      <div><b>5 · Duel your ghost</b><p>Fresh situations, generated for you and aimed at the law your hand still gets wrong, until the ghost of your old theory can no longer predict you.</p></div>
    </section>`,
  );
  $('#go').addEventListener('click', () => predict(0));
  if (saved) {
    $('#wduel').addEventListener('click', () => {
      Object.assign(S, freshState());
      S.entries = expand(saved.hand);
      duelStart({ ghostId: saved.before, back: intro });
    });
    $('#retest').addEventListener('click', () => {
      Object.assign(S, freshState());
      retest(0);
    });
    $('#forget').addEventListener('click', () => {
      forgetSaved();
      intro();
    });
  }
  if (DEMO) {
    const style = () => $('#demostyle').value;
    $('#demo-diag').addEventListener('click', () => {
      demoPrefill(style());
      diagnose();
    });
    $('#demo-duel').addEventListener('click', () => {
      demoPrefill(style());
      S.pre = infer(probeItems());
      duelStart({ ghostId: S.pre.ranked[0].id, back: intro });
    });
    $('#demo-reset').addEventListener('click', () => {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('ghostline.'))
        .forEach((k) => localStorage.removeItem(k));
      location.search = `?demo=${style()}`;
    });
  }
  demoLoop(mountStage($('#demo'), scenarioById.tube, { prePlay: false }), token);
}

async function demoLoop(st, token) {
  const s = scenarioById.tube;
  const imp = toXY(modelPath(s, theoryById.impetus.laws));
  const hand = imp.map(([x, y], i) => [x + Math.sin(i / 40) * 0.012, y + Math.cos(i / 55) * 0.01]);
  while (token === alive) {
    st.clearPaths();
    await st.animate(st.addPath(hand, 'pen'), 1300);
    await sleep(500);
    if (token !== alive) return;
    await st.animate(st.addPath(imp, 'ghost', 'Ghost'), 900);
    await sleep(700);
    if (token !== alive) return;
    await st.animate(st.addPath(modelPath(s, NEWTON), 'real', 'Reality'), 1700);
    await sleep(2600);
  }
}

// ---------- drawing screen (shared by probes, ghost round, transfer) ----------
/** Record a locked-in drawing with its law-by-law evidence (feeds the hand model). */
function record(s, confidence = null) {
  S.entries.push({ sceneId: s.id, title: s.title, phase: s.phase, confidence, evidence: drawingEvidence(s, S.drawings[s.id]) });
}
const statusMap = (hand) => Object.fromEntries(LAW_IDS.map((l) => [l, hand[l].status]));

function drawingScreen({ step, scene, kicker, extraSide = '', lockLabel = 'Lock in my drawing', onLock, confidence = false }) {
  const s = scenarioById[scene];
  screen(
    step,
    `<section class="stage drawscreen">
      <div class="canvascol">
        <div class="fig draw" id="fig"><span class="tag">${esc(s.view === 'side' ? 'Side view' : 'Seen from above')}</span><span class="hint" id="hint">Draw from the ball</span></div>
        ${legend(['pen'])}
        <div class="row" style="margin-top:10px"><button class="btn" id="clear">Clear</button><button class="btn link" id="choose" aria-expanded="false">Can’t draw? Choose a path instead</button></div>
        <div id="choices" class="row" hidden></div>
      </div>
      <div class="side">
        <p class="kicker counter">${esc(kicker)}</p>
        <h2>${esc(s.title)}</h2>
        <p class="prompt">${esc(s.prompt)}</p>
        <p class="note">Draw with a mouse, finger or stylus, starting at the ball. Keep going until it stops, lands, or leaves the picture. Draw what you really expect, not what a textbook says.</p>
        ${extraSide}
        <div class="row lockrow">${
          confidence
            ? `<button class="btn primary" id="lock" data-c="sure" disabled>Lock in · I’m sure</button><button class="btn" id="lock2" data-c="unsure" disabled>Lock in · not sure</button>`
            : `<button class="btn primary" id="lock" disabled>${esc(lockLabel)}</button>`
        }</div>
      </div>
    </section>`,
  );
  const locks = [$('#lock'), $('#lock2')].filter(Boolean);
  const lock = {
    get disabled() {
      return locks[0].disabled;
    },
    set disabled(v) {
      locks.forEach((b) => (b.disabled = v));
    },
  };
  let method = 'drawn';
  const st = mountStage($('#fig'), s, {
    interactive: true,
    onStroke: () => {
      method = 'drawn';
      lock.disabled = st.strokeLengthPx() < 30;
      $('#hint').textContent = lock.disabled ? 'A little longer, please' : 'Redraw any time, or lock it in';
    },
  });
  $('#clear').addEventListener('click', () => {
    st.clearStroke();
    lock.disabled = true;
    st.clearPaths();
    $('#hint').textContent = 'Draw from the ball';
  });

  // Accessible alternative: choose among the five candidate paths, in a scene-specific order.
  $('#choose').addEventListener('click', (e) => {
    const box = $('#choices');
    const open = box.hidden;
    box.hidden = !open;
    e.currentTarget.setAttribute('aria-expanded', String(open));
    st.clearPaths();
    if (!open) return;
    const order = [...THEORIES].sort((a, b) => fingerprint(scene + a.id).localeCompare(fingerprint(scene + b.id)));
    const seen = [];
    const options = [];
    for (const th of order) {
      const path = modelPath(s, th.laws);
      if (seen.some((p) => curveDistance(toXY(p), toXY(path), sceneScale(s)) < 0.01)) continue;
      seen.push(path);
      options.push(path);
    }
    box.innerHTML = options.map((_, i) => `<button class="btn" data-i="${i}">Path ${'ABCDE'[i]}</button>`).join('');
    options.forEach((p, i) => st.addPath(p, 'faint', `Path ${'ABCDE'[i]}`));
    box.querySelectorAll('button').forEach((b) =>
      b.addEventListener('click', () => {
        st.stroke = toXY(options[+b.dataset.i]);
        st.prePlay = false;
        method = 'chosen';
        box.querySelectorAll('button').forEach((x) => x.classList.toggle('primary', x === b));
        st.draw();
        lock.disabled = false;
      }),
    );
  });

  const onClick = (e) => {
    if (method === 'drawn' && st.strokeLengthPx() < 30) {
      lock.disabled = true;
      $('#hint').textContent = 'Draw a path first';
      return;
    }
    const conf = confidence ? e.currentTarget.dataset.c : null;
    S.drawings[scene] = anchorStroke(st.stroke, s);
    S.method[scene] = method;
    record(s, conf);
    locks.forEach((b) => (b.hidden = true));
    st.interactive = false;
    st.clearPaths();
    $('#clear').closest('.row').hidden = true;
    $('#choices').hidden = true;
    $('#hint').textContent = '';
    onLock(st, conf);
  };
  locks.forEach((b) => b.addEventListener('click', onClick));
  return st;
}

// ---------- 1. predict ----------
const PROBES = byPhase('probe').map((s) => s.id);
function predict(i) {
  drawingScreen({
    step: 'predict',
    scene: PROBES[i],
    kicker: `Drawing ${i + 1} of 3 · no answers yet`,
    lockLabel: i < 2 ? 'Lock in · next situation' : 'Lock in · see my diagnosis',
    onLock: () => (i < 2 ? predict(i + 1) : diagnose()),
  });
}

function probeItems() {
  const ids = [...PROBES, ...(S.usedBackup ? ['rail'] : [])];
  return ids.map((id) => ({ scenario: scenarioById[id], stroke: S.drawings[id] }));
}

// ---------- 2. diagnose ----------
function diagnose() {
  S.pre = infer(probeItems());
  if (!S.pre.confident && !S.usedBackup) return backupProbe();
  const r = S.pre;
  const top = theoryById[r.ranked[0].id];
  const second = theoryById[r.ranked[1].id];
  const isNewton = top.id === 'newton';
  const heading = !r.confident
    ? 'Your drawings mix ideas. Here is the closest fit.'
    : isNewton
      ? 'Your drawings already follow Newton.'
      : 'Your drawings follow one consistent theory.';
  const ids = probeItems().map((it) => it.scenario.id);
  screen(
    'diagnose',
    `<section class="stage">
      <div class="side">
        <div class="thumbs" id="thumbs" data-n="${ids.length}">${ids
          .map(
            (id) => `<div class="thumb"><div class="fig" data-scene="${id}"></div><div class="cap"><span>${esc(scenarioById[id].title)}</span><b>${matchPercent(r.perItem.find((p) => p.scenarioId === id).scores.find((x) => x.id === top.id).d)}% fit</b></div></div>`,
          )
          .join('')}</div>
        <div class="legend"><span><i class="sw pen"></i>Your drawing</span><span><i class="sw engine"></i>${esc(top.name)}, simulated</span></div>
      </div>
      <div class="side">
        <p class="kicker">Diagnosis from ${ids.length} drawings</p>
        <h2>${esc(heading)}</h2>
        <div><div class="big">${esc(top.name)}</div></div>
        <p>${esc(top.gist)}</p>
        <p class="note">${esc(top.lineage)}</p>
        <div class="bars" role="list" aria-label="How well each theory explains your drawings">${r.ranked
          .map(
            (x, i) => `<div class="bar ${i === 0 ? 'lead' : ''} ${x.id}" role="listitem"><span class="name">${esc(theoryById[x.id].name)}</span><span class="track"><span class="fill" style="width:${Math.max(1, x.p * 100).toFixed(1)}%"></span></span><span class="v">${pct(x.p)}</span></div>`,
          )
          .join('')}</div>
        <p class="note">${
          r.confident
            ? `Probabilities come from comparing each drawing with all five theories, each run as a physics simulation. This describes your drawings, not your ability.`
            : `Not confident (${esc(r.reasons.map((x) => ({ 'close-call': `${top.name} and ${second.name} are close`, inconsistent: 'your drawings point to different theories', 'no-theory-fits': 'no theory fits closely' })[x]).join('; '))}). The ghost will use its best guess, and may miss.`
        }</p>
        <div class="row"><button class="btn primary" id="next">Let the ghost predict me</button></div>
      </div>
    </section>`,
  );
  app.querySelectorAll('[data-scene]').forEach((fig) => {
    const s = scenarioById[fig.dataset.scene];
    const st = mountStage(fig, s, { prePlay: false });
    st.addPath(modelPath(s, top.laws), 'engine');
    st.stroke = S.drawings[s.id];
    st.draw();
  });
  $('#next').addEventListener('click', ghostRound);
}

function backupProbe() {
  const r = S.pre;
  S.usedBackup = true;
  drawingScreen({
    step: 'predict',
    scene: 'rail',
    kicker: 'One more drawing · the diagnosis is not sure yet',
    extraSide: `<div class="panel"><p><b>Why another?</b> Your first three drawings fit <b>${esc(theoryById[r.ranked[0].id].name)}</b> (${pct(r.ranked[0].p)}) and <b>${esc(theoryById[r.ranked[1].id].name)}</b> (${pct(r.ranked[1].p)}) too closely to call. Ghostline asks for more evidence rather than guess.</p></div>`,
    lockLabel: 'Lock in · see my diagnosis',
    onLock: diagnose,
  });
}

// ---------- 3. ghost round ----------
function ghostRound() {
  const predicted = S.pre.ranked[0].id;
  const seal = sealOf('sling', predicted);
  S.ghost = { predicted, seal };
  const st = drawingScreen({
    step: 'ghost',
    scene: 'sling',
    kicker: 'The ghost round',
    extraSide: `<div class="seal"><div><p><b>Prediction sealed · ${seal}</b></p><p class="note">Computed from your earlier drawings before this screen appeared. It cannot change after you draw.</p></div></div>`,
    lockLabel: 'Lock in · reveal the ghost',
    onLock: () => revealGhost(st),
  });
}

async function revealGhost(st) {
  const token = alive;
  const s = scenarioById.sling;
  const g = S.ghost;
  const stroke = S.drawings.sling;
  const ghostPath = modelPath(s, theoryById[g.predicted].laws);
  Object.assign(g, ghostScore(stroke, g.predicted));
  g.verified = sealOf('sling', g.predicted) === g.seal;

  const side = app.querySelector('.side');
  side.innerHTML = `<p class="kicker counter">The ghost round</p><h2>${esc(s.title)}</h2><p class="note">Revealing the sealed prediction…</p>`;
  const r = $('#fig').getBoundingClientRect();
  if (r.top < 0 || r.bottom > window.innerHeight) $('#fig').scrollIntoView({ behavior: 'smooth', block: 'start' });
  await st.animate(st.addPath(ghostPath, 'ghost', 'Ghost'), 1100);
  if (token !== alive) return;
  side.innerHTML = `
    <p class="kicker counter">The ghost round · seal ${g.seal} ${g.verified ? 'verified' : 'MISMATCH'}</p>
    <h2>${g.hit ? 'The ghost predicted you.' : 'This time, the ghost missed.'}</h2>
    <div class="big">${g.match}%<small>match</small></div>
    <p>${
      g.hit
        ? `Before you touched the screen, a simulation of <b>${esc(theoryById[g.predicted].name)}</b> drew this path. Your hand drew nearly the same one. Your intuition is not random: it runs on a consistent theory.`
        : `The ghost ran <b>${esc(theoryById[g.predicted].name)}</b>, but your line is closest to <b>${esc(theoryById[g.closest].name)}</b>. People often switch theories between situations, and that is worth knowing too.`
    }</p>
    ${legend(['pen', 'ghost', 'real'])}
    <div class="row"><button class="btn primary" id="real">Show what really happens</button></div>`;
  $('#real').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    await st.animate(st.addPath(modelPath(s, NEWTON), 'real', 'Reality'), 1800);
    if (token !== alive) return;
    const more = document.createElement('div');
    more.className = 'side fade-in';
    more.innerHTML = `<p>${
      g.predicted === 'newton'
        ? 'Here the ghost and reality are the same line: your intuition and Newton agree.'
        : 'When the string snaps, nothing pulls the ball sideways any more. It leaves along the direction it was already moving and keeps that speed.'
    }</p><div class="row"><button class="btn primary" id="next">Replay all my drawings against reality</button></div>`;
    side.appendChild(more);
    $('#next').addEventListener('click', realityCheck);
  });
}

// ---------- 4. reality check + consequence ----------
function realityCheck() {
  const ids = [...probeItems().map((x) => x.scenario.id), 'sling'];
  const top = theoryById[S.pre.ranked[0].id];
  const consequence = top.laws.inertia !== 'keep' ? 'orbit' : top.id === 'newton' ? null : 'hammer';
  const token = screen(
    'ghost',
    `<section class="report">
      <div class="side">
        <p class="kicker">Reality check</p>
        <h2>Your drawings, replayed against high-speed reality.</h2>
        <p class="lede">Each orange dot is one flash of a strobe: equal time steps. Even spacing means constant speed.</p>
      </div>
      <div class="thumbs" data-n="${ids.length}">${ids
        .map((id) => {
          const d = curveDistance(S.drawings[id], toXY(modelPath(scenarioById[id], NEWTON)), sceneScale(scenarioById[id]));
          return `<div class="thumb"><div class="fig" data-scene="${id}"></div><div class="cap"><span>${esc(scenarioById[id].title)}</span><b>${matchPercent(d)}% like reality</b></div></div>`;
        })
        .join('')}</div>
      ${legend(['pen', 'real'])}
      ${consequence ? consequenceBlock(top, consequence) : `<div class="panel"><p><b>Your theory already is Newton’s.</b> In every scene, your universe and ours are the same one. The next step checks whether that holds in situations you have not seen.</p></div>`}
      <div class="row"><button class="btn primary" id="next">${top.id === 'newton' ? 'Continue' : 'Rebuild the laws of motion'}</button></div>
    </section>`,
  );
  app.querySelectorAll('[data-scene]').forEach(async (fig) => {
    const s = scenarioById[fig.dataset.scene];
    const st = mountStage(fig, s, { prePlay: false });
    st.stroke = S.drawings[s.id];
    await sleep(300);
    if (token === alive) st.animate(st.addPath(modelPath(s, NEWTON), 'real'), 2200);
  });
  if (consequence) runConsequence(top, consequence, token);
  $('#next').addEventListener('click', () => (top.id === 'newton' ? explainOnly() : rebuild()));
}

function consequenceBlock(top, kind) {
  const s = scenarioById[kind];
  let text;
  if (kind === 'orbit') {
    const path = modelPath(s, top.laws);
    const days = (path[path.length - 1].t / s.T) * 27.3;
    text = `If <b>${esc(top.name)}</b> ran the universe, the Moon’s sideways motion would ${top.laws.inertia === 'stop' ? 'stop at once' : 'run out'}, and Earth’s pull would win: it would hit Earth in about <b>${Math.max(1, Math.round(days))} days</b>. It has been orbiting for about 4.5 billion years.`;
  } else {
    text =
      top.laws.fling
        ? `If <b>${esc(top.name)}</b> were true, a hammer thrower letting go toward the field would send the hammer flying out sideways, outside the landing sector (dashed). Real throwers release it along the direction it is moving at that instant.`
        : `If <b>${esc(top.name)}</b> were true, a released hammer would keep curving after it leaves the athlete’s hands. Real hammers fly in a straight line (seen from above), so throwers time their release to the moment the hammer points at the field.`;
  }
  return `<div class="split">
      <div><p class="kicker">If your theory ran the universe</p><div class="fig" id="mine"><span class="tag">${esc(top.name)}</span></div></div>
      <div><p class="kicker">The universe we live in</p><div class="fig" id="ours"><span class="tag">Newton’s laws</span></div></div>
    </div>
    <p class="lede">${text}</p>`;
}

async function runConsequence(top, kind, token) {
  const s = scenarioById[kind];
  const a = mountStage($('#mine'), s, { prePlay: false });
  const b = mountStage($('#ours'), s, { prePlay: false });
  while (token === alive) {
    a.clearPaths();
    b.clearPaths();
    await Promise.all([a.animate(a.addPath(modelPath(s, top.laws), 'theory'), 3200), b.animate(b.addPath(modelPath(s, NEWTON), 'real'), 3200)]);
    await sleep(2200);
  }
}

// ---------- 5. rebuild + explain ----------
const REBUILD = () => [...probeItems().map((x) => x.scenario.id), 'sling'];

function rebuild() {
  S.laws = { ...theoryById[S.pre.ranked[0].id].laws };
  S.lawChanges = 0;
  const ids = REBUILD();
  screen(
    'rebuild',
    `<section class="stage">
      <div class="side">
        <div class="thumbs" id="thumbs" data-n="${ids.length}">${ids
          .map((id) => `<div class="thumb"><div class="fig" data-scene="${id}"></div><div class="cap"><span>${esc(scenarioById[id].title)}</span><b data-status="${id}"></b></div></div>`)
          .join('')}</div>
        ${legend(['engine', 'real'])}
      </div>
      <div class="side">
        <p class="kicker">Engine room</p>
        <h2>Rebuild the laws of motion.</h2>
        <p>The switches are set to the laws your drawings followed. Change them until your engine reproduces reality in all ${ids.length} scenes.</p>
        <form class="laws" id="laws">${Object.entries(LAWS)
          .map(
            ([key, law]) => `<fieldset class="law"><legend>${esc(law.label)}</legend><div class="seg">${law.options
              .map((o, i) => `<label><input type="radio" name="${key}" id="${key}-${i}" value="${i}" ${S.laws[key] === o.value ? 'checked' : ''}><span>${esc(o.text)}</span></label>`)
              .join('')}</div></fieldset>`,
          )
          .join('')}</form>
        <p id="score" class="counter" aria-live="polite"></p>
        <div id="after"></div>
      </div>
    </section>`,
  );
  const engines = {};
  app.querySelectorAll('[data-scene]').forEach((fig) => {
    const s = scenarioById[fig.dataset.scene];
    const st = mountStage(fig, s, { prePlay: false });
    st.addPath(modelPath(s, NEWTON), 'real');
    engines[s.id] = { st, layer: st.addPath(modelPath(s, S.laws), 'engine') };
  });
  const update = () => {
    let ok = 0;
    for (const id of ids) {
      const s = scenarioById[id];
      const path = modelPath(s, S.laws);
      engines[id].layer.pts = path;
      engines[id].st.draw();
      const match = curveDistance(toXY(path), toXY(modelPath(s, NEWTON)), sceneScale(s)) < 0.005;
      if (match) ok++;
      const el = app.querySelector(`[data-status="${id}"]`);
      el.textContent = match ? 'matches reality' : 'does not match';
      el.className = match ? 'ok' : 'no';
    }
    $('#score').textContent = `${ok} of ${ids.length} scenes match reality`;
    if (ok === ids.length && !$('#explain')) explainPanel($('#after'), true);
  };
  $('#laws').addEventListener('change', (e) => {
    const key = e.target.name;
    S.laws[key] = LAWS[key].options[+e.target.value].value;
    S.lawChanges++;
    update();
  });
  update();
}

function explainOnly() {
  screen('rebuild', `<section class="stage wide"><div class="side" style="max-width:760px"><p class="kicker">Explain it</p><h2>Put the law into your own words.</h2><div id="after"></div></div></section>`);
  explainPanel($('#after'), false);
}

function explainPanel(host, rebuilt) {
  host.innerHTML = `<div class="panel fade-in side">
      ${rebuilt ? `<p class="ok">Your engine now matches reality everywhere. ${S.lawChanges <= 1 ? 'You fixed it in one move.' : `It took ${S.lawChanges} changes.`}</p>` : ''}
      <label for="explain"><b>In one or two sentences:</b> why does the puck go straight once it leaves the tube, and why does the crate keep moving forward while it falls?</label>
      <textarea id="explain" maxlength="600" placeholder="Write it the way you would explain it to a friend." aria-describedby="explain-note"></textarea>
      <p class="note" id="explain-note">Just the physics, please: no names or personal details. Your text is used once for feedback and not stored.</p>
      <div class="row"><button class="btn primary" id="check">Get feedback</button><button class="btn link" id="skip">Skip</button></div>
      <div id="fb" aria-live="polite"></div>
    </div>`;
  const ta = $('#explain', host);
  $('#skip', host).addEventListener('click', () => transfer(0));
  $('#check', host).addEventListener('click', async (e) => {
    const text = ta.value.trim();
    const fb = $('#fb', host);
    if (text.length < 8) {
      fb.innerHTML = '<p class="no">Write a sentence or two first.</p>';
      return;
    }
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.classList.add('loading');
    fb.innerHTML = '<p class="note">Reading your explanation…</p>';
    const res = await coach(text, S.pre.ranked[0].id, statusMap(summarize(S.entries)));
    btn.classList.remove('loading');
    S.coach = { ...res, length: text.length };
    const names = { inertia: 'Motion continues', noForceNeeded: 'No push needed', straightLine: 'Straight-line release', gravityOnly: 'Gravity only acts downward' };
    fb.innerHTML = `<div class="side fade-in">
        <div class="chips">${Object.entries(res.concepts)
          .map(([k, v]) => `<span class="chip ${v ? 'yes' : ''}">${v ? '✓' : '○'} ${esc(names[k])}</span>`)
          .join('')}${res.misconceptions.map((m) => `<span class="chip miss">${esc(theoryById[m.id]?.name || 'Other idea')}</span>`).join('')}</div>
        ${res.misconceptions.filter((m) => m.evidence).map((m) => `<p class="quote">“${esc(m.evidence)}”</p>`).join('')}
        ${res.clarity === 'ambiguous' ? '<p class="note"><b>Not sure what you mean yet.</b> Your words could be read more than one way, so they are not counted as evidence either way.</p>' : ''}
        <p>${esc(res.feedback)}</p>
        <p><b>Try this${res.focus && LAW_TEXT[res.focus] ? ` (${esc(LAW_TEXT[res.focus].short)})` : ''}:</b> ${esc(res.question)}</p>
        <p class="note">Feedback by ${res.source === 'claude' ? 'Claude, reading only your sentence' : 'the offline rubric (no AI service connected)'}. It does not change your diagnosis.</p>
        <div class="row"><button class="btn" id="retry">Revise my explanation</button><button class="btn primary" id="on">Face three new situations</button></div>
      </div>`;
    $('#retry', host).addEventListener('click', () => {
      e.target.disabled = false;
      fb.innerHTML = '';
      ta.focus();
    });
    $('#on', host).addEventListener('click', () => transfer(0));
  });
}

// ---------- 6. transfer ----------
const TRANSFER = byPhase('transfer').map((s) => s.id);
function transfer(i) {
  drawingScreen({
    step: 'transfer',
    scene: TRANSFER[i],
    kicker: `New situation ${i + 1} of 3 · no feedback until the end`,
    lockLabel: i < 2 ? 'Lock in · next' : 'Lock in · see my report',
    onLock: () => (i < 2 ? transfer(i + 1) : report()),
  });
}

// ---------- 7. report ----------
function report() {
  const items = TRANSFER.map((id) => ({ scenario: scenarioById[id], stroke: S.drawings[id] }));
  S.post = infer(items);
  const oldId = S.pre.ranked[0].id;
  const oldLaws = theoryById[oldId].laws;
  const rows = escapeRows(TRANSFER, S.drawings, oldId);
  const E = escapeSummary(rows.map((r) => r.escaped), rows.map((r) => r.informative));
  const escaped = E.k;
  const wasNewton = oldId === 'newton';
  const realMatch = meanMatch(rows, 'dReal');
  const ghostMatch = meanMatch(rows, 'dGhost');
  const nBefore = S.pre.posterior.newton;
  const nAfter = S.post.posterior.newton;
  const title = wasNewton
    ? nAfter >= 0.5
      ? 'Your Newtonian intuition held up in new situations.'
      : 'Your intuition started Newtonian, but slipped in new situations.'
    : E.all
      ? 'Your old ghost can no longer predict you.'
      : escaped > 0
        ? `You escaped your old ghost in ${escaped} of ${E.m} new situations.`
        : 'Your old ghost still predicts you.';
  const sessionData = {
    tool: 'Ghostline',
    version: 1,
    started: S.startedAt,
    before: { diagnosis: oldId, posterior: round(S.pre.posterior), confident: S.pre.confident, extraProbe: S.usedBackup },
    ghostRound: { predicted: S.ghost?.predicted, match: S.ghost?.match, hit: S.ghost?.hit },
    rebuild: { lawChanges: S.lawChanges },
    explanation: S.coach ? { verdict: S.coach.verdict, concepts: S.coach.concepts, misconceptions: S.coach.misconceptions.map((m) => m.id), source: S.coach.source, characters: S.coach.length } : null,
    after: { diagnosis: S.post.ranked[0].id, posterior: round(S.post.posterior), confident: S.post.confident },
    transfer: rows.map((r) => ({ scene: r.id, matchReality: matchPercent(r.dReal), matchOldGhost: matchPercent(r.dGhost), escaped: r.escaped })),
    inputMethod: S.method,
  };
  const afterId = S.post.ranked[0].id;
  const code = encodeResult({
    kind: 'session',
    classCode: CLASS,
    before: oldId,
    beforeP: S.pre.posterior,
    beforeConfident: S.pre.confident,
    extraProbe: S.usedBackup,
    ghostHit: S.ghost?.hit ?? null,
    ghostMatch: S.ghost?.match ?? null,
    after: afterId,
    afterP: S.post.posterior,
    afterConfident: S.post.confident,
    escaped: rows.map((r) => r.escaped),
    matchReality: rows.map((r) => matchPercent(r.dReal)),
    lawChanges: S.lawChanges,
    explanation: S.coach ? { verdict: S.coach.verdict, concepts: S.coach.concepts, source: S.coach.source } : null,
    drawn: Object.values(S.method).filter((m) => m === 'drawn').length,
    total: Object.keys(S.method).length,
  });
  const hand = summarize(S.entries);
  S.saveRecord = isDemo() ? null : { v: 1, savedAt: Date.now(), before: oldId, after: afterId, newtonBefore: nBefore, newtonAfter: nAfter, escaped, informative: E.m, realMatch, classCode: CLASS, hand: compact(S.entries) };
  const keep = {
    code,
    saveRecord: S.saveRecord,
    card: {
      kicker: `${isDemo() ? 'DEMO, NOT A REAL RESULT · ' : ''}Before: ${theoryById[oldId].name} → after: ${theoryById[afterId].name}`,
      title,
      figures: wasNewton
        ? [
            { n: `${realMatch}%`, label: 'like reality in three new situations' },
            { n: pct(nAfter), label: 'chance my drawings follow Newton' },
            { n: `${S.ghost?.match ?? '–'}%`, label: 'ghost match in the ghost round' },
          ]
        : [
            { n: `${S.ghost?.match ?? '–'}%`, label: 'the ghost predicted my drawing' },
            { n: `${escaped} of ${E.m}`, label: 'new situations where I escaped it' },
            { n: `${pct(nBefore)} → ${pct(nAfter)}`, label: 'chance my drawings follow Newton' },
          ],
      thumbIndex: Math.max(0, rows.findIndex((r) => r.escaped)),
    },
  };

  screen(
    'report',
    `<section class="report">
      <div class="split">
        <div class="side">
          <p class="kicker">Your report · before: ${esc(theoryById[oldId].name)} → after: ${esc(theoryById[S.post.ranked[0].id].name)}</p>
          <h1>${esc(title)}</h1>
          <div class="row cta"><button class="btn primary" id="duel">${wasNewton ? 'Take on the Ghost Duel' : 'Duel your ghost'}</button><span class="note">Fresh situations aimed at what your hand still gets wrong · about 3 minutes</span></div>
          <p class="lede">The ghost kept running your <b>old</b> theory and predicted each new drawing. When your hand stops matching it, your intuition has changed, measured by what you drew rather than what you could recite.${!wasNewton && E.m < 3 ? ` In ${3 - E.m} of these situations your old theory and reality draw the same path, so they can’t show a difference (marked “ghost = reality here”).` : ''}</p>
        </div>
        <div class="figures">
          <div class="figure"><div class="n">${S.ghost?.match ?? '–'}%</div><p>Ghost match before the lesson (snapped string)</p></div>
          <div class="figure"><div class="n">${ghostMatch}%</div><p>Old ghost match after (average of 3 new situations)</p></div>
          <div class="figure"><div class="n">${realMatch}%</div><p>Your drawings vs reality, new situations</p></div>
          <div class="figure"><div class="n">${pct(nBefore)} → ${pct(nAfter)}</div><p>Probability your drawings follow Newton</p></div>
        </div>
      </div>

      <div class="thumbs">${rows
        .map(
          (r) => `<div class="thumb"><div class="fig" data-scene="${r.id}"></div><div class="cap"><span>${esc(scenarioById[r.id].title)} · twin of ${esc(scenarioById[scenarioById[r.id].twin].title.toLowerCase())}</span><b class="${wasNewton || r.escaped ? 'ok' : r.informative ? 'no' : ''}">${wasNewton ? `${matchPercent(r.dReal)}% like reality` : !r.informative ? 'ghost = reality here' : r.escaped ? 'ghost escaped' : 'ghost still fits'}</b></div></div>`,
        )
        .join('')}</div>
      ${legend(['pen', 'ghost', 'real'])}

      ${handPanel(hand, { sub: 'Each dot is one of your drawings that could test this law, oldest first. The bar marks the lesson. Hover a dot for the situation.' })}

      <div class="split">
        <div class="side">
          <h3>How your theory shifted</h3>
          <div class="shift">${THEORIES.map((t) => {
            const a = S.pre.posterior[t.id] * 100;
            const b = S.post.posterior[t.id] * 100;
            return `<div class="bar"><span class="name">${esc(t.name)}</span><span class="dumb" aria-label="${esc(t.name)}: ${a.toFixed(0)}% before, ${b.toFixed(0)}% after"><s style="left:${Math.min(a, b)}%;width:${Math.abs(b - a)}%"></s><i class="a" style="left:${a}%"></i><i class="b" style="left:${b}%"></i></span><span class="v">${a.toFixed(0)}% → ${b.toFixed(0)}%</span></div>`;
          }).join('')}</div>
          <p class="note">Grey dot: before (diagnosis drawings). Dark dot: after (transfer drawings). ${S.post.confident ? '' : 'The after-diagnosis is not confident: your transfer drawings mix theories.'}</p>
        </div>
        <div class="side">
          <h3>Your explanation</h3>
          ${
            S.coach
              ? `<p>Verdict: <b>${esc({ solid: 'solid', partial: 'partly there', 'not-yet': 'not yet' }[S.coach.verdict])}</b>. ${esc(S.coach.feedback)}</p>${sayDoPanel(sayDo(S.coach, hand), { source: S.coach.source })}<p class="note">Analysed by ${S.coach.source === 'claude' ? 'Claude' : 'the offline rubric'}; your text was not stored.</p>`
              : '<p class="note">Skipped. Explaining in your own words is one of the strongest ways to make a change stick; try it next time.</p>'
          }
          <h3>What this does and does not show</h3>
          <p class="note">This is one short session with ${Object.keys(S.drawings).length} drawings. A change measured minutes after a lesson can fade. The real test is whether your drawings stay Newtonian a week from now: come back and run it again.</p>
        </div>
      </div>

      ${keepGoingHTML(keep)}

      <details><summary>Session data for a teacher or researcher (anonymous, no text)</summary><pre id="json">${esc(JSON.stringify(sessionData, null, 2))}</pre><div class="row"><button class="btn" id="copy">Copy session data</button><span id="copied" class="note" aria-live="polite"></span></div></details>
      <div class="row"><button class="btn primary" id="again">Start again</button></div>
    </section>`,
  );
  app.querySelectorAll('[data-scene]').forEach((fig) => {
    const s = scenarioById[fig.dataset.scene];
    const st = mountStage(fig, s, { prePlay: false });
    st.stroke = S.drawings[s.id];
    if (!wasNewton) st.addPath(modelPath(s, oldLaws), 'ghost');
    st.addPath(modelPath(s, NEWTON), 'real');
  });
  $('#copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(sessionData, null, 2));
      $('#copied').textContent = 'Copied.';
    } catch {
      $('#copied').textContent = 'Copy is blocked here: select the text above instead.';
    }
  });
  $('#again').addEventListener('click', () => {
    Object.assign(S, freshState());
    intro();
  });
  $('#duel').addEventListener('click', () => duelStart({ ghostId: oldId, back: report }));
  wireKeepGoing(keep);
}

// ---------- 8. retention check (days later, on the same device) ----------
// Three new situations that share their physics with the probes. The old ghost runs the
// theory diagnosed at the start of the first session; escaping it again shows the change
// lasted. One person, three drawings: a signal, not a test score, and the report says so.
const RETEST = byPhase('retest').map((s) => s.id);
function retest(i) {
  const saved = loadSaved();
  if (!saved) return intro();
  if (i === 0) S.entries = expand(saved.hand);
  const d = daysSince(saved);
  drawingScreen({
    step: 'retest',
    scene: RETEST[i],
    kicker: `Retention check ${i + 1} of 3 · ${d} day${d === 1 ? '' : 's'} later · no feedback until the end`,
    lockLabel: i < 2 ? 'Lock in · next' : 'Lock in · see what lasted',
    onLock: () => (i < 2 ? retest(i + 1) : retestReport()),
  });
}

function retestReport() {
  const saved = loadSaved();
  if (!saved) return intro();
  const d = daysSince(saved);
  const now = infer(RETEST.map((id) => ({ scenario: scenarioById[id], stroke: S.drawings[id] })));
  const oldId = saved.before;
  const oldLaws = theoryById[oldId].laws;
  const nowId = now.ranked[0].id;
  const rows = escapeRows(RETEST, S.drawings, oldId);
  const E = escapeSummary(rows.map((r) => r.escaped), rows.map((r) => r.informative));
  const escaped = E.k;
  const realMatch = meanMatch(rows, 'dReal');
  const wasNewton = oldId === 'newton';
  const when = laterPhrase(d);
  const nNow = now.posterior.newton;
  const title = wasNewton
    ? nNow >= 0.5
      ? `${when}, your intuition is still Newtonian.`
      : `${when}, your Newtonian intuition slipped.`
    : E.all
      ? `${when}, your old ghost still can’t predict you.`
      : escaped > 0
        ? `${when}, you escaped your old ghost in ${escaped} of ${E.m} new situations.`
        : `${when}, your old ghost is back.`;
  const thenM = saved.informative ?? 3;
  const held = wasNewton ? nNow >= 0.5 : E.most;
  const heading = held ? 'The change held' : wasNewton || escaped / Math.max(1, E.m) < saved.escaped / Math.max(1, thenM) ? 'Some of the old theory came back' : 'The old theory is still strong here';
  const classCode = CLASS || saved.classCode || '';
  const code = encodeResult({
    kind: 'retest',
    classCode,
    days: d,
    before: oldId,
    thenEscaped: saved.escaped,
    after: nowId,
    afterP: now.posterior,
    afterConfident: now.confident,
    escaped: rows.map((r) => r.escaped),
    matchReality: rows.map((r) => matchPercent(r.dReal)),
  });
  const keep = {
    code,
    classCode,
    saveRecord: null,
    card: {
      kicker: `Retention check · ${when.toLowerCase()} · first diagnosis: ${theoryById[oldId].name}`,
      title,
      figures: wasNewton
        ? [
            { n: `${saved.realMatch}% → ${realMatch}%`, label: 'like reality: then → now' },
            { n: `${pct(saved.newtonAfter)} → ${pct(nNow)}`, label: 'chance my drawings follow Newton' },
            { n: `${d}`, label: d === 1 ? 'day later' : 'days later' },
          ]
        : [
            { n: `${saved.escaped}/${thenM} → ${escaped}/${E.m}`, label: 'situations where I escaped the ghost: then → now' },
            { n: `${pct(saved.newtonBefore)} → ${pct(nNow)}`, label: 'chance my drawings follow Newton: start → now' },
            { n: `${d}`, label: d === 1 ? 'day later' : 'days later' },
          ],
      thumbIndex: Math.max(0, rows.findIndex((r) => r.escaped)),
    },
  };

  screen(
    'retest',
    `<section class="report">
      <div class="split">
        <div class="side">
          <p class="kicker">Retention check · first diagnosis: ${esc(theoryById[oldId].name)} · today: ${esc(theoryById[nowId].name)}${now.confident ? '' : ' (not confident)'}</p>
          <h1>${esc(title)}</h1>
          <p class="lede">${
            wasNewton
              ? 'These three situations are new, but the physics is the same as last time. Your drawings were compared with reality.'
              : `These three situations are new, but the physics is the same as last time. The ghost ran your <b>original</b> theory, ${esc(theoryById[oldId].name)}, and predicted each drawing.`
          }${!wasNewton && E.m < 3 ? ` In ${3 - E.m} of these situations your old theory and reality draw the same path, so they can’t show a difference (marked “ghost = reality here”).` : ''}</p>
        </div>
        <div class="figures">${
          wasNewton
            ? `<div class="figure"><div class="n">${saved.realMatch}% → ${realMatch}%</div><p>Your drawings vs reality: end of session → today</p></div>
               <div class="figure"><div class="n">${pct(saved.newtonAfter)} → ${pct(nNow)}</div><p>Probability your drawings follow Newton: end of session → today</p></div>`
            : `<div class="figure"><div class="n">${saved.escaped} of ${thenM} → ${escaped} of ${E.m}</div><p>Situations where you escaped the ghost: end of session → today</p></div>
               <div class="figure"><div class="n">${realMatch}%</div><p>Your drawings vs reality today</p></div>
               <div class="figure"><div class="n">${pct(saved.newtonBefore)} → ${pct(saved.newtonAfter)} → ${pct(nNow)}</div><p>Probability your drawings follow Newton: start → end → today</p></div>`
        }
          <div class="figure"><div class="n">${d}</div><p>${d === 1 ? 'Day' : 'Days'} since your session${params.has('days') ? ' (demo setting)' : ''}</p></div>
        </div>
      </div>

      <div class="thumbs">${rows
        .map(
          (r) => `<div class="thumb"><div class="fig" data-scene="${r.id}"></div><div class="cap"><span>${esc(scenarioById[r.id].title)} · twin of ${esc(scenarioById[scenarioById[r.id].twin].title.toLowerCase())}</span><b class="${wasNewton || r.escaped ? 'ok' : r.informative ? 'no' : ''}">${wasNewton ? `${matchPercent(r.dReal)}% like reality` : !r.informative ? 'ghost = reality here' : r.escaped ? 'ghost escaped' : 'ghost fits again'}</b></div></div>`,
        )
        .join('')}</div>
      ${legend(wasNewton ? ['pen', 'real'] : ['pen', 'ghost', 'real'])}

      <div class="split">
        <div class="side">
          <h3>${heading}</h3>
          <p>${
            held
              ? wasNewton
                ? 'Your drawings in new situations still follow Newton’s laws.'
                : 'Your drawings in new situations still follow the laws you rebuilt. That is the kind of change a quiz score alone cannot show.'
              : 'That is common: an intuition that has run for years does not disappear after one session. Running the full session again, or explaining the idea to someone else, gives it another push.'
          }</p>
        </div>
        <div class="side">
          <h3>What this does and does not show</h3>
          <p class="note">One person, three drawings, ${d} day${d === 1 ? '' : 's'} later. It is a useful signal, not a test score. The situations were different from last time, so remembering a shape would not help.</p>
        </div>
      </div>

      ${keepGoingHTML(keep)}

      <div class="row"><button class="btn primary" id="duel">Duel your ghost</button><button class="btn" id="again">Run the full session again</button><button class="btn link" id="forget">Forget my saved result</button></div>
    </section>`,
  );
  app.querySelectorAll('[data-scene]').forEach((fig) => {
    const s = scenarioById[fig.dataset.scene];
    const st = mountStage(fig, s, { prePlay: false });
    st.stroke = S.drawings[s.id];
    if (!wasNewton) st.addPath(modelPath(s, oldLaws), 'ghost');
    st.addPath(modelPath(s, NEWTON), 'real');
  });
  $('#again').addEventListener('click', () => {
    Object.assign(S, freshState());
    predict(0);
  });
  $('#duel').addEventListener('click', () => {
    updateSaved({ hand: compact(S.entries) });
    duelStart({ ghostId: oldId, back: intro });
  });
  $('#forget').addEventListener('click', (e) => {
    forgetSaved();
    e.currentTarget.replaceWith(Object.assign(document.createElement('span'), { className: 'note', textContent: 'Your saved result was removed from this browser.' }));
  });
  wireKeepGoing(keep);
}

// ---------- 9. the Ghost Duel (adaptive practice against the old ghost) ----------
// Fresh, generated situations aimed at the law the hand model says needs the most work.
// The ghost seals a prediction every round; winning means your line is closer to reality.
function updateSaved(patch) {
  if (isDemo()) return false;
  const saved = loadSaved();
  return saved ? writeSaved({ ...saved, ...patch }) : false;
}
const todaySeed = () => {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
};
let duelCount = 0;

function duelStart({ ghostId, back }) {
  duelCount++;
  S.duel = { ghostId, back, history: [], rounds: [], level: 1, seedBase: todaySeed() * 10 + duelCount, missed: {}, startEntries: S.entries.length };
  const hand = summarize(S.entries);
  const g = theoryById[ghostId];
  const targets = targetLaws(ghostId);
  screen(
    'duel',
    `<section class="stage duelintro">
      <div class="side">
        <p class="kicker">Ghost Duel</p>
        <h1>${ghostId === 'newton' ? 'Prove your Newtonian hand holds everywhere.' : `Your ghost runs ${esc(g.name)}. Make it miss.`}</h1>
        <p class="lede">Every round is a situation you have never seen, generated for you. Before you draw, the ghost seals its prediction of your line. ${ghostId === 'newton' ? 'You win a round when your drawing follows reality.' : 'You win a round when your drawing is closer to reality than to the ghost.'}</p>
        <ul class="ticks">
          <li>It aims at ${targets.map((l) => `<b>${esc(LAW_TEXT[l].short)}</b>`).join(' and ')}, starting with whatever your hand gets wrong most.</li>
          <li>Two wins in a row make the next situations subtler. A miss brings back clearer ones and a hint.</li>
          <li>Lock in each drawing as <b>I’m sure</b> or <b>not sure</b>. Being sure and wrong is the most useful thing to find.</li>
        </ul>
        <div class="row"><button class="btn primary" id="go">Start round 1</button><button class="btn link" id="back">Not now</button></div>
      </div>
      <div class="side">${handPanel(hand, { heading: 'Where your hand starts', sub: 'From every drawing you have made so far.' })}</div>
    </section>`,
  );
  $('#go').addEventListener('click', duelRound);
  $('#back').addEventListener('click', () => back());
}

function duelScore() {
  const D = S.duel;
  const you = D.history.filter((h) => h.win).length;
  return { you, ghost: D.history.length - you, strength: ghostStrength(D.history), level: D.level, round: D.history.length, of: MAX_ROUNDS };
}

function duelRound() {
  const D = S.duel;
  const r = chooseRound({ ghostId: D.ghostId, hand: summarize(S.entries), history: D.history, level: D.level, seedBase: D.seedBase });
  const s = r.scenario;
  D.current = r;
  const seal = sealOf(s.id, D.ghostId);
  const st = drawingScreen({
    step: 'duel',
    scene: s.id,
    kicker: `Ghost Duel · round ${D.history.length + 1} · aimed at: ${LAW_TEXT[r.law].short}`,
    extraSide: `${scoreboard(duelScore())}
      <div class="seal"><div><p><b>Ghost prediction sealed · ${seal}</b></p><p class="note">${D.ghostId === 'newton' ? 'The ghost bets you will draw what really happens.' : `The ghost of ${esc(theoryById[D.ghostId].name)} has already drawn this situation.`}</p></div></div>`,
    confidence: true,
    onLock: (stage, conf) => duelReveal(stage, r, seal, conf),
  });
}

async function duelReveal(st, r, seal, confidence) {
  const token = alive;
  const D = S.duel;
  const s = r.scenario;
  const before = duelScore();
  const sc = scoreRound(s, S.drawings[s.id], D.ghostId);
  const entry = S.entries[S.entries.length - 1];
  const missed = LAW_IDS.filter((l) => entry.evidence.laws[l].verdict === 'old');
  missed.forEach((l) => (D.missed[l] = (D.missed[l] || 0) + 1));
  D.history.push({ law: r.law, family: r.family, title: s.title, win: sc.win, level: D.level, confidence });
  D.rounds.push({ sceneId: s.id, win: sc.win, law: r.law, confidence, match: matchPercent(sc.dReal) });
  D.level = nextLevel(D.level, D.history);
  const hand = summarize(S.entries);
  const done = finished(D.ghostId, hand, D.history);
  const verified = sealOf(s.id, D.ghostId) === seal;

  const side = app.querySelector('.side');
  side.innerHTML = `<p class="kicker counter">Ghost Duel · round ${D.history.length}</p><h2>${esc(s.title)}</h2><p class="note">Opening the sealed prediction…</p>`;
  const box = $('#fig').getBoundingClientRect();
  if (box.top < 0 || box.bottom > window.innerHeight) $('#fig').scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (D.ghostId !== 'newton') await st.animate(st.addPath(modelPath(s, theoryById[D.ghostId].laws), 'ghost', 'Ghost'), 800);
  if (token !== alive) return;
  await st.animate(st.addPath(modelPath(s, NEWTON), 'real', 'Reality'), 1100);
  if (token !== alive) return;

  const newton = D.ghostId === 'newton';
  const heading = sc.win ? (newton ? 'Newton, again.' : 'You beat the ghost.') : newton ? 'Reality went another way.' : 'The ghost called it.';
  const calib =
    confidence === 'sure'
      ? sc.win
        ? 'Sure, and right.'
        : 'You were sure, and the ghost still predicted you. That is the old idea at its strongest, so it is worth slowing down here.'
      : sc.win
        ? 'You weren’t sure, and you were right. A few more like this and it starts to feel obvious.'
        : 'You weren’t sure. Compare your line with the orange strobe dots.';
  const tested = LAW_IDS.filter((l) => entry.evidence.laws[l].testable);
  const chips = tested
    .map((l) => {
      const v = entry.evidence.laws[l].verdict;
      return `<span class="chip ${v === 'newton' ? 'yes' : v === 'old' ? 'miss' : ''}">${v === 'newton' ? '✓' : v === 'old' ? '✗' : '?'} ${esc(LAW_TEXT[l].short)}</span>`;
    })
    .join('');
  side.innerHTML = `
    <p class="kicker counter">Ghost Duel · round ${D.history.length} · seal ${seal} ${verified ? 'verified' : 'MISMATCH'}</p>
    <h2 class="${sc.win ? 'win' : 'loss'}" tabindex="-1" id="verdict">${heading}</h2>
    ${scoreboard(before)}
    <div class="big">${matchPercent(sc.dReal)}%<small>like reality</small></div>
    <p>${esc(calib)}</p>
    <div><p class="note">What this drawing showed, law by law:</p><div class="chips">${chips}</div></div>
    ${missed.length ? `<div class="panel hintbox"><p><b>Hint · ${esc(LAW_TEXT[missed[0]].short)}</b></p><p>${esc(hint(missed[0], D.missed[missed[0]]))}</p></div>` : ''}
    <div class="row">${done ? `<button class="btn primary" id="next">See the result</button>` : `<button class="btn primary" id="next">Next round</button><button class="btn link" id="stop">Finish the duel</button>`}</div>`;
  $('#verdict').focus({ preventScroll: true });
  const legendEl = app.querySelector('.canvascol .legend');
  if (legendEl) legendEl.outerHTML = legend(newton ? ['pen', 'real'] : ['pen', 'ghost', 'real']);
  // Let the scoreboard's ghost fade (or return) to its new strength.
  const sb = side.querySelector('.scoreboard');
  const after = duelScore();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      sb.style.setProperty('--strength', (0.12 + 0.88 * after.strength).toFixed(2));
      sb.querySelector('.you b').textContent = after.you;
      sb.querySelector('.ghost b').textContent = after.ghost;
      const tmp = document.createElement('div');
      tmp.innerHTML = scoreboard({ ...after, after: true });
      sb.querySelector('.sb-meta').innerHTML = tmp.querySelector('.sb-meta').innerHTML;
    }),
  );
  $('#next').addEventListener('click', () => (done ? duelSummary(done) : duelRound()));
  $('#stop')?.addEventListener('click', () => duelSummary('stopped'));
}

function duelSummary(reason) {
  const D = S.duel;
  const hand = summarize(S.entries);
  const startHand = summarize(S.entries.slice(0, D.startEntries));
  const n = D.history.length;
  const wins = D.history.filter((h) => h.win).length;
  const cal = calibration(D.history);
  const strength = ghostStrength(D.history);
  const newton = D.ghostId === 'newton';
  const title =
    reason === 'mastered'
      ? newton
        ? 'Your Newtonian hand held in every situation.'
        : 'The ghost can no longer predict you.'
      : wins * 2 >= n
        ? `You beat the ghost in ${wins} of ${n} round${n === 1 ? '' : 's'}.`
        : `The ghost predicted you in ${n - wins} of ${n} round${n === 1 ? '' : 's'}.`;
  const improved = LAW_IDS.filter((l) => ['solid', 'emerging'].includes(hand[l].status) && !['solid', 'emerging'].includes(startHand[l].status));
  const record = { hand: compact(S.entries), duel: { rounds: n, wins, mastered: reason === 'mastered', at: Date.now() } };
  const hadSaved = !isDemo() && !!loadSaved();
  if (hadSaved) updateSaved(record);
  const topLevel = Math.max(...D.history.map((h) => h.level));

  screen(
    'duel',
    `<section class="report">
      <div class="split">
        <div class="side">
          <p class="kicker">Ghost Duel · ${n} round${n === 1 ? '' : 's'} against ${esc(theoryById[D.ghostId].name)}</p>
          <h1>${esc(title)}</h1>
          <p class="lede">${
            improved.length
              ? `New in your hand this duel: <b>${improved.map((l) => esc(LAW_TEXT[l].short)).join('</b> and <b>')}</b>.`
              : reason === 'mastered'
                ? 'Every law the ghost relies on now follows Newton in your recent drawings.'
                : 'Every round was a situation you had not seen before, so this is what your hand does, not what you remember.'
          } ${n < 3 ? 'With only a few rounds, treat this as a first signal.' : ''}</p>
        </div>
        <div class="figures">
          <div class="figure"><div class="n">${wins}–${n - wins}</div><p>You vs the ghost</p></div>
          <div class="figure"><div class="n">${Math.round(strength * 100)}%</div><p>Ghost strength now: its hit rate over your last ${Math.min(4, n)} round${Math.min(4, n) === 1 ? '' : 's'}</p></div>
          <div class="figure"><div class="n">${topLevel}</div><p>Highest level reached (1 clear, 3 fine)</p></div>
          <div class="figure"><div class="n">${cal.sureWrong}</div><p>Drawings you were sure about that the ghost still predicted</p></div>
        </div>
      </div>

      ${handPanel(hand, { heading: 'What your hand knows now', sub: 'Every drawing so far, oldest first. Duel drawings are on the right; a ringed dot was locked in as “sure”.' })}

      <div class="split">
        <section class="side">
          <h3>Confidence vs. evidence</h3>
          <div class="calib" role="table" aria-label="Confidence against result">
            <div role="row"><span role="columnheader"></span><span role="columnheader">Beat the ghost</span><span role="columnheader">Ghost called it</span></div>
            <div role="row"><span role="rowheader">I’m sure</span><b role="cell" class="good">${cal.sureRight}</b><b role="cell" class="${cal.sureWrong ? 'bad' : ''}">${cal.sureWrong}</b></div>
            <div role="row"><span role="rowheader">Not sure</span><b role="cell">${cal.unsureRight}</b><b role="cell">${cal.unsureWrong}</b></div>
          </div>
          <p class="note">${
            cal.sureWrong
              ? 'Ideas you are sure about but get wrong are the ones that survive lessons. The duel brought those laws back more often.'
              : cal.unsureRight
                ? 'You were right more often than you felt. Confidence usually catches up with practice.'
                : 'Your confidence matched your results.'
          }</p>
        </section>
        <section class="side">${S.coach ? sayDoPanel(sayDo(S.coach, hand), { source: S.coach.source }) : `<h3>Say vs. do</h3><p class="note">Write an explanation during a full session and Ghostline will compare what you say with what your hand draws.</p>`}</section>
      </div>

      <div class="thumbs duelthumbs">${D.rounds
        .map(
          (r, i) => `<div class="thumb"><div class="fig" data-scene="${r.sceneId}" data-i="${i}"></div><div class="cap"><span>${i + 1}. ${esc(scenarioById[r.sceneId].title)}${r.confidence === 'sure' ? ' · sure' : ''}</span><b class="${r.win ? 'ok' : 'no'}">${r.win ? (newton ? 'like reality' : 'ghost escaped') : 'ghost called it'}</b></div></div>`,
        )
        .join('')}</div>
      ${legend(newton ? ['pen', 'real'] : ['pen', 'ghost', 'real'])}

      <div class="panel side">
        <h3>Come back tomorrow</h3>
        <p class="note">${
          hadSaved
            ? 'Your progress is saved in this browser. Tomorrow’s duel uses new situations and starts where your hand is weakest.'
            : S.saveRecord
              ? 'Save your progress in this browser to duel again tomorrow with new situations, aimed at where your hand is weakest. Nothing leaves this device.'
              : isDemo()
                ? 'Progress is not saved in a demo session.'
                : 'Progress is not saved: this duel started without a saved session.'
        }</p>
        ${!hadSaved && S.saveRecord ? '<div class="row"><button class="btn" id="save">Save my progress on this device</button><span class="note" id="savedmsg" aria-live="polite"></span></div>' : ''}
      </div>

      <div class="row"><button class="btn primary" id="again">Duel again · new situations</button><button class="btn" id="back">${D.back === intro ? 'Home' : 'Back to my report'}</button></div>
    </section>`,
  );
  app.querySelectorAll('.duelthumbs [data-scene]').forEach((fig) => {
    const s = scenarioById[fig.dataset.scene];
    const stage = mountStage(fig, s, { prePlay: false });
    stage.stroke = S.drawings[s.id];
    if (!newton) stage.addPath(modelPath(s, theoryById[D.ghostId].laws), 'ghost');
    stage.addPath(modelPath(s, NEWTON), 'real');
  });
  $('#save')?.addEventListener('click', (e) => {
    const ok = writeSaved({ ...S.saveRecord, ...record });
    e.currentTarget.disabled = ok;
    $('#savedmsg').textContent = ok ? 'Saved in this browser only. “Forget my saved result” on the home page removes it.' : 'This browser does not allow saving (private browsing?).';
  });
  $('#again').addEventListener('click', () => duelStart({ ghostId: D.ghostId, back: D.back }));
  $('#back').addEventListener('click', () => D.back());
}

// ---------- after a report: save for the retention check, result card, teacher code ----------
function keepGoingHTML({ code, saveRecord, classCode = CLASS }) {
  return `<div class="keep">
      ${
        saveRecord
          ? `<div class="panel side">
        <h3>Check that it lasts</h3>
        <p class="note">Intuitions can drift back. Save this result in this browser, then come back in about a week for a 2-minute check with three new situations.</p>
        <div class="row"><button class="btn primary" id="save">Save on this device</button></div>
        <p class="note" id="savedmsg" aria-live="polite"></p>
      </div>`
          : ''
      }
      <div class="panel side">
        <h3>Result card</h3>
        <p class="note">An image of this report to keep or share. It shows only what is on this page: no name.</p>
        <div class="row"><button class="btn" id="card">Download image</button><button class="btn" id="share" hidden>Share</button></div>
        <p class="note" id="cardmsg" aria-live="polite"></p>
      </div>
      <div class="panel side">
        <h3>${classCode ? `For your teacher · class ${esc(classCode)}` : 'For a teacher'}</h3>
        <p class="note">${classCode ? 'Copy this code and paste it where your teacher asked.' : 'If a teacher asks for your result, send them this code.'} It holds your diagnosis and scores: no name, and none of the text you typed.</p>
        ${isDemo()
          ? '<p class="note"><b>No code in a demo session.</b> Pre-drawn drawings must never reach a teacher’s dashboard. The dashboard has its own clearly labelled simulated class.</p>'
          : `<input class="code" id="code" readonly value="${esc(code)}" aria-label="Your result code">
        <div class="row"><button class="btn" id="copycode">Copy code</button><span class="note" id="copiedcode" aria-live="polite"></span></div>`}
      </div>
    </div>`;
}

function wireKeepGoing({ code, saveRecord, card }) {
  if (saveRecord) {
    $('#save').addEventListener('click', (e) => {
      const replacing = !!loadSaved();
      if (writeSaved(saveRecord)) {
        e.currentTarget.disabled = true;
        $('#savedmsg').innerHTML = `Saved in this browser only${replacing ? ' (it replaces your earlier saved result)' : ''}. Open Ghostline here again in about a week. <button class="btn link" id="unsave">Undo</button>`;
        $('#unsave').addEventListener('click', () => {
          forgetSaved();
          $('#save').disabled = false;
          $('#savedmsg').textContent = 'Removed. Nothing is saved.';
        });
      } else {
        $('#savedmsg').textContent = 'This browser does not allow saving (private browsing?). Download the result card instead.';
      }
    });
  }

  let file = null;
  const build = async () => {
    if (file) return file;
    const canvases = [...app.querySelectorAll('[data-scene] canvas')];
    const thumb = canvases[card.thumbIndex] || canvases[0] || null;
    const url = `${location.host}${location.pathname.replace(/index\.html$/, '')}`;
    const blob = await cardBlob(renderCard({ ...card, thumb, url }));
    file = new File([blob], 'ghostline-result.png', { type: 'image/png' });
    return file;
  };
  $('#card').addEventListener('click', async () => {
    const f = await build();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    $('#cardmsg').textContent = 'Saved as ghostline-result.png.';
  });
  build().then((f) => {
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      const share = $('#share');
      if (!share) return;
      share.hidden = false;
      share.addEventListener('click', () => navigator.share({ files: [f], title: 'Ghostline', text: card.title }).catch(() => {}));
    }
  });

  $('#copycode')?.addEventListener('click', async () => {
    const input = $('#code');
    try {
      await navigator.clipboard.writeText(code);
      $('#copiedcode').textContent = 'Copied.';
    } catch {
      input.select();
      $('#copiedcode').textContent = 'Selected: press Ctrl+C (or ⌘C) to copy.';
    }
  });
}

function round(post) {
  return Object.fromEntries(Object.entries(post).map(([k, v]) => [k, Math.round(v * 1000) / 1000]));
}

// Demo mode (?demo or ?demo=<theory>): pre-draws the three diagnostic drawings in the
// style of one theory, with a little wobble, so a presenter can reach the sealed ghost
// or the duel in seconds. Never active otherwise.
function demoPrefill(style) {
  Object.assign(S, freshState());
  for (const id of PROBES) {
    const sc = scenarioById[id];
    S.drawings[id] = toXY(modelPath(sc, theoryById[style].laws)).filter((_, i) => i % 6 === 0).map(([x, y], i) => [x + Math.sin(i / 3) * 0.004 * sceneScale(sc), y]);
    S.method[id] = 'demo';
    record(sc);
  }
}
intro();

export { S, CONFIDENT, simulate, lawsEqual };
