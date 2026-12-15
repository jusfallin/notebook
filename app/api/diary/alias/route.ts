import { createHash, timingSafeEqual } from 'node:crypto';
import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
type Alias = { hash: string; box: string };
const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
  Vary: 'Authorization',
};
const fail = (status: number) => new Response(null, { status, headers });
const windowMs = 10 * 60 * 1000;
const attempts = new Map<string, { count: number; expires: number }>();

export async function GET(req: NextRequest) {
  if (req.headers.get('sec-fetch-site') === 'cross-site') return fail(403);
  const auth = req.headers.get('authorization');
  if (!auth || !/^Bearer [0-9a-f]{64}$/.test(auth)) return fail(401);
  const ip = (req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const now = Date.now();
  for (const [key, value] of attempts) if (value.expires <= now) attempts.delete(key);
  const previous = attempts.get(ip);
  if (previous && previous.count >= 8) return fail(429);
  try {
    const aliases = JSON.parse(process.env.DEKA_ALIASES || '[]') as Alias[];
    const hash = createHash('sha256').update(auth.slice(7)).digest();
    const matched = aliases.find((alias) =>
      /^[0-9a-f]{64}$/.test(alias.hash) && timingSafeEqual(hash, Buffer.from(alias.hash, 'hex')),
    );
    if (!matched) {
      if (attempts.size < 10000 || previous)
        attempts.set(ip, { count: (previous?.count || 0) + 1, expires: previous?.expires || now + windowMs });
      return fail(401);
    }
    attempts.delete(ip);
    return Response.json({ box: matched.box }, { headers });
  } catch {
    return fail(503);
  }
}
