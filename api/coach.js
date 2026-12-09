// Vercel serverless function: same contract as server.js's /api/coach.
// Set ANTHROPIC_API_KEY in the Vercel project's environment variables.
import { analyzeExplanation, coachStatus } from '../lib/coach.js';

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method === 'GET') return res.status(200).json(await coachStatus());
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  return res.status(200).json(await analyzeExplanation({ explanation: body.explanation, theoryId: body.theoryId, hand: body.hand }));
}
