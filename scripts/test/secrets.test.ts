import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// Every test runs in its own fresh, isolated temporary Git repository. The real repository's
// index and working tree are never touched.

const script = join(import.meta.dirname, '..', 'scan-secrets.mjs');
const PREFIX = 'dimts-secret-test-';
const created: string[] = [];
const isWindows = process.platform === 'win32';

// Assembled at run time so this file never contains a complete token-shaped string.
const TOKEN = 'ghp_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8';
const SECRET_LINE = `GITHUB_TOKEN=${TOKEN}\n`;

function fresh(label: string): string {
  const dir = mkdtempSync(join(tmpdir(), PREFIX + label + '-'));
  created.push(dir);
  return dir;
}

function env(scratch: string): NodeJS.ProcessEnv {
  return {
    ...process.env,
    TMPDIR: scratch,
    TEMP: scratch,
    TMP: scratch,
    GIT_CONFIG_GLOBAL: devNull,
    GIT_CONFIG_NOSYSTEM: '1',
  };
}

function git(repo: string, ...args: string[]) {
  const r = spawnSync(
    'git',
    [
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.invalid',
      '-c',
      'commit.gpgsign=false',
      ...args,
    ],
    { cwd: repo, encoding: 'utf8', env: env(repo) },
  );
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr}`);
  return r.stdout;
}

function newRepo(label: string): string {
  const repo = fresh(label);
  git(repo, 'init', '-q', '-b', 'main');
  return repo;
}

function write(repo: string, path: string, content: string) {
  const full = join(repo, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}

interface Result {
  status: number | null;
  out: string;
  scratchLeft: string[];
}

/** Runs the scanner against `repo`. `scratch` is a fresh TMPDIR so leaked temp files are visible. */
function scan(repo: string, ...extra: string[]): Result {
  const scratch = fresh('scratch');
  const r = spawnSync(process.execPath, [script, '--repo', repo, ...extra], {
    encoding: 'utf8',
    env: env(scratch),
  });
  return { status: r.status, out: r.stdout + r.stderr, scratchLeft: readdirSync(scratch) };
}

function fakeScanner(label: string, body: string): string {
  const dir = fresh(label);
  const file = join(dir, 'fake.mjs');
  writeFileSync(file, body);
  return file;
}

afterAll(() => {
  // Removes only the directories this file created with mkdtemp (guarded by the prefix).
  for (const d of created) {
    if (d.startsWith(join(tmpdir(), PREFIX)) && d.split(sep).length > 2) {
      rmSync(d, { recursive: true, force: true });
    }
  }
});

describe('staged content, not the working directory, is scanned', () => {
  it('blocks a staged secret even though the working-directory file is now clean', () => {
    const repo = newRepo('evade');
    write(repo, 'leak.txt', SECRET_LINE);
    git(repo, 'add', 'leak.txt');
    write(repo, 'leak.txt', 'clean now\n'); // working copy changed AFTER staging
    const r = scan(repo, '--staged');
    expect(r.status).toBe(1);
    expect(r.out).toContain('"leak.txt"');
  });

  it('blocks a staged modification of an already-committed file', () => {
    const repo = newRepo('modified');
    write(repo, 'config.txt', 'harmless\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'base');
    write(repo, 'config.txt', SECRET_LINE);
    git(repo, 'add', 'config.txt');
    write(repo, 'config.txt', 'harmless\n');
    expect(scan(repo, '--staged').status).toBe(1);
  });

  it('does not block when only the working directory holds a secret (nothing staged with it)', () => {
    const repo = newRepo('worktree-only');
    write(repo, 'a.txt', 'clean\n');
    git(repo, 'add', 'a.txt');
    write(repo, 'a.txt', SECRET_LINE); // unstaged edit: not part of the commit
    const r = scan(repo, '--staged');
    expect(r.status).toBe(0);
  });

  it('detects a secret in a renamed file (new path, same content)', () => {
    const repo = newRepo('rename');
    write(repo, 'old.txt', SECRET_LINE);
    git(repo, 'add', 'old.txt');
    git(repo, 'commit', '-q', '-m', 'base', '--no-verify');
    git(repo, 'mv', 'old.txt', 'new.txt');
    expect(scan(repo, '--staged').status).toBe(1);
  });

  it('ignores deleted files and passes ordinary clean commits', () => {
    const repo = newRepo('clean');
    write(repo, 'a.txt', 'one\n');
    write(repo, 'empty.txt', '');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'base');
    git(repo, 'rm', '-q', 'a.txt');
    write(repo, 'b.txt', 'two\n');
    git(repo, 'add', 'b.txt');
    const r = scan(repo, '--staged');
    expect(r.status).toBe(0);
    expect(r.out).toContain('passed');
  });

  it('scans every committed file when --staged is not given', () => {
    const repo = newRepo('full');
    write(repo, 'leak.txt', SECRET_LINE);
    git(repo, 'add', 'leak.txt');
    git(repo, 'commit', '-q', '-m', 'oops');
    write(repo, 'leak.txt', 'clean\n');
    expect(scan(repo).status).toBe(1);
  });
});

describe('file names are handled safely', () => {
  const names = [
    'with space.txt',
    'ünïcödé-файл.txt',
    '-leading-dash.txt',
    `quote"and'single.txt`,
    'dir with space/inner.txt',
  ];
  if (!isWindows) names.push('new\nline.txt', 'tab\there.txt', '*glob[chars]?.txt');

  it('finds a secret in each awkwardly named staged file and reports every one', () => {
    const repo = newRepo('names');
    for (const name of names) write(repo, name, SECRET_LINE);
    git(repo, 'add', '-A');
    const r = scan(repo, '--staged');
    expect(r.status).toBe(1);
    expect(r.out.match(/^SECRET: /gm)?.length).toBe(names.length);
    // Control characters in names are escaped, never printed raw.
    expect(r.out).not.toMatch(/SECRET: "[^"\n]*\t/);
    expect(r.out.split('\n').filter((l) => l.startsWith('SECRET:')).length).toBe(names.length);
  });

  it('passes the same names when their content is clean', () => {
    const repo = newRepo('names-clean');
    for (const name of names) write(repo, name, 'nothing here\n');
    git(repo, 'add', '-A');
    expect(scan(repo, '--staged').status).toBe(0);
  });
});

