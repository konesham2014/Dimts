// Development prerequisite check. Plain Node, no dependencies: it must work on a clean machine.
// Usage: node scripts/check-prereqs.mjs   (or: pnpm check:prereqs)
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { satisfies } from './lib/versions.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const isWindows = process.platform === 'win32';
// `--install` (used by the preinstall hook): check only what installing needs, Node and pnpm.
const installOnly = process.argv.includes('--install');

/** @param {string} cmd @param {string[]} args */
function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', shell: isWindows, timeout: 20000 });
  if (r.error || r.status !== 0) return null;
  return r.stdout.trim().split(/\r?\n/)[0] ?? '';
}

/** @type {{ name: string, ok: boolean, required: boolean, detail: string, fix?: string }[]} */
const results = [];

// 1. Node.js
const nodeRange = String(pkg.engines.node);
const nodeOk = satisfies(process.versions.node, nodeRange);
results.push({
  name: 'Node.js',
  ok: nodeOk,
  required: true,
  detail: nodeOk
    ? `v${process.versions.node} (required ${nodeRange})`
    : `v${process.versions.node} is NOT supported. This repository requires Node ${nodeRange}.`,
  fix: 'Install the pinned Node version from https://nodejs.org (LTS 26.x), then open a new terminal. See docs/onboarding/windows-setup.md.',
});

// 2. pnpm
const pnpmRange = String(pkg.engines.pnpm);
const pinned = String(pkg.packageManager).replace(/^pnpm@/, '');
const pnpmVersion = run('pnpm', ['--version']);
if (pnpmVersion === null) {
  results.push({
    name: 'pnpm',
    ok: false,
    required: true,
    detail: 'pnpm was not found on PATH.',
    fix: `Run "npm install -g pnpm@${pinned}" (per-user on Windows). See docs/onboarding/windows-setup.md.`,
  });
} else {
  const ok = satisfies(pnpmVersion, pnpmRange);
  results.push({
    name: 'pnpm',
    ok,
    required: true,
    detail: ok
      ? `v${pnpmVersion} (required ${pnpmRange}, pinned ${pinned})`
      : `v${pnpmVersion} is NOT supported. Required ${pnpmRange} (pinned ${pinned}).`,
    fix: `Run "npm install -g pnpm@${pinned}".`,
  });
}

// 3. Git
if (!installOnly) {
  const gitVersion = run('git', ['--version']);
  results.push({
    name: 'Git',
    ok: gitVersion !== null,
    required: true,
    detail: gitVersion ?? 'Git was not found on PATH.',
    fix: 'Install Git for Windows from https://git-scm.com/download/win and open a new terminal.',
  });

  // 4. Container runtime: needed from Batch 1, informational now.
  const dockerVersion = run('docker', ['--version']);
  results.push({
    name: 'Docker (needed from Batch 1)',
    ok: dockerVersion !== null,
    required: false,
    detail: dockerVersion ?? 'Not found. Not required for Batch 0.',
    fix: 'Install Docker Desktop before Batch 1, or use the native fallback described in the plan.',
  });

  // 5. Platform note
  results.push({
    name: 'Platform',
    ok: true,
    required: false,
    detail: `${process.platform} ${process.arch}. No C++ compiler is needed: this repository has no native builds.`,
  });
}

let failed = 0;
for (const r of results) {
  const tag = r.ok ? 'PASS' : r.required ? 'FAIL' : 'INFO';
  console.log(`[${tag}] ${r.name}: ${r.detail}`);
  if (!r.ok && r.fix) console.log(`       Fix: ${r.fix}`);
  if (!r.ok && r.required) failed += 1;
}

if (failed > 0) {
  console.log(`\n${failed} required prerequisite(s) missing or wrong. Fix them and run again.`);
  process.exit(1);
}
console.log('\nAll required prerequisites are present.');
