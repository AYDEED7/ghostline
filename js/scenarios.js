// Ghostline scenarios. All geometry is in metres (or arbitrary units in space),
// y pointing up. Every scene's bounds have a 3:2 aspect ratio to match the canvas.
//
// phase:
//   probe       diagnostic items drawn before anything is revealed
//   backup      an extra probe used only when the diagnosis is still uncertain
//   ghost       the sealed-prediction round
//   transfer    isomorphic items with new surface features, drawn after the lesson
//   consequence "run the universe on your theory" scenes

const G = 9.8;

function circular({ center, r, speed, releaseAngle, dir }) {
  // dir: +1 counter-clockwise, -1 clockwise
  const omega = (dir * speed) / r;
  const th = releaseAngle;
  const p = [center[0] + r * Math.cos(th), center[1] + r * Math.sin(th)];
  const v = [-Math.sin(th) * speed * dir, Math.cos(th) * speed * dir];
  return {
    release: { p, v, center, omega, r },
    pre: (t) => {
      const a = th + omega * t;
      return [center[0] + r * Math.cos(a), center[1] + r * Math.sin(a)];
    },
  };
}

function linear(p, v) {
  return { release: { p, v }, pre: (t) => [p[0] + v[0] * t, p[1] + v[1] * t] };
}

const fallTime = (h) => Math.sqrt((2 * h) / G);

