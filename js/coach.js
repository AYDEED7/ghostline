// Client side of the explanation coach. Tries the server (/api/coach), which may use
// Claude; falls back to the in-browser rubric when no server is present (static
// hosting, offline, or an artifact preview). The learner's text is never stored.
import { analyzeExplanationLocally } from './coach-rubric.js';

// Static hosts with no server functions: don't send a request that can only fail.
const STATIC_HOST = /\.github\.io$/.test(location.hostname);

export async function coach(explanation, theoryId, hand) {
  if (STATIC_HOST) return analyzeExplanationLocally(explanation, hand);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const r = await fetch('api/coach', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ explanation, theoryId, hand }),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error(String(r.status));
    const data = await r.json();
    if (!data || !data.concepts) throw new Error('bad shape');
    return data;
  } catch {
    return analyzeExplanationLocally(explanation, hand);
  } finally {
    clearTimeout(timer);
  }
}
