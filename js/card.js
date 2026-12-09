// Result card: a 1200x630 image of a report, for saving or sharing.
// It contains only what the report already shows on screen: no name, no typed text.

import { colors } from './render.js';

const W = 1200;
const H = 630;
const FONT = '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif';

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * @param {object} o
 * @param {string} o.kicker    small line above the title
 * @param {string} o.title     the report headline
 * @param {{n:string,label:string}[]} o.figures up to 3 headline numbers
 * @param {HTMLCanvasElement|null} o.thumb one scene from the report, drawn as on screen
 * @param {string} o.url       where others can try it
 */
export function renderCard({ kicker, title, figures = [], thumb = null, url = '' }) {
  const C = colors();
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  // graph paper
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);
  for (let x = 0; x <= W; x += 30) {
    ctx.strokeStyle = x % 150 === 0 ? C.gridMajor : C.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 30) {
    ctx.strokeStyle = y % 150 === 0 ? C.gridMajor : C.grid;
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }

  // brand mark: the pen line and its dashed ghost
  const bx = 64;
  const by = 58;
  ctx.lineCap = 'round';
  ctx.strokeStyle = C.pen;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(bx, by + 26);
  ctx.bezierCurveTo(bx + 15, by + 26, bx + 24, by + 5, bx + 50, by + 5);
  ctx.stroke();
  ctx.strokeStyle = C.ghost;
  ctx.lineWidth = 4;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(bx, by + 26);
  ctx.bezierCurveTo(bx + 18, by + 25, bx + 30, by + 12, bx + 50, by + 12);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = C.ink;
  ctx.font = `700 30px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Ghostline', bx + 64, by + 27);

  // headline
  const left = 64;
  const colW = 600;
  ctx.fillStyle = C.muted;
  ctx.font = `500 21px ${FONT}`;
  wrap(ctx, kicker, colW).slice(0, 2).forEach((l, i) => ctx.fillText(l, left, 150 + i * 28));
  ctx.fillStyle = C.ink;
  let size = 52;
  let lines;
  do {
    ctx.font = `700 ${size}px ${FONT}`;
    lines = wrap(ctx, title, colW);
    size -= 4;
  } while (lines.length > 3 && size > 30);
  const lh = Math.round((size + 4) * 1.12);
  lines.slice(0, 4).forEach((l, i) => ctx.fillText(l, left, 222 + i * lh));

  // figures
  const fy = 452;
  figures.slice(0, 3).forEach((f, i) => {
    const x = left + i * 205;
    ctx.fillStyle = C.ink;
    ctx.fillRect(x, fy - 2, 180, 2);
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText(String(f.n), x, fy + 46);
    ctx.fillStyle = C.muted;
    ctx.font = `400 17px ${FONT}`;
    wrap(ctx, f.label, 180).slice(0, 3).forEach((l, j) => ctx.fillText(l, x, fy + 74 + j * 22));
  });

  // one scene from the report
  const tx = 700;
  const ty = 110;
  const tw = 436;
  const th = Math.round((tw * 2) / 3);
  if (thumb) {
    ctx.fillStyle = C.paper;
    ctx.fillRect(tx, ty, tw, th);
    ctx.drawImage(thumb, tx, ty, tw, th);
  }
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 2;
  ctx.strokeRect(tx, ty, tw, th);

  // legend
  const ly = ty + th + 36;
  const items = [
    ['pen', 'Your drawing'],
    ['ghost', 'Ghost (old theory)'],
    ['real', 'Reality'],
  ];
  let lx = tx;
  ctx.font = `400 16px ${FONT}`;
  for (const [k, label] of items) {
    if (k === 'real') {
      ctx.fillStyle = C.real;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(lx + 4 + i * 8, ly - 5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = k === 'pen' ? C.pen : C.ghost;
      ctx.lineWidth = 3;
      ctx.setLineDash(k === 'ghost' ? [5, 4] : []);
      ctx.beginPath();
      ctx.moveTo(lx, ly - 5);
      ctx.lineTo(lx + 24, ly - 5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = C.muted;
    ctx.fillText(label, lx + 32, ly);
    lx += 32 + ctx.measureText(label).width + 22;
  }

  // footer
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, H - 64, W, 1);
  ctx.fillStyle = C.muted;
  ctx.font = `500 19px ${FONT}`;
  ctx.fillText(`Draw how things move. Can the ghost predict you?${url ? `  ·  ${url}` : ''}`, left, H - 26);
  return cv;
}

export const cardBlob = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
