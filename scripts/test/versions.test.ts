import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, sep } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { classifyVersion, parseVersion, pinProblems, satisfies } from '../lib/versions.mjs';

const RANGE = '>=26.13.1 <27';

describe('parseVersion and classifyVersion are strict', () => {
  it('accepts plain releases, with an optional leading v', () => {
    expect(parseVersion('26.13.1')).toEqual([26, 13, 1]);
    expect(parseVersion('v26.13.1')).toEqual([26, 13, 1]);
    expect(classifyVersion('26.13.1')).toBe('release');
  });

  it.each(['26.14.0-nightly20261201', '26.13.1-rc.1', '12.23.0-beta', '26.13.1+build.5'])(
    'treats %s as a prerelease or build version and refuses it',
    (v) => {
      expect(parseVersion(v)).toBeNull();
      expect(classifyVersion(v)).toBe('prerelease');
    },
  );

  it.each([
    '26.13.1abc',
    '26.13',
    '26',
    '',
    'latest',
    '26.13.1.4',
    '026.13.1',
    '26.013.1',
    ' 26.x.1',
    '-1.0.0',
  ])('treats "%s" as malformed and refuses it', (v) => {
    expect(parseVersion(v)).toBeNull();
    expect(classifyVersion(v)).toBe('malformed');
  });
});

describe('satisfies', () => {
  it('accepts plain releases inside the range', () => {
    expect(satisfies('26.13.1', RANGE)).toBe(true);
    expect(satisfies('v26.99.0', RANGE)).toBe(true);
  });

  it('rejects releases outside the range', () => {
    for (const v of ['22.23.2', '24.22.3', '26.13.0', '26.12.9', '27.0.0']) {
      expect(satisfies(v, RANGE), v).toBe(false);
    }
  });

  it('never lets a prerelease, build or malformed version pass, even inside the numeric range', () => {
    for (const v of [
      '26.14.0-nightly2026',
      '26.13.1-rc.1',
      '26.13.2+x',
      '26.13.1abc',
      '26.14',
      '',
    ]) {
      expect(satisfies(v, RANGE), v).toBe(false);
    }
  });

  it('throws on a range it does not support or that contains a prerelease', () => {
    expect(() => satisfies('1.0.0', '^1.0.0')).toThrow(/Unsupported/);
    expect(() => satisfies('1.0.0', '>=1.0.0-rc.1')).toThrow(/Unsupported/);
    expect(() => satisfies('bad', '^1.0.0')).toThrow(/Unsupported/);
  });
});

describe('pinProblems: exact pin versus supported range', () => {
  it('is empty when the pin is the lower bound of the range', () => {
    expect(pinProblems('26.13.1', '>=26.13.1 <27')).toEqual([]);
  });

  it('reports a pin that differs from the range lower bound', () => {
    expect(pinProblems('26.13.1', '>=26.13.0 <27').join(' ')).toMatch(/differs from pin/);
  });

  it('reports a pin outside the range, a prerelease pin, and an unusual range', () => {
    expect(pinProblems('27.0.0', '>=26.13.1 <27').join(' ')).toMatch(/does not satisfy/);
    expect(pinProblems('26.13.1-rc.1', '>=26.13.1 <27').join(' ')).toMatch(/prerelease/);
    expect(pinProblems('26.13.1', '^26.13.1').join(' ')).toMatch(/must have the form/);
  });
});

describe('check-prereqs with a stand-in pnpm (POSIX only)', () => {
  const dirs: string[] = [];
  afterAll(() => {
    for (const d of dirs) {
      if (d.startsWith(join(tmpdir(), 'dimts-prereq-')) && d.split(sep).length > 2) {
        rmSync(d, { recursive: true, force: true });
      }
    }
  });

  function run(pnpmOutput: string) {
    const bin = mkdtempSync(join(tmpdir(), 'dimts-prereq-'));
    dirs.push(bin);
    writeFileSync(join(bin, 'pnpm'), `#!/bin/sh\necho "${pnpmOutput}"\n`);
    chmodSync(join(bin, 'pnpm'), 0o755);
    const script = join(import.meta.dirname, '..', 'check-prereqs.mjs');
    const git = spawnSync('which', ['git'], { encoding: 'utf8' }).stdout.trim();
    const r = spawnSync(process.execPath, [script, '--install'], {
      encoding: 'utf8',
      env: { ...process.env, PATH: [bin, dirname(git)].join(delimiter) },
    });
    return { status: r.status, out: r.stdout + r.stderr };
  }

  it.skipIf(process.platform === 'win32')('accepts the pinned pnpm release', () => {
    expect(run('12.23.0').out).toContain('[PASS] pnpm');
  });

  it.skipIf(process.platform === 'win32')('refuses prerelease and malformed pnpm versions', () => {
    for (const v of ['12.24.0-rc.1', '12.23.0abc']) {
      const r = run(v);
      expect(r.status, v).toBe(1);
      expect(r.out, v).toContain('[FAIL] pnpm');
    }
  });
});
