import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';

export type Reader = { id: 'D' | 'B'; hash: string; box: string };
type Alias = Pick<Reader, 'hash' | 'box'>;
export const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
  Vary: 'Cookie, Authorization, X-Deka-Session',
};
export function fail(status: number) {
  const result = new Response(null, { status, headers });
  if (status === 429) result.headers.set('Retry-After', '600');
  return result;
}
export function sameSite(req: NextRequest) {
  const site = req.headers.get('sec-fetch-site'),
    origin = req.headers.get('origin');
  if (site && site !== 'same-origin' && site !== 'none') return false;
  if (origin) {
    const host = req.headers.get('host');
    if (!host || origin !== (process.env.VERCEL ? 'https:' : req.nextUrl.protocol) + '//' + host)
      return false;
  }
  return true;
}
const attempts = new Map<string, { count: number; until: number }>();
const windowMs = 600000;
export function checkLogin(req: NextRequest, kind: 'alias' | 'unlock') {
  if (!sameSite(req)) return fail(403);
  const auth = req.headers.get('authorization') || '';
  if (!/^Bearer [0-9a-f]{64}$/.test(auth)) return fail(401);
  const addr = process.env.VERCEL
    ? req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-forwarded-for')
    : 'local';
  const bucket = kind + ':' + (addr || 'unknown').split(',')[0].trim();
  const now = Date.now();
  for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
  const previous = attempts.get(bucket);
  if ((previous?.count || 0) >= 8 || (!previous && attempts.size >= 5000)) return fail(429);
  const proof = createHash('sha256').update(auth.slice(7)).digest();
  const records = JSON.parse(
    (kind === 'alias' ? process.env.DEKA_ALIASES : process.env.DEKA_KEYS) || '[]',
  ) as Array<Reader | Alias>;
  let match: Reader | Alias | undefined;
  for (const record of records) {
    if (/^[a-f0-9]{64}$/.test(record.hash) && timingSafeEqual(proof, Buffer.from(record.hash, 'hex')))
      match = record;
  }
  if (!match) {
    attempts.set(bucket, {
      count: (previous?.count || 0) + 1,
      until: previous?.until || now + windowMs,
    });
    return fail(401);
  }
  attempts.delete(bucket);
  return match;
}
// Each tab must have both the in-memory random binding and its host-only HttpOnly cookie.
// A key rotation invalidates every old signature. No new long-lived secret in the client.
const seconds = 8 * 3600;
function mac(payload: string) {
  const config = process.env.DEKA_KEYS;
  if (!config || config.length < 64) throw Error('Missing server key material');
  const key = createHmac('sha256', config).update('deka/cookie/v1').digest();
  return createHmac('sha256', key).update(payload).digest('hex');
}
function binding(req: NextRequest) {
  const id = req.headers.get('x-deka-session') || '';
  return /^[\da-f]{32}$/.test(id) ? id : '';
}
function cookie(req: NextRequest) {
  const secure = !!process.env.VERCEL || req.nextUrl.protocol === 'https:';
  const token = binding(req);
  if (!token) return null;
  return {
    token,
    name: (secure ? '__Host-' : '') + 'deka-' + token.slice(0, 16),
    flags: '; Path=/; HttpOnly; SameSite=Strict' + (secure ? '; Secure' : ''),
  };
}
export function openSession(req: NextRequest, user: Reader) {
  const c = cookie(req);
  if (!c) return fail(400);
  const data = user.id + '.' + (Date.now() + seconds * 1000);
  const signature = mac(c.token + '.' + data);
  const response = Response.json(
    { id: user.id, box: user.box, names: JSON.parse(process.env.DEKA_NAMES || '{}') },
    { headers },
  );
  response.headers.set(
    'Set-Cookie',
    c.name + '=' + data + '.' + signature + '; Max-Age=' + seconds + c.flags,
  );
  return response;
}
export function hasSession(req: NextRequest) {
  const c = cookie(req);
  if (!c) return false;
  const value = req.cookies.get(c.name)?.value || '';
  if (!/^[DB]\.\d{13}\.[a-f0-9]{64}$/.test(value)) return false;
  const [id, expiry, tag] = value.split('.');
  return (
    Number(expiry) > Date.now() &&
    timingSafeEqual(Buffer.from(tag, 'hex'), Buffer.from(mac(c.token + '.' + id + '.' + expiry), 'hex'))
  );
}
export function closeSession(req: NextRequest) {
  const c = cookie(req);
  if (!c || !sameSite(req)) return fail(403);
  const response = new Response(null, { status: 204, headers });
  response.headers.set('Set-Cookie', c.name + '=; Max-Age=0' + c.flags);
  return response;
}
