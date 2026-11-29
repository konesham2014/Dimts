import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const repo = join(import.meta.dirname, '..', '..');
const depcruise = join(repo, 'node_modules', 'dependency-cruiser', 'bin', 'dependency-cruiser.mjs');
const config = join(repo, '.dependency-cruiser.cjs');
const sandboxes: string[] = [];

/** Builds a throwaway tree of files, runs the repository's boundary rules on it, returns the output. */
function cruise(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'dimts-boundaries-'));
  sandboxes.push(dir);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  const r = spawnSync(
    process.execPath,
    [depcruise, '--config', config, '--output-type', 'err', '.'],
    {
      cwd: dir,
      encoding: 'utf8',
    },
  );
  return { status: r.status, out: r.stdout + r.stderr };
}

afterAll(() => {
  for (const d of sandboxes) rmSync(d, { recursive: true, force: true });
});

const mod = (name: string, file = 'index.ts') => `apps/api/src/modules/${name}/${file}`;

describe('dependency boundary rules', () => {
  it('accepts imports that the dependency matrix allows', () => {
    const r = cruise({
      [mod('identity')]: 'export const id = 1;',
      [mod('workspaces')]: "import { id } from '../identity/index.ts'; export const w = id;",
      'apps/api/src/kernel/index.ts': 'export const k = 1;',
    });
    expect(r.out).not.toMatch(/error/);
    expect(r.status).toBe(0);
  });

  it('rejects an import of a module the matrix does not authorise', () => {
    const r = cruise({
      [mod('workspaces')]: 'export const w = 1;',
      [mod('identity')]: "import { w } from '../workspaces/index.ts'; export const i = w;",
    });
    expect(r.out).toContain('module-identity-must-not-import-workspaces');
    expect(r.status).not.toBe(0);
  });

  it('rejects an upward import (Jobs must not know Projects)', () => {
    const r = cruise({
      [mod('projects')]: 'export const p = 1;',
      [mod('jobs')]: "import { p } from '../projects/index.ts'; export const j = p;",
    });
    expect(r.out).toContain('module-jobs-must-not-import-projects');
  });

  it('rejects imports of another module internals', () => {
    const r = cruise({
      [mod('jobs', 'internal.ts')]: 'export const c = 1;',
      [mod('assets')]: "import { c } from '../jobs/internal.ts'; export const a = c;",
    });
    expect(r.out).toContain('no-deep-module-imports');
  });

  it('rejects circular imports', () => {
    const r = cruise({
      'apps/api/src/kernel/a.ts': "import { x } from './b.ts'; export const a = x;",
      'apps/api/src/kernel/b.ts': "import { a } from './a.ts'; export const x = a;",
    });
    expect(r.out).toContain('no-circular');
  });

  it('rejects the kernel importing a module', () => {
    const r = cruise({
      [mod('identity')]: 'export const i = 1;',
      'apps/api/src/kernel/k.ts':
        "import { i } from '../modules/identity/index.ts'; export const k = i;",
    });
    expect(r.out).toContain('kernel-must-not-import-modules');
  });

  it('rejects audio-core importing a Node built-in or another package', () => {
    const r = cruise({
      'packages/audio-core/src/a.ts': "import fs from 'node:fs'; export const f = fs;",
    });
    expect(r.out).toContain('audio-core-is-standalone');
  });

  it('rejects product code importing a spike', () => {
    const r = cruise({
      'spikes/x/s.ts': 'export const s = 1;',
      'apps/api/src/kernel/c.ts':
        "import { s } from '../../../../spikes/x/s.ts'; export const t = s;",
    });
    expect(r.out).toContain('product-code-must-not-import-spikes');
  });

  it('rejects testing helpers importing application source', () => {
    const r = cruise({
      'apps/api/src/kernel/k.ts': 'export const k = 1;',
      'packages/testing/src/t.ts':
        "import { k } from '../../../apps/api/src/kernel/k.ts'; export const t = k;",
    });
    expect(r.out).toContain('testing-must-not-import-apps');
  });
});
