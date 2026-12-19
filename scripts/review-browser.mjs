import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

// Agent-browser must be installed and npm run dev must be running.
// The page-side suite mocks every request; it does not use API credits.
function run(args, input) {
  // Windows .cmd launchers need a shell. Arguments here are fixed command names,
  // flags, the loopback URL and a validated session ID; script text goes on stdin.
  if (!args.every(value => /^[\w:/.-]+$/.test(value))) throw new Error('Unsafe CLI argument');
  const windows = process.platform === 'win32';
  const result = spawnSync(windows ? 'cmd.exe' : 'agent-browser', windows ? ['/d', '/s', '/c', ['agent-browser.cmd', ...args].join(' ')] : args, {
    input, encoding: 'utf8', maxBuffer: 1024 * 1024, windowsHide: true
  });
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) throw new Error(result.stdout || result.error?.message || 'Browser review failed');
  return result.stdout.trim();
}

let session;
try {
  const base = process.env.AVEFOLD_REVIEW_URL || 'http://localhost:3000';
  const url = new URL(base);
  if (url.origin !== base || !(['http:', 'https:'].includes(url.protocol))) throw new Error('Use an origin-only review URL.');
  session = run(['session', 'id', '--scope', 'worktree', '--prefix', 'avefold-check']);
  if (!/^[\w-]+$/.test(session)) throw new Error('Invalid review session ID');
  console.log(run(['--session', session, 'open', base]));
  const suite = await readFile(new URL('./browser-checks.js', import.meta.url), 'utf8');
  console.log(run(['--session', session, 'eval', '--stdin'], suite));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (session && /^[\w-]+$/.test(session)) {
    try { console.log(run(['--session', session, 'close'])); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}
