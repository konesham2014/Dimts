// Points THIS repository's git hooks at .githooks/. Repository-local only: it never touches
// global git configuration.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
if (!existsSync(join(root, '.git'))) {
  console.log('Not a git checkout (no .git directory); hooks not installed.');
  process.exit(0);
}
const r = spawnSync('git', ['config', '--local', 'core.hooksPath', '.githooks'], {
  cwd: root,
  stdio: 'inherit',
});
if (r.status !== 0) process.exit(r.status ?? 1);
console.log('Git hooks installed for this repository only (core.hooksPath=.githooks).');
