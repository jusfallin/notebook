// Execute with node tests/sync.mjs after a local build. On Vercel this runs
// only in a preview, under a unique checks/ prefix with two temporary users.
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import ts from 'typescript';
import { fixture } from './fixture.mjs';
const real = process.argv.includes('--preview');
if (real && (process.env.VERCEL_ENV !== 'preview' || !process.env.VERCEL)) process.exit(0);
if (
  real &&
  process.env.VERCEL_GIT_COMMIT_REF !== 'deka-folio-20261222' &&
  !process.argv.includes('--explicit')
)
  process.exit(0);
const output = mkdtempSync(join(tmpdir(), 'deka-check-'));
const original = global.fetch;
const { origin, keys, aliases, stop, prefix } = await fixture(
  31870 + Math.floor(Math.random() * 1000),
  real,
);
const require = createRequire(import.meta.url);
const sessions = new Map();
const events = [];
let phase = 'startup';
try {
  for (const name of ['secure', 'book', 'storage', 'vault']) {
    const source = readFileSync('lib/' + name + '.ts', 'utf8');
    const result = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    writeFileSync(join(output, name + '.js'), result.outputText);
  }
  const { unlock } = require(join(output, 'vault.js'));
  const { Conflict } = require(join(output, 'storage.js'));
  global.fetch = async (url, init) => {
    assert.match(url, /^\/api\/diary/);
    const headers = new Headers(init.headers),
      handle = headers.get('x-deka-session');
    if (sessions.has(handle)) headers.set('cookie', sessions.get(handle));
    if (init.body && (init.body.includes('fixture-words') || init.body.includes('data:image')))
      throw Error('Unencrypted request');
    const res = await original(origin + url, { ...init, headers });
    events.push(res.status);
    const set = res.headers.get('set-cookie');
    if (set) {
      assert.match(set, /HttpOnly/i);
      assert.match(set, /SameSite=Strict/i);
      if (real) assert.match(set, /; Secure/i);
      sessions.set(handle, set.split(';')[0]);
    }
    return res;
  };
  const route = origin + '/api/diary';
  phase = 'access control';
  assert.equal((await original(route)).status, 401);
  assert.equal((await original(route, { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  await assert.rejects(unlock('wrong-' + randomBytes(12).toString('hex')), /doesn’t match/);
  const a = await unlock(aliases[0].toUpperCase()),
    b = await unlock(keys[1].toUpperCase());
  assert.equal(a.id, 'D');
  assert.equal(b.id, 'B');
  const [handle, cookie] = [...sessions][0];
  assert.equal((await original(route, { headers: { cookie } })).status, 401);
  assert.equal((await original(route, { headers: { 'X-Deka-Session': handle } })).status, 401);
  assert.equal(
    (
      await original(route, {
        headers: { cookie, 'X-Deka-Session': handle, Origin: 'https://different.invalid' },
      })
    ).status,
    403,
  );
  console.log('PASS sign-in, case normalization, bad key, cookie binding, cross-origin rejection');
  phase = 'empty isolated book';
  const first = await a.load(),
    stale = await b.load();
  assert.equal(first.rev, '');
  assert.equal(stale.rev, '');
  const data = 'data:image/png;base64,' + randomBytes(40).toString('base64');
  const row = {
    ...first.book.entries[0],
    text: 'fixture-words',
    photos: [{ src: data, caption: 'fixture-words' }],
    bookmark: true,
  };
  first.book.entries[0] = row;
  phase = 'first save and read';
  const rev = await a.save(first);
  const other = await b.load();
  assert.equal(other.rev, rev);
  assert.equal(other.book.entries[0].text, row.text);
  assert.equal(other.book.entries[0].photos[0].src, data);
  assert.equal(await b.load(other.rev), null);
  phase = 'revision conflict';
  await assert.rejects(b.save(stale), Conflict);
  other.book.entries[0].text = 'fixture-words two';
  phase = 'conditional update and pinned snapshot';
  await b.save(other);
  const updated = await a.load(rev);
  assert.equal(updated.book.entries[0].text, 'fixture-words two');
  if (real) {
    const { get } = await import('@vercel/blob');
    const pinned = await get(prefix + 'before-folio-v1.json', { access: 'private', useCache: false });
    assert.ok(pinned?.stream);
    const content = JSON.parse(await new Response(pinned.stream).text());
    assert.equal(content.parts.length, 1);
  }
  console.log(
    'PASS ' +
      (real ? 'private Vercel Blob' : 'local storage double') +
      ' · two clients, encrypted photo, ETag, stale-write refusal, updated book',
  );
  phase = 'sign-out';
  await a.logout();
  await assert.rejects(a.load());
  await b.logout();
  phase = 'rate limiting';
  for (let i = 0; i < 9; i++) await assert.rejects(unlock('invalid-' + randomBytes(14).toString('hex')));
  assert.equal(events.at(-1), 429);
  console.log('PASS sign-out, 429 on repeated invalid credentials');
} catch {
  console.error('DEKA test failed during ' + phase + ' (HTTP ' + events.join(',') + ')');
  process.exitCode = 1;
} finally {
  global.fetch = original;
  stop();
  rmSync(output, { recursive: true, force: true });
  if (real) {
    const { list, del } = await import('@vercel/blob');
    const paths = (await list({ prefix })).blobs.map((b) => b.pathname);
    if (!paths.every((name) => name.startsWith(prefix))) throw Error('Unexpected test path');
    if (paths.length) await del(paths);
    console.log('Cleaned isolated fixtures.');
  }
}
