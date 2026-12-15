// Run only on a trusted computer. Never put the output in the source tree.
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const dir = resolve(process.argv[2] || '.');
if (dir === process.cwd() || dir.startsWith(process.cwd() + '/'))
  throw Error('Choose an output folder outside this project.');
const digest = (value) => createHash('sha256').update(value).digest();
const secret = randomBytes(32);
const users = ['D', 'B'].map((name, i) => {
  const code = randomBytes(16).toString('hex').match(/.{4}/g).join('-');
  const clean = code.replaceAll('-', '');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', digest('wrap:' + clean), iv);
  cipher.setAAD(Buffer.from('deka:key'));
  const body = Buffer.concat([iv, cipher.update(secret), cipher.final(), cipher.getAuthTag()]);
  const proof = digest('login:' + clean).toString('hex');
  const note = [
    'DEKA   /   ' + name,
    '',
    'Open your notebook website.',
    '',
    'Your private diary key',
    '',
    code,
    '',
    'Select “Open our diary” and paste just the key above.',
    'Both keys open the same shared book. Each person has a different key.',
    'Keep yours in your password manager. Anyone with it can read or edit the book.',
    'Use Lock when finished on a shared device.',
    '',
    'To bring in older memories, open the site in the browser you used before.',
    'Sign in and choose Settings → Bring in device pages. The original stays on that device.',
    'Keep backups and keys private. A downloaded JSON backup is readable without a key.',
    '',
  ].join('\n');
  writeFileSync(resolve(dir, 'DEKA-' + name + '.txt'), note, { flag: 'wx', mode: 0o600 });
  return { id: i === 0 ? 'D' : 'B', hash: digest(proof).toString('hex'), box: body.toString('base64') };
});
writeFileSync(resolve(dir, 'keys.json'), JSON.stringify(users), { flag: 'wx', mode: 0o600 });
