// Vercel serverless function: same contract as server.js's /api/coach.
// Set ANTHROPIC_API_KEY in the Vercel project's environment variables (server-side only).
import { analyzeExplanation, coachStatus } from '../lib/coach.js';

const MAX_BODY = 4096;
const PER_MINUTE = 20;

// Best-effort per-IP limiter. Serverless instances do not share memory, so this only
// slows down a single client hammering one instance; set a spend limit on the
// Anthropic account as the real cost cap.
const hits = new Map();
function allowed(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= PER_MINUTE) return false;
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method === 'GET') return res.status(200).json(await coachStatus());
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // Only the Ghostline page on this host may call the coach from a browser.
  const origin = req.headers.origin;
  if (origin) {
    let host = '';
    try { host = new URL(origin).host; } catch {}
    if (host !== req.headers.host) return res.status(403).json({ error: 'Forbidden' });
  }

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (!allowed(ip)) return res.status(429).json({ error: 'Too many requests. Try again in a minute.' });

  const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
  if (raw.length > MAX_BODY) return res.status(413).json({ error: 'Request too large' });
  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch {
    return res.status(400).json({ error: 'Bad JSON' });
  }
  return res.status(200).json(await analyzeExplanation({ explanation: body.explanation, theoryId: body.theoryId, hand: body.hand }));
}
