// This loader is used only by tests on localhost. Never included in the app.
import { registerHooks } from 'node:module';
import { randomUUID } from 'node:crypto';
if (process.env.VERCEL || process.env.BLOB_READ_WRITE_TOKEN !== 'local-test')
  throw Error('Local fixture only');
registerHooks({
  resolve(name, context, next) {
    if (name === '@vercel/blob') return { shortCircuit: true, url: import.meta.url };
    return next(name, context);
  },
});
const db = new Map();
export class BlobError extends Error {}
export class BlobPreconditionFailedError extends BlobError {}
export async function get(name, options) {
  const item = db.get(name);
  if (!item) return null;
  if (options.access !== 'private') throw new Error();
  if (item.etag === options.ifNoneMatch) return { statusCode: 304 };
  return { statusCode: 200, stream: new Response(item.raw).body, blob: { etag: 'W/' + item.etag } };
}
export async function head(name) {
  return { etag: db.get(name).etag };
}
export async function put(name, body, options) {
  if (!/^checks\/[a-f0-9]{32}\//.test(name) || options.access !== 'private')
    throw Error('Fixture isolation failed');
  if (options.ifMatch ? db.get(name)?.etag !== options.ifMatch : db.has(name))
    throw new BlobPreconditionFailedError();
  const etag = '"' + randomUUID() + '"';
  db.set(name, { raw: body, etag });
  return { etag };
}
export async function del(names) {
  for (const name of names) db.delete(name);
}