export const SCENARIOS = [
  // ---------- probes ----------
  {
    id: 'tube',
    phase: 'probe',
    kind: 'tube',
    view: 'top',
    title: 'The spiral tube',
    prompt: 'Seen from above: a puck slides through a curved tube on an air-hockey table (no friction). Draw its path after it leaves the tube.',
    bounds: { xmin: 0, xmax: 2.1, ymin: 0, ymax: 1.4 },
    gravity: null,
    ...circular({ center: [0.65, 0.78], r: 0.36, speed: 1.0, releaseAngle: -Math.PI / 2, dir: 1 }),
    preT: (1.5 * Math.PI * 0.36) / 1.0,
    T: 1.7,
    timeScale: 1.6,
    tubeFrom: 0,
    tubeTo: 1.5 * Math.PI,
  },
  {
    id: 'table',
    phase: 'probe',
    kind: 'table',
    view: 'side',
    title: 'Off the table',
    prompt: 'Seen from the side: a ball rolls along a table and off the edge. Draw its path until it hits the floor.',
    bounds: { xmin: -0.9, xmax: 1.35, ymin: 0, ymax: 1.5 },
    ground: 0,
    gravity: { down: G },
    ...linear([0, 0.92], [1.8, 0]),
    preT: 0.45,
    T: 0.7,
    timeScale: fallTime(0.92),
    tableHeight: 0.9,
  },
  {
    id: 'plane',
    phase: 'probe',
    kind: 'carrier',
    carrier: 'plane',
    view: 'side',
    title: 'The supply drop',
    prompt: 'A plane flying level at constant speed releases a crate. Ignore air resistance. Draw the crate’s path to the ground.',
    bounds: { xmin: -150, xmax: 900, ymin: 0, ymax: 700 },
    ground: 0,
    gravity: { down: G },
    ...linear([0, 520], [70, 0]),
    preT: 2,
    T: 11,
    timeScale: fallTime(520),
  },
  // ---------- backup probe ----------
  {
    id: 'rail',
    phase: 'backup',
    kind: 'rail',
    view: 'top',
    title: 'The broken ring',
    prompt: 'Seen from above: a marble races clockwise around a circular rail on a smooth table and escapes through a gap. Draw its path.',
    bounds: { xmin: 0, xmax: 2.1, ymin: 0, ymax: 1.4 },
    gravity: null,
    ...circular({ center: [0.62, 0.82], r: 0.36, speed: 1.0, releaseAngle: 0, dir: -1 }),
    preT: (1.75 * Math.PI * 0.36) / 1.0,
    T: 1.7,
    timeScale: 1.6,
  },
  // ---------- ghost round ----------
  {
    id: 'sling',
    phase: 'ghost',
    kind: 'sling',
    view: 'top',
    title: 'The snapped string',
    prompt: 'Seen from above, in a space station: an astronaut whirls a ball on a string, clockwise. The string snaps at the top. Draw the ball’s path.',
    bounds: { xmin: 0, xmax: 2.1, ymin: 0, ymax: 1.4 },
    gravity: null,
    ...circular({ center: [0.62, 0.68], r: 0.34, speed: 1.2, releaseAngle: Math.PI / 2, dir: -1 }),
    preT: (2 * Math.PI * 0.34) / 1.2,
    T: 1.4,
    timeScale: 1.4,
  },
  // ---------- transfer ----------
  {
    id: 'ledge',
    phase: 'transfer',
    kind: 'ledge',
    view: 'side',
    title: 'The skate ledge',
    twin: 'table',
    prompt: 'A skateboarder rolls off a flat 3 m ledge at a steady speed. Draw the path of the skateboard to the ground.',
    bounds: { xmin: -1.5, xmax: 4.5, ymin: 0, ymax: 4 },
    ground: 0,
    gravity: { down: G },
    ...linear([0, 3.0], [4, 0]),
    preT: 0.5,
    T: 1.1,
    timeScale: fallTime(3.0),
    ledgeHeight: 3.0,
  },
  {
    id: 'wheel',
    phase: 'transfer',
    kind: 'wheel',
    view: 'top',
    twin: 'tube',
    title: 'The spinning wheel',
    prompt: 'Seen from above: a wet wheel spins anticlockwise and flicks a drop of water off its rim at the point shown. Ignore gravity. Draw the drop’s path.',
    bounds: { xmin: 0, xmax: 2.1, ymin: 0, ymax: 1.4 },
    gravity: null,
    ...circular({ center: [0.72, 0.62], r: 0.3, speed: 1.0, releaseAngle: 0, dir: 1 }),
    preT: (2 * Math.PI * 0.3) / 1.0,
    T: 1.7,
    timeScale: 1.6,
  },
  {
    id: 'drone',
    phase: 'transfer',
    kind: 'carrier',
    carrier: 'drone',
    twin: 'plane',
    view: 'side',
    title: 'The delivery drone',
    prompt: 'A drone flying level at constant speed lets go of a parcel. Ignore air resistance. Draw the parcel’s path to the ground.',
    bounds: { xmin: -15, xmax: 75, ymin: 0, ymax: 60 },
    ground: 0,
    gravity: { down: G },
    ...linear([0, 50], [14, 0]),
    preT: 1.5,
    T: 3.6,
    timeScale: fallTime(50),
  },
  // ---------- retest (the one-week retention check: new surfaces, same physics) ----------
  {
    id: 'barrier',
    phase: 'retest',
    kind: 'track',
    view: 'top',
    twin: 'tube',
    title: 'The ice-rink barrier',
    prompt: 'Seen from above: a puck slides clockwise along the inside of a curved barrier on smooth ice and runs off its end. Draw the puck’s path.',
    bounds: { xmin: 0, xmax: 2.1, ymin: 0, ymax: 1.4 },
    gravity: null,
    ...circular({ center: [1.35, 0.52], r: 0.38, speed: 1.0, releaseAngle: Math.PI, dir: -1 }),
    preT: (1.4 * Math.PI * 0.38) / 1.0,
    T: 1.7,
    timeScale: 1.6,
    arcFrom: Math.PI,
    arcTo: 2.4 * Math.PI,
  },
  {
    id: 'dock',
    phase: 'retest',
    kind: 'ledge',
    view: 'side',
    twin: 'table',
    title: 'The loading dock',
    prompt: 'Seen from the side: a cart rolls at a steady speed along a flat loading dock and off the edge. Draw the cart’s path to the ground.',
    bounds: { xmin: -0.8, xmax: 2.2, ymin: 0, ymax: 2 },
    ground: 0,
    gravity: { down: G },
    ...linear([0, 1.2], [2.5, 0]),
    preT: 0.4,
    T: 0.8,
    timeScale: fallTime(1.2),
    ledgeHeight: 1.2,
  },
  {
    id: 'heli',
    phase: 'retest',
    kind: 'carrier',
    carrier: 'heli',
    view: 'side',
    twin: 'plane',
    title: 'The rescue helicopter',
    prompt: 'A helicopter flying level at a steady speed drops a supply box. Ignore air resistance. Draw the box’s path to the ground.',
    bounds: { xmin: -40, xmax: 200, ymin: 0, ymax: 160 },
    ground: 0,
    gravity: { down: G },
    ...linear([0, 120], [30, 0]),
    preT: 1.5,
    T: 5.4,
    timeScale: fallTime(120),
  },
  // ---------- consequences ----------
  {
    id: 'orbit',
    phase: 'consequence',
    kind: 'orbit',
    view: 'space',
    title: 'The Moon',
    prompt: 'The Moon moves sideways while Earth pulls it in.',
    bounds: { xmin: -1.65, xmax: 1.65, ymin: -1.1, ymax: 1.1 },
    gravity: { center: [0, 0], GM: 1, radius: 0.22 },
    ...linear([0, 0.95], [-Math.sqrt(1 / 0.95), 0]),
    preT: 0,
    T: (2 * Math.PI * 0.95) / Math.sqrt(1 / 0.95),
    timeScale: (2 * Math.PI * 0.95) / Math.sqrt(1 / 0.95),
  },
  {
    id: 'hammer',
    phase: 'consequence',
    kind: 'hammer',
    view: 'top',
    title: 'The hammer throw',
    prompt: 'An athlete spins and releases a hammer toward the landing sector.',
    bounds: { xmin: 0, xmax: 33, ymin: 0, ymax: 22 },
    gravity: null,
    ...circular({ center: [5, 11], r: 1.8, speed: 25, releaseAngle: Math.PI / 2, dir: -1 }),
    preT: (2 * Math.PI * 1.8) / 25,
    T: 1.2,
    timeScale: 1.0,
  },
];

export const scenarioById = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));
export const byPhase = (phase) => SCENARIOS.filter((s) => s.phase === phase);
