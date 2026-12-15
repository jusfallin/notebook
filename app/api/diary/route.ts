import { createHash, timingSafeEqual } from 'node:crypto';
import { get, put, del, head, BlobPreconditionFailedError, BlobError } from '@vercel/blob';
import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Access = { id: 'D' | 'B'; hash: string; box: string };
type Stored = { cipher: string; parts: string[] };
const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
  Vary: 'Authorization',
};
const error = (status: number) => new Response(null, { status, headers });
const json = (data: unknown) => Response.json(data, { headers });
const path = process.env.VERCEL_ENV === 'production' ? 'pair/' : 'staging/';
const main = path + 'diary.json';
const validPart = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id);

function authenticate(request: NextRequest) {
  const auth = request.headers.get('authorization');
  if (!auth || !/^Bearer [0-9a-f]{64}$/.test(auth)) return null;
  const hash = createHash('sha256').update(auth.slice(7)).digest();
  const users = JSON.parse(process.env.DEKA_KEYS || '[]') as Access[];
  return users.find((user) => timingSafeEqual(hash, Buffer.from(user.hash, 'hex')));
}

// Private GET can return a weak HTTP validator. The Blob write API
// requires the authoritative ETag from its metadata, including quotes.
const revision = (tag: string) => tag.replace(/^W\//, '');
async function read(name: string, tag?: string) {
  const result = await get(name, { access: 'private', useCache: false, ifNoneMatch: tag });
  if (!result) return null;
  if (result.statusCode === 304) return 'same';
  return { rev: revision(result.blob.etag), body: await new Response(result.stream).text() };
}
async function diary(req: NextRequest) {
  if (req.headers.get('sec-fetch-site') === 'cross-site') return error(403);
  const user = authenticate(req);
  if (!user) return error(401);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return error(503);
  const query = req.nextUrl.searchParams;
  const part = query.get('part');
  if (part !== null && !validPart(part)) return error(400);
  const name = part ? path + part : main;
  if (req.method === 'GET') {
    if (query.has('unlock'))
      return json({ id: user.id, box: user.box, names: JSON.parse(process.env.DEKA_NAMES || '{}') });
    const item = await read(name, req.headers.get('if-none-match') || undefined);
    if (!item) return part ? error(404) : json({ rev: '', cipher: '' });
    if (item === 'same') return error(304);
    if (part) return new Response(item.body, { headers });
    return json({ rev: item.rev, cipher: (JSON.parse(item.body) as Stored).cipher });
  }
  if (!req.headers.get('content-type')?.startsWith('application/json')) return error(415);
  if (Number(req.headers.get('content-length')) > 4_100_000) return error(413);
  const data = await req.json().catch(() => null);
  if (
    !data ||
    typeof data.cipher !== 'string' ||
    data.cipher.length < 40 ||
    data.cipher.length > 4_000_000 ||
    /[^A-Za-z0-9+/=]/.test(data.cipher)
  )
    return error(400);
  const options = {
    access: 'private' as const,
    addRandomSuffix: false,
    contentType: 'application/octet-stream',
    cacheControlMaxAge: 60,
  };
  if (part) {
    await put(name, data.cipher, options);
    return json({ ok: true });
  }
  if (!Array.isArray(data.parts) || !data.parts.every(validPart) || typeof data.rev !== 'string')
    return error(400);
  const before = await read(main);
  if (before === 'same' || (before?.rev || '') !== revision(data.rev)) return error(409);
  const current = before ? await head(main) : null;
  if (current && (!current.etag || revision(current.etag) !== before?.rev)) return error(409);
  const parts: string[] = data.parts;
  const previous: string[] = before ? JSON.parse(before.body).parts : [];
  const obsolete = previous.filter((k) => !parts.includes(k));
  let saved;
  try {
    saved = await put(main, JSON.stringify({ cipher: data.cipher, parts }), {
      ...options,
      ...(current ? { ifMatch: current.etag } : { allowOverwrite: false }),
    });
  } catch (e) {
    if (
      e instanceof BlobPreconditionFailedError ||
      (!before && e instanceof BlobError && (await read(main)))
    )
      return error(409);
    throw e;
  }
  // IDs are unique per upload. Remove unreferenced media only after an atomic commit.
  if (obsolete.length)
    await del(obsolete.map((id) => path + id)).catch(() => console.warn('Media cleanup deferred'));
  return json({ rev: revision(saved.etag) });
}
async function handle(req: NextRequest) {
  try {
    return await diary(req);
  } catch {
    return error(503);
  }
}
export { handle as GET, handle as PUT };
