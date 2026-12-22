import { spawnSync } from 'node:child_process';
import { fixture } from './fixture.mjs';
const { origin, aliases, stop } = await fixture(3050);
try {
  const child = spawnSync('python', ['-u', 'tests/diary.py', ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: { ...process.env, URL: origin, TEST_READERS: JSON.stringify(aliases) },
  });
  process.exitCode = child.status || Number(!!child.error || !!child.signal);
} finally {
  stop();
}
