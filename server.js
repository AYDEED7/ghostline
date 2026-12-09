// Ghostline local server: serves the static app and the optional /api/coach endpoint.
// No dependencies are required to run it. With ANTHROPIC_API_KEY set and
// @anthropic-ai/sdk installed, explanations are analysed by Claude; otherwise the
// offline rubric is used. The API key never leaves this process.

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeExplanation, coachStatus } from './lib/coach.js';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PORT = Number(process.env.PORT) || 5173;
const PUBLIC = new Set(['index.html', 'teacher.html', 'css', 'js', 'assets', 'favicon.svg']);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

// Small per-IP limiter for the AI endpoint (cost and abuse protection).
const hits = new Map();
function allowed(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length <= 20;
}

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

async function readJson(req, limit = 4096) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new Error('too large');
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/coach' && req.method === 'GET') return send(res, 200, await coachStatus());
    if (url.pathname === '/api/coach' && req.method === 'POST') {
      if (!allowed(req.socket.remoteAddress || 'x')) return send(res, 429, { error: 'Too many requests. Try again in a minute.' });
      const body = await readJson(req);
      return send(res, 200, await analyzeExplanation({ explanation: body.explanation, theoryId: body.theoryId, hand: body.hand }));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed' });

    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const top = rel.split('/')[0];
    if (!PUBLIC.has(top)) return send(res, 404, 'Not found', 'text/plain');
    const file = normalize(join(ROOT, rel));
    if (!file.startsWith(ROOT)) return send(res, 403, 'Forbidden', 'text/plain');
    const info = await stat(file).catch(() => null);
    if (!info || !info.isFile()) return send(res, 404, 'Not found', 'text/plain');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(await readFile(file));
  } catch (err) {
    send(res, 400, { error: 'Bad request' });
  }
});

server.listen(PORT, async () => {
  const s = await coachStatus();
  console.log(`Ghostline running at http://localhost:${PORT}`);
  console.log(s.ai ? `Explanation coach: Claude (${s.model})` : 'Explanation coach: offline rubric (set ANTHROPIC_API_KEY and npm install to enable Claude)');
});
