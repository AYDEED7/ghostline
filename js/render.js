// Ghostline canvas stage: draws a scene on graph paper, records the learner's pen
// stroke, and plays back paths (ghost, reality, engine) as stroboscopic photographs.

import { positionAt } from './physics.js';

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function palette(el) {
  const cs = getComputedStyle(el);
  const v = (n) => cs.getPropertyValue(n).trim();
  // light-dark() resolves through color; read each var via a probe element
  return { paper: v('--paper'), grid: v('--grid'), gridMajor: v('--grid-major'), ink: v('--ink'), muted: v('--muted'), line: v('--line'), surface: v('--surface'), pen: v('--pen'), ghost: v('--ghost'), real: v('--real'), engine: v('--engine'), earth: v('--earth') };
}

// light-dark() values come back unresolved from getPropertyValue; resolve them with a probe.
const probe = document.createElement('span');
probe.style.display = 'none';
document.body.appendChild(probe);
function resolveColors(raw) {
  const out = {};
  for (const [k, val] of Object.entries(raw)) {
    probe.style.color = val;
    out[k] = getComputedStyle(probe).color;
  }
  return out;
}
let colorCache = null;
export function colors() {
  if (!colorCache) colorCache = resolveColors(palette(document.documentElement));
  return colorCache;
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  colorCache = null;
  Stage.all.forEach((s) => s.draw());
});
new MutationObserver(() => {
  colorCache = null;
  Stage.all.forEach((s) => s.draw());
}).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

export class Stage {
  static all = new Set();

  constructor(fig, scenario, opts = {}) {
    this.fig = fig;
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('role', 'img');
    fig.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.interactive = Boolean(opts.interactive);
    this.onStroke = opts.onStroke || (() => {});
    this.stroke = [];
    this.paths = []; // [{pts, kind:'ghost'|'real'|'engine'|'pen'|'faint', progress, label}]
    this.prePlay = opts.prePlay !== false;
    this.carrierT = null;
    this.setScenario(scenario);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(fig);
    if (this.interactive) this.bindPointer();
    Stage.all.add(this);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    Stage.all.delete(this);
  }

  setScenario(s) {
    this.s = s;
    this.stroke = [];
    this.paths = [];
    this.canvas.setAttribute('aria-label', `${s.title}. ${s.prompt}`);
    this.t0 = performance.now();
    this.resize();
  }

  resize() {
    const r = this.fig.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = r.width;
    this.H = r.height;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const b = this.s.bounds;
    this.k = Math.min(this.W / (b.xmax - b.xmin), this.H / (b.ymax - b.ymin));
    this.draw();
  }

  px(x, y) {
    const b = this.s.bounds;
    return [(x - b.xmin) * this.k, this.H - (y - b.ymin) * this.k];
  }

  world(px, py) {
    const b = this.s.bounds;
    return [px / this.k + b.xmin, (this.H - py) / this.k + b.ymin];
  }

