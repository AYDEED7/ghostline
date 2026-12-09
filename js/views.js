// HTML for Ghostline's learner-model views: the hand model, say vs do, the duel
// scoreboard and the duel hints. Pure functions of their inputs (no app state), so the
// same views serve the report, the duel and the demo.

import { LAW_IDS, LAW_TEXT, STATUS_TEXT, basis } from './handmodel.js';
import { LEVELS } from './duel.js';

export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const BEFORE = new Set(['probe', 'backup', 'ghost']);
const VERDICT = { newton: 'followed Newton', old: 'followed the old idea', unclear: 'too close to call' };

function oldText(law, value) {
  const o = LAW_TEXT[law].old;
  return o[value] || Object.values(o)[0];
}

/** What the learner's hand currently does for one law, in words. */
export function handLine(law, s) {
  if (s.status === 'untested') return 'No drawing has tested this yet';
  if (s.status === 'solid' || s.status === 'emerging') return `Your hand: ${LAW_TEXT[law].newton}`;
  return `Your hand: ${oldText(law, s.oldValue)}${s.status === 'shaky' ? ', sometimes' : ''}`;
}

function dots(law, s) {
  let sawAfter = false;
  return s.evidence
    .map((e) => {
      let sep = '';
      if (!BEFORE.has(e.phase) && !sawAfter) {
        sawAfter = true;
        if (s.evidence.some((x) => BEFORE.has(x.phase))) sep = '<i class="sep" aria-hidden="true"></i>';
      }
      const label = `${e.title}: ${VERDICT[e.verdict]}${e.confidence === 'sure' ? ', locked in as sure' : e.confidence === 'unsure' ? ', locked in as not sure' : ''}`;
      return `${sep}<i class="dot ${e.verdict} ${e.confidence === 'sure' ? 'sure' : ''}" title="${esc(label)}"></i>`;
    })
    .join('');
}

/** The hand model: one row per law, every relevant drawing as a dot, an honest status. */
export function handPanel(hand, { heading = 'What your hand knows', sub = '' } = {}) {
  return `<section class="hand" aria-label="${esc(heading)}">
    <div class="hand-head"><h3>${esc(heading)}</h3>${sub ? `<p class="note">${sub}</p>` : ''}</div>
    ${LAW_IDS.map((law) => {
      const s = hand[law];
      const summary = s.evidence.map((e) => VERDICT[e.verdict]).join(', ');
      return `<div class="lawrow st-${s.status}">
        <div class="lawname"><b>${esc(LAW_TEXT[law].name)}</b><span>${esc(handLine(law, s))}</span></div>
        <div class="dots" role="img" aria-label="${esc(`${LAW_TEXT[law].name}: ${s.evidence.length ? summary : 'no relevant drawings yet'}`)}">${dots(law, s) || '<span class="note">–</span>'}</div>
        <div class="lawstat"><span class="badge st-${s.status}">${esc(STATUS_TEXT[s.status])}${s.strong ? ' · you were sure' : ''}</span><span class="note">${esc(basis(s))}</span></div>
      </div>`;
    }).join('')}
    <div class="legend handlegend"><span><i class="dot newton"></i>Followed Newton</span><span><i class="dot old"></i>Followed the old idea</span><span><i class="dot unclear"></i>Too close to call</span><span><i class="dot old sure"></i>Locked in as “sure”</span><span><i class="sep"></i>Lesson</span></div>
  </section>`;
}

const SAY = { right: 'Said it', old: 'Used the old idea', mixed: 'Both ideas', silent: 'Not mentioned', unclear: 'Unclear' };
const GAP = {
  'says-not-draws': 'You can say it, but your hand doesn’t draw it yet. Knowing a rule and using it are different skills: the duel trains the second.',
  'draws-not-says': 'Your hand has it, but your words still use the old idea. Try explaining it again with what you now draw.',
  consistent: 'Words and hand agree.',
  none: '',
};

/** Say vs do: the explanation's ideas per law against the hand model. */
export function sayDoPanel(rows, { source } = {}) {
  if (!rows) return '';
  const gaps = rows.filter((r) => r.gap === 'says-not-draws' || r.gap === 'draws-not-says');
  return `<section class="saydo" aria-label="What you said and what you drew">
    <h3>Say vs. do</h3>
    <p class="note">${gaps.length ? `${gaps.length === 1 ? 'One idea' : `${gaps.length} ideas`} where your words and your hand disagree.` : 'Your explanation compared with your most recent drawings.'} Words read by ${source === 'claude' ? 'Claude' : 'the offline rubric'}; drawings by the physics engine.</p>
    <div class="tablewrap"><table class="sd">
      <thead><tr><th scope="col">Law</th><th scope="col">Your words</th><th scope="col">Your hand</th></tr></thead>
      <tbody>${rows
        .map(
          (r) => `<tr class="gap-${r.gap}"><th scope="row">${esc(LAW_TEXT[r.law].name)}</th><td><span class="badge sd-${r.say}">${esc(SAY[r.say])}</span></td><td><span class="badge st-${r.hand}">${esc(STATUS_TEXT[r.hand])}</span></td></tr>${GAP[r.gap] && r.gap !== 'consistent' ? `<tr class="gaprow"><td colspan="3">${esc(GAP[r.gap])}</td></tr>` : ''}`,
        )
        .join('')}</tbody>
    </table></div>
  </section>`;
}

/** Duel scoreboard. The ghost's line fades with its real hit rate over the last four rounds. */
export function scoreboard({ you, ghost, strength, level, round, of, after = false }) {
  const lv = LEVELS[level];
  return `<div class="scoreboard" style="--strength:${(0.12 + 0.88 * strength).toFixed(2)}" aria-live="polite">
    <div class="sb you"><span>You</span><b>${you}</b></div>
    <svg class="sb-ghost" viewBox="0 0 120 40" aria-hidden="true"><path d="M6 34 C 40 34, 62 8, 114 6" /></svg>
    <div class="sb ghost"><span>Ghost</span><b>${ghost}</b></div>
    <p class="sb-meta">Ghost strength <b>${round ? `${Math.round(strength * 100)}%` : 'untested'}</b> <span class="note">${round ? `(its hit rate, last ${Math.min(4, round)} round${Math.min(4, round) === 1 ? '' : 's'})` : '(no rounds yet)'}</span> · ${after ? 'Next round at' : ''} Level ${level}: ${esc(lv.name)} · ${after ? `After round ${round}` : `Round ${round + 1}${of ? ` of up to ${of}` : ''}`}</p>
  </div>`;
}

const HINTS = {
  inertia: [
    'Look at the strobe dots after release: the sideways spacing stays even. Nothing pushes the object forward, and nothing needs to.',
    'This is the first switch in your engine room: with nothing pushing it, a moving object keeps its speed. Gravity bends the path downward; it never takes away the forward motion.',
  ],
  curve: [
    'Once it leaves the curve, is anything still pushing it sideways? Without a sideways push, the path can’t bend.',
    'This is the curve-memory switch: objects don’t remember curves. The moment the wall, tube or string is gone, the path is a straight line along the direction it was moving.',
  ],
  fling: [
    'At the instant of release, which way was it actually moving? Along the circle, not away from the centre.',
    'This is the outward-fling switch: nothing pushes outward. The object leaves along the tangent, the direction it was already going, and the path only looks like it moves away from the centre because the circle curves away beneath it.',
  ],
};

/** A hint aimed at the law this drawing got wrong; it gets more direct the second time. */
export function hint(law, timesMissed) {
  const list = HINTS[law];
  return list[Math.min(list.length - 1, Math.max(0, timesMissed - 1))];
}
