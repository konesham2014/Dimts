// Unified repository verification: `pnpm verify`.
// Runs every check, reports each result, and exits non-zero if any failed.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';

/** @param {string} label @param {string} cmd @param {string[]} args */
function step(label, cmd, args) {
  console.log(`\n=== ${label} ===`);
  const started = Date.now();
  const r = spawnSync(cmd, args, {
    cwd: root,
    stdio: 'inherit',
    shell: isWindows && cmd === 'pnpm',
  });
  return { label, ok: r.status === 0, seconds: (Date.now() - started) / 1000 };
}

// Gate 1: prerequisites. A wrong runtime makes every later result meaningless, so stop here.
const prereq = step('Prerequisites', process.execPath, ['scripts/check-prereqs.mjs']);
if (!prereq.ok) {
  console.error('\nverify stopped: fix the prerequisites above first (no other checks were run).');
  process.exit(1);
}
if (!existsSync(join(root, 'node_modules'))) {
  console.error(
    '\nverify stopped: dependencies are not installed. Run "pnpm install --frozen-lockfile".',
  );
  process.exit(1);
}

const results = [
  prereq,
  step('Type check', 'pnpm', ['run', 'typecheck']),
  step('Lint', 'pnpm', ['run', 'lint']),
  step('Formatting', 'pnpm', ['run', 'format:check']),
  step('Dependency boundaries', 'pnpm', ['run', 'boundaries']),
  step('Tests', 'pnpm', ['run', 'test']),
  step('Secret scan', process.execPath, ['scripts/scan-secrets.mjs']),
];

console.log('\n=== Summary ===');
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label} (${r.seconds.toFixed(1)}s)`);
}
const failed = results.filter((r) => !r.ok);
if (failed.length > 0) {
  console.error(`\nverify FAILED: ${failed.map((f) => f.label).join(', ')}`);
  process.exit(1);
}
console.log('\nverify PASSED');
