// Secret scan. `--staged` scans the files staged for commit (used by the pre-commit hook);
// with no flag it scans every file tracked or staged in the repository (used by `pnpm verify`).
// Engine: secretlint with its recommended rule set (pure JavaScript, no binary to install).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const staged = process.argv.includes('--staged');

/** @param {string[]} args */
function git(args) {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) {
    console.error(`git ${args.join(' ')} failed: ${r.stderr.trim()}`);
    process.exit(2);
  }
  return r.stdout.split('\n').filter(Boolean);
}

const files = staged
  ? git(['diff', '--cached', '--name-only', '--diff-filter=ACMR'])
  : [...new Set([...git(['ls-files']), ...git(['diff', '--cached', '--name-only'])])];
const existing = files.filter((f) => existsSync(join(root, f)));

if (existing.length === 0) {
  console.log('Secret scan: no files to scan.');
  process.exit(0);
}

const bin = join(root, 'node_modules', 'secretlint', 'bin', 'secretlint.js');
if (!existsSync(bin)) {
  console.error('Secret scan: secretlint is not installed. Run "pnpm install --frozen-lockfile".');
  process.exit(2);
}

const r = spawnSync(
  process.execPath,
  [bin, '--secretlintignore', '.secretlintignore', '--no-color', ...existing],
  { cwd: root, encoding: 'utf8' },
);
if (r.stdout) process.stdout.write(r.stdout);
if (r.stderr) process.stderr.write(r.stderr);
if (r.status !== 0) {
  console.error(
    `\nSecret scan FAILED: possible secret found in ${staged ? 'staged' : 'tracked'} files. ` +
      'Remove it (and rotate it if it was real) before committing.',
  );
  process.exit(1);
}
console.log(`Secret scan passed (${existing.length} files).`);
