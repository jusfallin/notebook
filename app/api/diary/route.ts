import {
  checkLogin,
  closeSession,
  fail as error,
  hasSession,
  headers,
  openSession,
  sameSite,
} from '../../../lib/access';
import { get, put, del, head, BlobPreconditionFailedError, BlobError } from '@vercel/blob';
import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Stored = { cipher: string; parts: string[] };
const json = (data: unknown) => Response.json(data, { headers });
const sandbox = process.env.DEKA_TEST_PREFIX;
const path =
  process.env.VERCEL_ENV === 'production'
    ? 'pair/'
    : sandbox && /^checks\/[a-f0-9]{32}\/$/.test(sandbox)
      ? sandbox
      : 'staging/';
const snapshot = path + 'before-folio-v1.json';
const main = path + 'diary.json';
const validPart = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id);

// Private GET can return a weak HTTP validator. The Blob write API
// requires the authoritative ETag from its metadata, including quotes.
const revision = (tag: string) => tag.replace(/^W\//, '');
async function read(name: string, tag?: string) {
  const result = await get(name, { access: 'private', useCache: false, ifNoneMatch: tag });
  if (!result) return null;
  if (result.statusCode === 304) return 'same' as const;
  return { rev: revision(result.blob.etag), body: await new Response(result.stream).text() };
}
async function diary(req: NextRequest) {
  if (!sameSite(req)) return error(403);
  const query = req.nextUrl.searchParams;
  if (req.method === 'GET' && query.has('unlock')) {
    const user = checkLogin(req, 'unlock');
    if (user instanceof Response) return user;
    if (!('id' in user) || (user.id !== 'D' && user.id !== 'B') || !process.env.BLOB_READ_WRITE_TOKEN)
      return error(503);
    return openSession(req, { ...user, id: user.id });
  }
  if (!hasSession(req)) return error(401);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return error(503);
  const part = query.get('part');
  if (part !== null && !validPart(part)) return error(400);
  const name = part ? path + part : main;
  if (req.method === 'GET') {
    const item = await read(name, req.headers.get('if-none-match') || undefined);
    if (!item)
      return part
        ? error(404)
        : json({
            rev: '',
            cipher: '',
            starter: process.env.DEKA_STARTER ? JSON.parse(process.env.DEKA_STARTER) : undefined,
          });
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
  // Pin the pre-upgrade encrypted manifest exactly once, including its attachment IDs.
  // If that first snapshot cannot be secured, do not commit a destructive update.
  let pinned: string[] = [];
  if (before) {
    let base = await read(snapshot);
    if (!base) {
      try {
        await put(snapshot, before.body, { ...options, allowOverwrite: false });
        pinned = previous;
      } catch {
        base = await read(snapshot);
        if (!base) return error(503);
      }
    }
    if (base && base !== 'same') pinned = (JSON.parse(base.body) as Stored).parts;
  }
  const keep = new Set([...parts, ...pinned]);
  const obsolete = previous.filter((k) => !keep.has(k));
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
export { handle as GET, handle as PUT, closeSession as DELETE };
