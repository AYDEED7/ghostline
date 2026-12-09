// Procedural situations for the Ghost Duel. Each one is a new surface (object, size,
// speed, direction, view) with the same physics as the hand-made scenes, so a learner
// can't succeed by remembering a picture. Every generated scene is checked: it must be
// able to test the law the duel is aiming at, and the old ghost must draw a visibly
// different path from reality, or it is thrown away.

import { scenarioById } from './scenarios.js';
import { rng } from './synthetic.js';

const G = 9.8;
const TOP = { xmin: 0, xmax: 2.1, ymin: 0, ymax: 1.4 };

export const FAMILIES = {
  tube: { view: 'top', laws: ['curve', 'fling'] },
  track: { view: 'top', laws: ['curve', 'fling'] },
  wheel: { view: 'top', laws: ['curve', 'fling'] },
  sling: { view: 'top', laws: ['curve', 'fling'] },
  ledge: { view: 'side', laws: ['inertia'] },
  table: { view: 'side', laws: ['inertia'] },
  carrier: { view: 'side', laws: ['inertia'] },
};

const STORIES = {
  tube: [
    ['The bent straw', 'Seen from above: a ball bearing shoots through a curled drinking straw lying on a smooth glass table.'],
    ['The gutter bend', 'Seen from above: a marble rolls fast through a curved section of gutter lying flat on a smooth floor.'],
    ['The pipe elbow', 'Seen from above: a puck slides through a curved pipe on an air-hockey table.'],
  ],
  track: [
    ['The curling board', 'Seen from above: a curling stone slides along the inside of a curved board on smooth ice and runs off its end.'],
    ['The skate-park rail', 'Seen from above: a skateboard wheel rolls along the inside of a curved rail on a flat, smooth floor and runs off its end.'],
    ['The cereal bowl rim', 'Seen from above: a pea rolls around the inside of a curved wall on a smooth tray and runs off where the wall ends.'],
  ],
  wheel: [
    ['The muddy bike wheel', 'Seen from above: a bike lies on its side with its back wheel spinning flat, and a clump of mud flies off the rim at the point shown. Ignore gravity.'],
    ['The pottery wheel', 'Seen from above: a spinning pottery wheel flings a drop of wet clay off its edge at the point shown.'],
    ['The roundabout', 'Seen from above: a playground roundabout spins and a ball rolls off its edge at the point shown. Ignore friction.'],
  ],
  sling: [
    ['The snapped tether', 'Seen from above, in a space station: an astronaut whirls a tool on a tether. The tether snaps at the point shown.'],
    ['The conker string', 'Seen from above: a conker is whirled on a string over a smooth ice rink. The string snaps at the point shown.'],
    ['The spinning bucket', 'Seen from above, in orbit: a bucket on a rope is swung in a circle. The rope breaks at the point shown.'],
  ],
  ledge: [
    ['The bookshelf', 'Seen from the side: a toy car rolls at a steady speed along a flat shelf and off the end. Draw its path to the floor.'],
    ['The truck bed', 'Seen from the side: a box slides at a steady speed off the back of a flat truck bed. Ignore air resistance. Draw its path to the ground.'],
    ['The diving platform', 'Seen from the side: a swimmer runs off a flat diving platform at a steady speed. Draw the path to the water.'],
  ],
  table: [
    ['The desk edge', 'Seen from the side: a coin slides along a desk and off the edge. Draw its path to the floor.'],
    ['The kitchen counter', 'Seen from the side: a marble rolls along a kitchen counter and off the edge. Draw its path to the floor.'],
  ],
  carrier: [
    ['The water bomber', 'A firefighting plane flying level at constant speed releases a water capsule. Ignore air resistance. Draw its path to the ground.', 'plane'],
    ['The seed drone', 'A drone flying level at constant speed drops a seed pod. Ignore air resistance. Draw its path to the ground.', 'drone'],
    ['The rescue buoy', 'A helicopter flying level at a steady speed drops a rescue buoy. Ignore air resistance. Draw its path to the water.', 'heli'],
  ],
};

