// Development prerequisite check. Plain Node, no dependencies: it must work on a clean machine.
// Usage: node scripts/check-prereqs.mjs   (or: pnpm check:prereqs)
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyVersion, pinProblems, satisfies } from './lib/versions.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const isWindows = process.platform === 'win32';
// `--install` (used by the preinstall hook): check only what installing needs, Node and pnpm.
const installOnly = process.argv.includes('--install');

/** @param {string} cmd @param {string[]} args */
function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', shell: isWindows, timeout: 20000 });
  if (r.error || r.status !== 0) return null;
  const lines = r.stdout.trim().split(/\r?\n/).filter(Boolean);
  return lines[lines.length - 1] ?? '';
}

/** @type {{ name: string, ok: boolean, required: boolean, detail: string, fix?: string }[]} */
const results = [];

/**
 * How to get the pinned tools without touching anything already installed on the computer.
 * The Windows route installs them inside this repository (.toolchain) and affects one window only.
 */
/** @param {string} nodePinValue @param {string} pnpmPinValue */
const toolchainFixFor = (nodePinValue, pnpmPinValue) =>
  isWindows
    ? `In PowerShell, from the repository root: "Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass" (this window only), then ".\\scripts\\setup-toolchain.ps1" (first time only), then ". .\\scripts\\activate-toolchain.ps1". That installs Node ${nodePinValue} and pnpm ${pnpmPinValue} inside this folder only; your installed Node.js, npm and pnpm are not touched. See docs/onboarding/windows-setup.md.`
    : `Make Node ${nodePinValue} (or a later 26.x) and pnpm ${pnpmPinValue} available in this shell without changing other software on the computer. See docs/onboarding/windows-setup.md.`;

/** Why a version string was refused: wrong range, prerelease, or unparseable. */
/** @param {string} v @param {string} range */
function whyRefused(v, range) {
  const kind = classifyVersion(v);
  if (kind === 'prerelease')
    return `"${v}" is a prerelease or build version, which is not accepted`;
  if (kind === 'malformed') return `"${v}" is not a valid MAJOR.MINOR.PATCH version`;
  return `${v} is outside the supported range ${range}`;
}

// 0. Repository pins must agree with the supported ranges (exact pin = lower bound of range).
const nodePin = readFileSync(join(root, '.nvmrc'), 'utf8').trim();
const nodeNvm2 = readFileSync(join(root, '.node-version'), 'utf8').trim();
const pnpmPin = String(pkg.packageManager).replace(/^pnpm@/, '');
const toolchainFix = toolchainFixFor(nodePin, pnpmPin);
const toolchainConfig = JSON.parse(readFileSync(join(root, 'toolchain.json'), 'utf8'));
const configProblems = [
  ...(toolchainConfig.node?.version === nodePin
    ? []
    : [
        `toolchain.json Node version (${String(toolchainConfig.node?.version)}) differs from .nvmrc (${nodePin})`,
      ]),
  ...(toolchainConfig.pnpm?.version === pnpmPin
    ? []
    : [
        `toolchain.json pnpm version (${String(toolchainConfig.pnpm?.version)}) differs from packageManager (${pnpmPin})`,
      ]),
  ...pinProblems(nodePin, String(pkg.engines.node)).map((p) => `Node: ${p}`),
  ...(nodeNvm2 === nodePin
    ? []
    : [`Node: .node-version (${nodeNvm2}) differs from .nvmrc (${nodePin})`]),
  ...pinProblems(pnpmPin, String(pkg.engines.pnpm)).map((p) => `pnpm: ${p}`),
];
results.push({
  name: 'Repository version pins',
  ok: configProblems.length === 0,
  required: true,
  detail:
    configProblems.length === 0
      ? `Node ${nodePin} and pnpm ${pnpmPin} are exact pins and the lower bounds of the supported ranges`
      : configProblems.join('; '),
  fix: 'Fix .nvmrc, .node-version, toolchain.json and package.json "engines" and "packageManager" so they agree.',
});

// 1. Node.js
const nodeRange = String(pkg.engines.node);
const nodeOk = satisfies(process.versions.node, nodeRange);
results.push({
  name: 'Node.js',
  ok: nodeOk,
  required: true,
  detail: nodeOk
    ? `v${process.versions.node} (supported ${nodeRange}${process.versions.node === nodePin ? ', matches the pin' : `; the pin is ${nodePin}, this compatible release is allowed`})`
    : `${whyRefused(process.versions.node, nodeRange)}. This repository requires Node ${nodeRange}.`,
  fix: toolchainFix,
});

// 1b. Which Node is running: the isolated copy inside this repository, or one found elsewhere.
const insideToolchain = process.execPath
  .toLowerCase()
  .startsWith(join(root, '.toolchain').toLowerCase());
results.push({
  name: 'Toolchain',
  ok: true,
  required: false,
  detail: insideToolchain
    ? 'Using the isolated Node.js in .toolchain (this repository only).'
    : existsSync(join(root, '.toolchain'))
      ? `Using Node at ${process.execPath}. The isolated toolchain exists but is not active in this window.`
      : `Using Node at ${process.execPath}. No isolated toolchain installed (optional).`,
});

// 2. pnpm
const pnpmRange = String(pkg.engines.pnpm);
const pinned = pnpmPin;
const pnpmVersion = run('pnpm', ['--version']);
if (pnpmVersion === null) {
  results.push({
    name: 'pnpm',
    ok: false,
    required: true,
    detail: 'pnpm was not found on PATH.',
    fix: toolchainFix,
  });
} else {
  const ok = satisfies(pnpmVersion, pnpmRange);
  results.push({
    name: 'pnpm',
    ok,
    required: true,
    detail: ok
      ? `v${pnpmVersion} (supported ${pnpmRange}${pnpmVersion === pinned ? ', matches the pin' : `; the pin is ${pinned}, this compatible release is allowed`})`
      : `${whyRefused(pnpmVersion, pnpmRange)}. Supported ${pnpmRange} (pinned ${pinned}).`,
    fix: toolchainFix,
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
