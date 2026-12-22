import { randomBytes, createCipheriv, createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
const digest = (value) => createHash('sha256').update(value).digest();
const token = () => randomBytes(16).toString('hex');
const hash = (s) => digest(digest(s).toString('hex')).toString('hex');
function encrypted(secret, key, label) {
  const iv = randomBytes(12),
    enc = createCipheriv('aes-256-gcm', digest(key), iv);
  enc.setAAD(Buffer.from(label));
  return Buffer.concat([iv, enc.update(secret), enc.final(), enc.getAuthTag()]).toString('base64');
}
export async function fixture(port, real = false) {
  if (real && (process.env.VERCEL_ENV !== 'preview' || !process.env.BLOB_READ_WRITE_TOKEN))
    throw Error('Preview storage required');
  if (!real && process.env.VERCEL) throw Error('Local test fixture only');
  const raw = randomBytes(32),
    keys = [token(), token()],
    aliases = [token() + 'K', token() + 'L'];
  const prefix = 'checks/' + token() + '/';
  const readers = keys.map((k, i) => ({
    id: i ? 'B' : 'D',
    hash: hash('login:' + k),
    box: encrypted(raw, 'wrap:' + k, 'deka:key'),
  }));
  const labels = aliases.map((s, i) => ({
    hash: hash('alias:login:' + s.toLowerCase()),
    box: encrypted(Buffer.from(keys[i]), 'alias:wrap:' + s.toLowerCase(), 'deka:alias:v1'),
  }));
  const origin = 'http://127.0.0.1:' + port;
  const server = spawn(
    process.execPath,
    [
      ...(real ? [] : ['--import', './tests/blob-double.mjs']),
      './node_modules/next/dist/bin/next',
      'start',
      '-H',
      '127.0.0.1',
      '-p',
      String(port),
    ],
    {
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
        VERCEL_ENV: 'preview',
        DEKA_TEST_PREFIX: prefix,
        DEKA_KEYS: JSON.stringify(readers),
        DEKA_ALIASES: JSON.stringify(labels),
        DEKA_NAMES: '{}',
        DEKA_STARTER: '',
        ...(real ? { VERCEL: '1' } : {}),
        BLOB_READ_WRITE_TOKEN: real ? process.env.BLOB_READ_WRITE_TOKEN : 'local-test',
      },
      stdio: 'ignore',
    },
  );
  const stop = () => server.kill('SIGTERM');
  process.on('exit', stop);
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error('Fixture exited');
    const result = await fetch(origin).catch(() => null);
    if (result?.ok) return { origin, keys, aliases, stop, prefix };
    await delay(100);
  }
  stop();
  throw Error('Fixture startup timed out');
}