describe('scanner configuration in the working directory cannot weaken the scan', () => {
  it('ignores a working-tree .secretlintrc.json and .secretlintignore that disable everything', () => {
    const repo = newRepo('config');
    write(repo, '.secretlintrc.json', '{"rules":[]}');
    write(repo, '.secretlintignore', '*\n**/*\nleak.txt\n');
    write(repo, '.gitignore', 'leak.txt\n');
    write(repo, 'leak.txt', SECRET_LINE);
    git(repo, 'add', '-A');
    git(repo, 'add', '-f', 'leak.txt');
    expect(scan(repo, '--staged').status).toBe(1);
  });

  it('also holds when the weakened configuration is itself committed', () => {
    const repo = newRepo('config-committed');
    write(repo, '.secretlintrc.json', '{"rules":[]}');
    write(repo, '.secretlintignore', '*\n');
    write(repo, 'leak.txt', SECRET_LINE);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'weak', '--no-verify');
    expect(scan(repo).status).toBe(1);
  });
});

describe('secret values are never printed', () => {
  it('prints neither the token nor a recognisable part of it, on stdout or stderr', () => {
    const repo = newRepo('quiet');
    write(repo, 'leak.txt', SECRET_LINE);
    git(repo, 'add', 'leak.txt');
    const r = scan(repo, '--staged');
    expect(r.status).toBe(1);
    expect(r.out).not.toContain(TOKEN);
    expect(r.out).not.toContain(TOKEN.slice(4, 20));
    expect(r.out).not.toContain(TOKEN.slice(-12));
  });
});