const between = (r, a, b) => a + r() * (b - a);
const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];

function circularScene(r, family) {
  const radius = between(r, 0.27, 0.37);
  const speed = family === 'sling' ? 1.2 : 1.0;
  const dir = r() < 0.5 ? 1 : -1;
  // Choose a release angle whose direction of motion points into the open right side.
  let th = 0;
  for (let i = 0; i < 40; i++) {
    th = between(r, -Math.PI, Math.PI);
    const vx = -Math.sin(th) * dir;
    if (vx > 0.55) break;
  }
  const center = [between(r, radius + 0.16, 0.85), between(r, radius + 0.14, TOP.ymax - radius - 0.14)];
  const omega = (dir * speed) / radius;
  const p = [center[0] + radius * Math.cos(th), center[1] + radius * Math.sin(th)];
  const v = [-Math.sin(th) * speed * dir, Math.cos(th) * speed * dir];
  const span = family === 'track' ? 1.4 * Math.PI : family === 'tube' ? 1.5 * Math.PI : 2 * Math.PI;
  const from = dir > 0 ? th - span : th;
  const base = {
    bounds: { ...TOP },
    gravity: null,
    release: { p, v, center, omega, r: radius },
    pre: (t) => {
      const a = th + omega * t;
      return [center[0] + radius * Math.cos(a), center[1] + radius * Math.sin(a)];
    },
    preT: (Math.min(span, 1.8 * Math.PI) * radius) / speed,
    T: family === 'sling' ? 1.4 : 1.7,
    timeScale: family === 'sling' ? 1.4 : 1.6,
  };
  if (family === 'tube') Object.assign(base, { tubeFrom: from, tubeTo: from + span });
  if (family === 'track') Object.assign(base, { arcFrom: from, arcTo: from + span });
  return base;
}

function fallingScene(r, family, carrier) {
  const ranges = {
    table: { h: [0.72, 1.05], v: [1.2, 2.4] },
    ledge: { h: [1.1, 5], v: [2, 5.5] },
    plane: { h: [320, 650], v: [55, 90] },
    drone: { h: [28, 70], v: [8, 16] },
    heli: { h: [80, 150], v: [20, 38] },
  }[carrier || family];
  const h = between(r, ...ranges.h);
  const v = between(r, ...ranges.v);
  const tf = Math.sqrt((2 * h) / G);
  const R = v * tf;
  // 3:2 picture: release near the top, the Newtonian landing point 30-60% across.
  let W = Math.max((1.5 * h) / 0.78, R / between(r, 0.32, 0.6));
  const H = W / 1.5;
  const xmin = -between(r, 0.18, 0.3) * W;
  const base = {
    bounds: { xmin, xmax: xmin + W, ymin: 0, ymax: H },
    ground: 0,
    gravity: { down: G },
    release: { p: [0, h], v: [v, 0] },
    pre: (t) => [v * t, h],
    preT: Math.min(0.6, (0.12 * W) / v),
    T: tf * 1.2,
    timeScale: tf,
  };
  if (family === 'table') base.tableHeight = h - 0.02;
  if (family === 'ledge') base.ledgeHeight = h;
  if (carrier) base.preT = (0.15 * W) / v;
  return base;
}

/** Make one situation of a family from a seed. Registers it so the renderer and inference can find it. */
export function generate(family, seed) {
  const r = rng(seed * 7919 + family.length * 104729);
  const story = pick(r, STORIES[family]);
  const geom = FAMILIES[family].view === 'top' ? circularScene(r, family) : fallingScene(r, family, story[2]);
  const s = {
    id: `gen-${family}-${seed}`,
    phase: 'duel',
    kind: family,
    carrier: story[2],
    view: FAMILIES[family].view,
    title: story[0],
    prompt: `${story[1]}${FAMILIES[family].view === 'top' && !/Draw/.test(story[1]) ? ' Draw its path.' : ''}`,
    generated: true,
    ...geom,
  };
  scenarioById[s.id] = s;
  return s;
}