  // ---------- input ----------
  bindPointer() {
    const c = this.canvas;
    let drawing = false;
    const pt = (e) => {
      const r = c.getBoundingClientRect();
      return this.world(e.clientX - r.left, e.clientY - r.top);
    };
    c.addEventListener('pointerdown', (e) => {
      if (!this.interactive) return;
      e.preventDefault();
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic or already-released pointer: drawing still works without capture */
      }
      drawing = true;
      this.stroke = [pt(e)];
      this.prePlay = false;
      this.draw();
    });
    c.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = pt(e);
      const last = this.stroke[this.stroke.length - 1];
      const [ax, ay] = this.px(...last);
      const [bx, by] = this.px(...p);
      if (Math.hypot(ax - bx, ay - by) >= 2.5) {
        this.stroke.push(p);
        this.draw();
      }
    });
    const end = () => {
      if (!drawing) return;
      drawing = false;
      this.onStroke(this.stroke);
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
  }

  strokeLengthPx() {
    let L = 0;
    for (let i = 1; i < this.stroke.length; i++) {
      const [ax, ay] = this.px(...this.stroke[i - 1]);
      const [bx, by] = this.px(...this.stroke[i]);
      L += Math.hypot(ax - bx, ay - by);
    }
    return L;
  }

  clearStroke() {
    this.stroke = [];
    this.prePlay = true;
    this.t0 = performance.now();
    this.draw();
  }

  // ---------- playback ----------
  /** Add a path layer. kind: ghost | real | engine | pen | faint. */
  addPath(pts, kind, label) {
    const p = { pts, kind, label, progress: 1 };
    this.paths.push(p);
    this.draw();
    return p;
  }

  clearPaths() {
    this.paths = [];
    this.draw();
  }

  /** Animate a layer from 0 to 1 over `ms`. Resolves when done. */
  animate(layer, ms = 1800) {
    if (reduceMotion()) {
      layer.progress = 1;
      this.draw();
      return Promise.resolve();
    }
    layer.progress = 0;
    const start = performance.now();
    return new Promise((resolve) => {
      const step = (now) => {
        layer.progress = Math.min(1, (now - start) / ms);
        this.draw();
        if (layer.progress < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  loop(now) {
    if (this.prePlay && !reduceMotion() && this.s.preT > 0) this.draw(now);
    this.raf = requestAnimationFrame(this.loop);
  }

  // ---------- drawing ----------
  draw(now = performance.now()) {
    if (!this.W) return;
    const ctx = this.ctx;
    const C = colors();
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, this.W, this.H);
    this.drawGrid(C);
    this.drawSetup(C, now);
    for (const p of this.paths) this.drawLayer(p, C);
    if (this.stroke.length) this.drawPolyline(this.stroke, C.pen, 3.5, null, 1);
    this.drawObject(C, now);
  }

  drawGrid(C) {
    const ctx = this.ctx;
    const step = Math.max(12, Math.round(this.W / 42));
    ctx.lineWidth = 1;
    for (let i = 0, x = 0.5; x < this.W; x += step, i++) {
      ctx.strokeStyle = i % 5 === 0 ? C.gridMajor : C.grid;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.H);
      ctx.stroke();
    }
    for (let i = 0, y = this.H - 0.5; y > 0; y -= step, i++) {
      ctx.strokeStyle = i % 5 === 0 ? C.gridMajor : C.grid;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.W, y);
      ctx.stroke();
    }
  }

  // time on the pre-release loop, in simulation seconds (<= 0), or 0 when holding
  preTime(now) {
    const s = this.s;
    if (!this.prePlay || reduceMotion() || !s.preT) return 0;
    const show = 1600;
    const hold = 900;
    const ph = (now - this.t0) % (show + hold);
    return ph < show ? -s.preT * (1 - ph / show) : 0;
  }

  drawSetup(C, now) {
    const s = this.s;
    const ctx = this.ctx;
    const k = this.k;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const ink = C.ink;
    const t = this.preTime(now);

    if (s.ground !== undefined) {
      const [, gy] = this.px(0, s.ground);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(this.W, gy);
      ctx.stroke();
      ctx.lineWidth = 1;
      for (let x = -10; x < this.W; x += 10) {
        ctx.beginPath();
        ctx.moveTo(x, gy + 1);
        ctx.lineTo(x + 7, gy + 8);
        ctx.stroke();
      }
    }

    if (s.kind === 'table' || s.kind === 'ledge') {
      const h = s.kind === 'table' ? s.tableHeight : s.ledgeHeight;
      const [x0, y0] = this.px(s.bounds.xmin - 1, h);
      const [x1, y1] = this.px(0, 0);
      ctx.fillStyle = C.surface;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      if (s.kind === 'table') {
        ctx.fillRect(x0, y0, x1 - x0, 0.05 * k);
        ctx.strokeRect(x0, y0, x1 - x0, 0.05 * k);
        for (const lx of [x1 - 0.1 * k, x1 - 0.7 * k]) {
          ctx.beginPath();
          ctx.moveTo(lx, y0 + 0.05 * k);
          ctx.lineTo(lx, y1);
          ctx.stroke();
        }
      } else {
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      }
    }

    if (s.kind === 'tube') {
      const [cx, cy] = this.px(...s.release.center);
      const r = s.release.r * k;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      for (const rr of [r - 0.045 * k, r + 0.045 * k]) {
        ctx.beginPath();
        ctx.arc(cx, cy, rr, -s.tubeFrom, -s.tubeTo, true);
        ctx.stroke();
      }
    }

    if (s.kind === 'track') {
      // a curved barrier: the object slides along its inside, then runs off the end
      const [cx, cy] = this.px(...s.release.center);
      const r = s.release.r * k;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 0.035 * k, -s.arcFrom, -s.arcTo, s.arcTo > s.arcFrom);
      ctx.stroke();
    }

    if (s.kind === 'rail') {
      const [cx, cy] = this.px(...s.release.center);
      const r = s.release.r * k;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 0.03 * k, 0.35, 2 * Math.PI - 0.05, false);
      ctx.stroke();
    }

    if (s.kind === 'wheel') {
      const [cx, cy] = this.px(...s.release.center);
      const r = s.release.r * k;
      ctx.fillStyle = C.surface;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const spin = t * s.release.omega;
      for (let i = 0; i < 6; i++) {
        const a = -(spin + (i * Math.PI) / 3);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }
    }

    if (s.kind === 'sling' || s.kind === 'hammer') {
      const [cx, cy] = this.px(...s.release.center);
      if (s.kind === 'hammer') {
        const half = (34.92 / 2) * (Math.PI / 180);
        ctx.strokeStyle = C.muted;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        for (const a of [half, -half]) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * this.W, cy - Math.sin(a) * this.W);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.arc(cx, cy, 1.07 * k, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      if (t < 0) {
        const p = s.pre(t);
        const [bx, by] = this.px(...p);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    }

    if (s.kind === 'orbit') {
      const [cx, cy] = this.px(0, 0);
      ctx.fillStyle = C.earth;
      ctx.beginPath();
      ctx.arc(cx, cy, s.gravity.radius * k, 0, Math.PI * 2);
      ctx.fill();
    }

    if (s.kind === 'carrier') {
      const cxw = s.release.p[0] + s.release.v[0] * (this.carrierT ?? t);
      const [x, y] = this.px(cxw, s.release.p[1]);
      this.drawCarrier(s.carrier, x, y, C);
    }

    // faint strobe of the approach, so direction of travel is visible in a still image
    if (s.preT > 0 && s.kind !== 'carrier') {
      ctx.fillStyle = C.muted;
      for (let i = 1; i <= 7; i++) {
        const tt = -(s.preT * i) / 9;
        const [ax, ay] = this.px(...s.pre(tt));
        ctx.globalAlpha = 0.5 - i * 0.05;
        ctx.beginPath();
        ctx.arc(ax, ay, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  drawCarrier(kind, x, y, C) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = C.ink;
    ctx.strokeStyle = C.ink;
    if (kind === 'plane') {
      const L = Math.max(46, this.W * 0.075);
      ctx.beginPath();
      ctx.ellipse(x, y - 10, L / 2, L / 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - L * 0.05, y - 10);
      ctx.lineTo(x - L * 0.22, y - 10 - L * 0.34);
      ctx.lineTo(x - L * 0.06, y - 10 - L * 0.34);
      ctx.lineTo(x + L * 0.14, y - 10);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - L * 0.42, y - 12);
      ctx.lineTo(x - L * 0.52, y - 12 - L * 0.22);
      ctx.lineTo(x - L * 0.42, y - 12 - L * 0.22);
      ctx.lineTo(x - L * 0.32, y - 12);
      ctx.fill();
    } else if (kind === 'heli') {
      const L = Math.max(44, this.W * 0.07);
      ctx.beginPath();
      ctx.ellipse(x + L * 0.05, y - 12, L * 0.24, L * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - L * 0.15, y - 13);
      ctx.lineTo(x - L * 0.62, y - 16);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - L * 0.62, y - 22);
      ctx.lineTo(x - L * 0.62, y - 10);
      ctx.moveTo(x + L * 0.05, y - 12 - L * 0.13);
      ctx.lineTo(x + L * 0.05, y - 16 - L * 0.16);
      ctx.moveTo(x - L * 0.45, y - 16 - L * 0.16);
      ctx.lineTo(x + L * 0.55, y - 16 - L * 0.16);
      ctx.moveTo(x - L * 0.18, y - 1);
      ctx.lineTo(x + L * 0.28, y - 1);
      ctx.stroke();
    } else {
      const L = Math.max(36, this.W * 0.06);
      ctx.fillRect(x - L * 0.25, y - 16, L * 0.5, 9);
      ctx.lineWidth = 2;
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x, y - 12);
        ctx.lineTo(x + sx * L * 0.5, y - 20);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x + sx * L * 0.5, y - 22, L * 0.18, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawObject(C, now) {
    // the object at its release point (or on the approach loop)
    const s = this.s;
    if (s.kind === 'orbit') return this.drawMoonAt(s.release.p, C);
    if (this.paths.some((p) => p.kind === 'real' || p.kind === 'theory')) return;
    const t = this.preTime(now);
    const p = t < 0 ? s.pre(t) : s.release.p;
    const [x, y] = this.px(...p);
    const ctx = this.ctx;
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    if (this.interactive && !this.stroke.length && t === 0) {
      ctx.strokeStyle = C.pen;
      ctx.lineWidth = 2;
      const pulse = reduceMotion() ? 0 : (Math.sin(now / 220) + 1) * 2;
      ctx.beginPath();
      ctx.arc(x, y, 13 + pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawMoonAt(p, C) {
    const [x, y] = this.px(...p);
    const ctx = this.ctx;
    ctx.fillStyle = C.muted;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPolyline(pts, color, width, dash, progress) {
    const ctx = this.ctx;
    const n = Math.max(2, Math.ceil(pts.length * progress));
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = 0; i < Math.min(n, pts.length); i++) {
      const q = pts[i];
      const [x, y] = this.px(q.x ?? q[0], q.y ?? q[1]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawLayer(layer, C) {
    const { pts, kind, progress } = layer;
    if (kind === 'ghost') {
      this.drawPolyline(pts, C.ghost, 3, [7, 7], progress);
      if (progress >= 1 && layer.label) this.label(pts, layer.label, C.ghost, C);
    } else if (kind === 'engine') {
      this.drawPolyline(pts, C.engine, 2.5, null, progress);
    } else if (kind === 'pen') {
      this.drawPolyline(pts, C.pen, 3.5, null, progress);
    } else if (kind === 'faint') {
      this.ctx.globalAlpha = 0.35;
      this.drawPolyline(pts, C.muted, 2, [3, 5], progress);
      this.ctx.globalAlpha = 1;
    } else if (kind === 'real' || kind === 'theory') {
      this.drawStrobe(layer, C, kind === 'theory' ? C.ghost : C.real);
    }
  }

  drawStrobe(layer, C, color) {
    const { pts, progress } = layer;
    const ctx = this.ctx;
    const T = pts[pts.length - 1].t;
    const tNow = T * progress;
    // thin trace
    this.ctx.globalAlpha = 0.5;
    this.drawPolyline(pts.filter((p) => p.t <= tNow), color, 1.5, null, 1);
    this.ctx.globalAlpha = 1;
    const flashes = 16;
    ctx.fillStyle = color;
    for (let i = 0; i <= flashes; i++) {
      const t = (T * i) / flashes;
      if (t > tNow + 1e-9) break;
      const p = positionAt(pts, t);
      const [x, y] = this.px(p.x, p.y);
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    const p = positionAt(pts, tNow);
    const [x, y] = this.px(p.x, p.y);
    if (this.s.kind === 'carrier') this.carrierT = tNow;
    if (this.s.kind === 'orbit') {
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (progress >= 1 && layer.label) this.label(pts, layer.label, color, C);
  }

  label(pts, text, color, C) {
    const q = pts[pts.length - 1];
    let [x, y] = this.px(q.x ?? q[0], q.y ?? q[1]);
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '600 13px "IBM Plex Sans", system-ui, sans-serif';
    const w = ctx.measureText(text).width;
    x = Math.min(Math.max(x + 8, 6), this.W - w - 8);
    y = Math.min(Math.max(y - 10, 16), this.H - 8);
    ctx.lineWidth = 4;
    ctx.strokeStyle = C.paper;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }
}