describe('errors fail closed', () => {
  function stagedClean(label: string) {
    const repo = newRepo(label);
    write(repo, 'a.txt', 'clean\n');
    git(repo, 'add', 'a.txt');
    return repo;
  }

  it('exits 2 when the directory is not a Git repository', () => {
    const r = scan(fresh('not-git'), '--staged');
    expect(r.status).toBe(2);
    expect(r.out).toContain('failing closed');
  });

  it('exits 2 when the scanner is missing', () => {
    const missing = join(fresh('missing'), 'nope.mjs');
    expect(existsSync(missing)).toBe(false);
    expect(scan(stagedClean('r1'), '--staged', '--secretlint-bin', missing).status).toBe(2);
  });

  it('exits 2 when the scanner crashes (exit code 3)', () => {
    const bin = fakeScanner('crash', 'process.exit(3);');
    expect(scan(stagedClean('r2'), '--staged', '--secretlint-bin', bin).status).toBe(2);
  });

  it('exits 2 when the scanner prints something that is not JSON', () => {
    const bin = fakeScanner('garbage', "console.log('all good!'); process.exit(0);");
    expect(scan(stagedClean('r3'), '--staged', '--secretlint-bin', bin).status).toBe(2);
  });

  it('exits 2 when the scanner reports on fewer files than were given', () => {
    const bin = fakeScanner('short', "console.log('[]'); process.exit(0);");
    expect(scan(stagedClean('r4'), '--staged', '--secretlint-bin', bin).status).toBe(2);
  });

  it('exits 2 when the scanner claims findings through its exit code but reports none', () => {
    const bin = fakeScanner(
      'disagree',
      'const files = process.argv.slice(2).filter((a) => a.includes("__"));' +
        'console.log(JSON.stringify(files.map((f) => ({ filePath: f, messages: [] })))); process.exit(1);',
    );
    expect(scan(stagedClean('r5'), '--staged', '--secretlint-bin', bin).status).toBe(2);
  });

  it('exits 2 when --repo has no value', () => {
    const r = spawnSync(process.execPath, [script, '--repo'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
  });
});

describe('temporary files are removed on every path', () => {
  it('leaves nothing behind after a clean scan, a finding, and a scanner error', () => {
    const clean = newRepo('t-clean');
    write(clean, 'a.txt', 'ok\n');
    git(clean, 'add', 'a.txt');
    const leak = newRepo('t-leak');
    write(leak, 'a.txt', SECRET_LINE);
    git(leak, 'add', 'a.txt');
    const crash = fakeScanner('t-crash', 'process.exit(3);');

    expect(scan(clean, '--staged').scratchLeft).toEqual([]);
    expect(scan(leak, '--staged').scratchLeft).toEqual([]);
    const errored = scan(clean, '--staged', '--secretlint-bin', crash);
    expect(errored.status).toBe(2);
    expect(errored.scratchLeft).toEqual([]);
  });
});

describe('pre-commit hook', () => {
  it.skipIf(isWindows)(
    'refuses a commit whose staged content has a secret, whatever the working copy says',
    () => {
      const repo = newRepo('hook');
      const hook = join(repo, '.git', 'hooks', 'pre-commit');
      writeFileSync(
        hook,
        `#!/bin/sh\nexec "${process.execPath}" "${script}" --repo "${repo}" --staged\n`,
        { mode: 0o755 },
      );
      write(repo, 'leak.txt', SECRET_LINE);
      git(repo, 'add', 'leak.txt');
      write(repo, 'leak.txt', 'clean now\n');
      const r = spawnSync(
        'git',
        ['-c', 'user.name=T', '-c', 'user.email=t@example.invalid', 'commit', '-m', 'x'],
        {
          cwd: repo,
          encoding: 'utf8',
          env: env(repo),
        },
      );
      expect(r.status).not.toBe(0);
      expect(
        spawnSync('git', ['rev-parse', '--verify', 'HEAD'], { cwd: repo, env: env(repo) }).status,
      ).not.toBe(0);
    },
  );
});

describe('file names are passed to the scanner in bounded batches', () => {
  // Fake scanner: records how long each command line was and how many files it received.
  const RECORDER =
    "import { appendFileSync } from 'node:fs';" +
    "const files = process.argv.slice(2).filter((a) => a.includes('__'));" +
    "const log = new URL('calls.log', import.meta.url);" +
    'appendFileSync(log, JSON.stringify({ chars: process.argv.slice(1).join(" ").length, n: files.length }) + "\\n");' +
    'console.log(JSON.stringify(files.map((f) => ({ filePath: f, messages: [] }))));';

  function calls(bin: string): { chars: number; n: number }[] {
    return readFileSync(join(dirname(bin), 'calls.log'), 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as { chars: number; n: number });
  }

  function manyFiles(label: string, count: number) {
    const repo = newRepo(label);
    for (let i = 0; i < count; i += 1) {
      write(
        repo,
        `dir-${String(i % 7)}/${'long-file-name-'.repeat(3)}${String(i)}.txt`,
        `note ${String(i)}\n`,
      );
    }
    git(repo, 'add', '-A');
    return repo;
  }

  it('never builds a command line near the Windows limit, however many files are staged', () => {
    const repo = manyFiles('many', 700);
    const bin = fakeScanner('recorder', RECORDER);
    const r = scan(repo, '--staged', '--secretlint-bin', bin);
    expect(r.status).toBe(0);
    const c = calls(bin);
    expect(c.length).toBeGreaterThan(3); // 700 long paths cannot fit in one call
    expect(c.reduce((sum, x) => sum + x.n, 0)).toBe(700); // every file scanned exactly once
    for (const x of c) expect(x.chars).toBeLessThan(12000); // far below the ~32,000 limit
  });

  it('honours a smaller batch size and still scans every file once', () => {
    const repo = manyFiles('small', 40);
    const bin = fakeScanner('recorder-small', RECORDER);
    const r = scan(repo, '--staged', '--secretlint-bin', bin, '--batch-chars', '700');
    expect(r.status).toBe(0);
    const c = calls(bin);
    expect(c.length).toBeGreaterThan(5);
    expect(c.reduce((sum, x) => sum + x.n, 0)).toBe(40);
  });

  it('finds a secret that falls in a later batch (real scanner)', () => {
    const repo = manyFiles('later', 25);
    write(repo, 'zzz-last.txt', SECRET_LINE);
    git(repo, 'add', '-A');
    const r = scan(repo, '--staged', '--batch-chars', '600');
    expect(r.status).toBe(1);
    expect(r.out).toContain('"zzz-last.txt"');
    expect(r.scratchLeft).toEqual([]);
  });

  it('fails closed when the scanner breaks part-way through the batches', () => {
    const repo = manyFiles('midfail', 30);
    const bin = fakeScanner(
      'midfail',
      "import { existsSync, writeFileSync } from 'node:fs';" +
        "const flag = new URL('seen', import.meta.url);" +
        'const files = process.argv.slice(2).filter((a) => a.includes("__"));' +
        'if (existsSync(flag)) process.exit(3);' +
        'writeFileSync(flag, "1");' +
        'console.log(JSON.stringify(files.map((f) => ({ filePath: f, messages: [] }))));',
    );
    const r = scan(repo, '--staged', '--secretlint-bin', bin, '--batch-chars', '600');
    expect(r.status).toBe(2);
    expect(r.scratchLeft).toEqual([]);
  });

  it('rejects an invalid --batch-chars value', () => {
    const repo = manyFiles('badbudget', 2);
    expect(scan(repo, '--staged', '--batch-chars', '0').status).toBe(2);
  });
});
