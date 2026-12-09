// Ghostline physics: executable intuitive theories of motion.
//
// Each theory is a set of three "laws" (switches). The same integrator runs every
// theory, so a misconception is not a story: it is a physics engine that can be
// simulated, compared with a learner's drawing, and run forward on new situations.
//
//   inertia: 'keep' | 'fade' | 'stop'   what happens to motion when nothing pushes
//   curve:   boolean                     does an object "remember" a curved path
//   fling:   boolean                     does release from spinning throw it outward
//
// Gravity is the same in every theory (the misconceptions modelled here are about
// motion without a push, not about falling). Velocity is split into the part the
// object was given (v_imp, which a theory may fade or bend) and the part gravity
// has added since release (v_g, which every theory keeps).

export const LAWS = {
  inertia: {
    label: 'When nothing pushes it, a moving object…',
    options: [
      { value: 'keep', text: 'keeps moving at the same speed' },
      { value: 'fade', text: 'gradually runs out of motion' },
      { value: 'stop', text: 'stops almost at once' },
    ],
  },
  curve: {
    label: 'After leaving a curved path, it…',
    options: [
      { value: false, text: 'goes straight' },
      { value: true, text: 'keeps curving for a while' },
    ],
  },
  fling: {
    label: 'Let go of something spinning, and it flies…',
    options: [
      { value: false, text: 'along the direction it was moving' },
      { value: true, text: 'straight outward, away from the centre' },
    ],
  },
};

export const THEORIES = [
  {
    id: 'newton',
    name: "Newton's inertia",
    laws: { inertia: 'keep', curve: false, fling: false },
    gist: 'Nothing is needed to keep an object moving. Without a push or pull, it goes straight at constant speed.',
    lineage: 'Newton, Principia, 1687: the first law of motion.',
  },
  {
    id: 'impetus',
    name: 'Fading impetus',
    laws: { inertia: 'fade', curve: true, fling: false },
    gist: 'A push puts an inner "impetus" into the object. It carries the object along, bends with it, and wears off.',
    lineage: 'Medieval impetus theory, argued from John Philoponus (6th c.) to 14th-century Paris. McCloskey (1983) found modern students reasoning the same way.',
  },
  {
    id: 'aristotle',
    name: 'Motion needs a mover',
    laws: { inertia: 'stop', curve: false, fling: false },
    gist: 'Motion lasts only while something pushes. Take the push away and the motion stops; the object simply drops.',
    lineage: 'Aristotle, 4th c. BC: forced motion needs a mover in contact.',
  },
  {
    id: 'curve',
    name: 'Curve memory',
    laws: { inertia: 'keep', curve: true, fling: false },
    gist: 'Objects keep their speed, but a curved path is "remembered" and continues for a while before straightening.',
    lineage: 'McCloskey, Caramazza & Green, Science (1980): many university students drew curved paths for balls leaving a spiral tube.',
  },
  {
    id: 'centrifugal',
    name: 'The outward fling',
    laws: { inertia: 'keep', curve: false, fling: true },
    gist: 'Spinning builds an outward pull. Let go, and the object flies straight out, away from the centre.',
    lineage: 'The everyday feeling of being pushed outward in a turning car, read as a real force on the object.',
  },
];

export const theoryById = Object.fromEntries(THEORIES.map((t) => [t.id, t]));

export function lawsEqual(a, b) {
  return a.inertia === b.inertia && a.curve === b.curve && a.fling === b.fling;
}

export function theoryForLaws(laws) {
  return THEORIES.find((t) => lawsEqual(t.laws, laws)) || null;
}

const FADE_FRACTION = 0.28; // impetus time-constant as a fraction of the scene's time scale
const STOP_FRACTION = 0.04;
const CURVE_FRACTION = 0.3;

/**
 * Simulate one scenario under a set of laws.
 * Returns an array of points {t, x, y} in world units, starting at the release point.
 */
export function simulate(scenario, laws, opts = {}) {
  const steps = opts.steps || 900;
  const { release, T } = scenario;
  const dt = (opts.T || T) / steps;
  const tau = scenario.timeScale || T;

  let [x, y] = release.p;
  let vimp = [...release.v];
  if (laws.fling && release.center) {
    const speed = Math.hypot(vimp[0], vimp[1]);
    const rx = x - release.center[0];
    const ry = y - release.center[1];
    const r = Math.hypot(rx, ry) || 1;
    vimp = [(rx / r) * speed, (ry / r) * speed];
  }
  let vg = [0, 0];
  const omega0 = laws.curve ? release.omega || 0 : 0;

  const pts = [{ t: 0, x, y }];
  const b = scenario.bounds;
  const margin = 0.02 * Math.max(b.xmax - b.xmin, b.ymax - b.ymin);

  for (let i = 1; i <= steps; i++) {
    const t = i * dt;
    // 1. what happens to the "given" motion
    if (laws.inertia === 'fade') {
      const k = Math.exp(-dt / ((opts.fade || FADE_FRACTION) * tau));
      vimp = [vimp[0] * k, vimp[1] * k];
    } else if (laws.inertia === 'stop') {
      const k = Math.exp(-dt / (STOP_FRACTION * tau));
      vimp = [vimp[0] * k, vimp[1] * k];
    }
    if (omega0) {
      const w = omega0 * Math.exp(-t / ((opts.curve || CURVE_FRACTION) * tau));
      const a = w * dt;
      const c = Math.cos(a);
      const s = Math.sin(a);
      vimp = [vimp[0] * c - vimp[1] * s, vimp[0] * s + vimp[1] * c];
    }
    // 2. gravity, identical in every theory
    const g = gravityAt(scenario, x, y);
    vg = [vg[0] + g[0] * dt, vg[1] + g[1] * dt];

    x += (vimp[0] + vg[0]) * dt;
    y += (vimp[1] + vg[1]) * dt;

    // 3. collisions and leaving the scene
    if (scenario.ground !== undefined && y <= scenario.ground) {
      const prev = pts[pts.length - 1];
      const f = (prev.y - scenario.ground) / (prev.y - y || 1);
      pts.push({ t, x: prev.x + (x - prev.x) * f, y: scenario.ground });
      break;
    }
    if (scenario.gravity && scenario.gravity.center) {
      const [cx, cy] = scenario.gravity.center;
      if (Math.hypot(x - cx, y - cy) <= scenario.gravity.radius) {
        pts.push({ t, x, y });
        break;
      }
    }
    pts.push({ t, x, y });
    if (x < b.xmin - margin || x > b.xmax + margin || y < b.ymin - margin || y > b.ymax + margin) break;
  }
  return pts;
}

function gravityAt(scenario, x, y) {
  const g = scenario.gravity;
  if (!g) return [0, 0];
  if (g.down) return [0, -g.down];
  if (g.center) {
    const dx = g.center[0] - x;
    const dy = g.center[1] - y;
    const r2 = dx * dx + dy * dy;
    const r = Math.sqrt(r2);
    const a = g.GM / r2;
    return [(dx / r) * a, (dy / r) * a];
  }
  return [0, 0];
}

/** Position of the object at time t along a simulated path (linear interpolation). */
export function positionAt(path, t) {
  if (t <= path[0].t) return path[0];
  const last = path[path.length - 1];
  if (t >= last.t) return last;
  let lo = 0;
  let hi = path.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = path[lo];
  const b2 = path[hi];
  const f = (t - a.t) / (b2.t - a.t || 1);
  return { t, x: a.x + (b2.x - a.x) * f, y: a.y + (b2.y - a.y) * f };
}
