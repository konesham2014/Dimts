import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const repo = join(import.meta.dirname, '..', '..');
const depcruise = join(repo, 'node_modules', 'dependency-cruiser', 'bin', 'dependency-cruiser.mjs');
const config = join(repo, '.dependency-cruiser.cjs');
const PREFIX = 'dimts-boundaries-';
const sandboxes: string[] = [];

/** Builds a throwaway tree under a fresh mkdtemp directory, runs the real rules on it. */
function cruise(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), PREFIX));
  sandboxes.push(dir);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  const r = spawnSync(
    process.execPath,
    [depcruise, '--config', config, '--output-type', 'err', '.'],
    { cwd: dir, encoding: 'utf8' },
  );
  return { status: r.status, out: r.stdout + r.stderr };
}

afterAll(() => {
  // Removes only the directories this file created itself with mkdtemp (guarded by prefix).
  for (const d of sandboxes) {
    if (d.startsWith(join(tmpdir(), PREFIX)) && d.split(sep).length > 2) {
      rmSync(d, { recursive: true, force: true });
    }
  }
});

const m = (name: string, file = 'index.ts') => `apps/api/src/modules/${name}/${file}`;
const API = 'apps/api/src';
const up = (n: number) => '../'.repeat(n);

/** Imports allowed by the architecture: each tree must produce no violation. */
const allowed: Record<string, Record<string, string>> = {
  'module imports an authorised earlier module through its entry point': {
    [m('identity')]: 'export const id = 1;',
    [m('workspaces')]: "import { id } from '../identity/index.ts'; export const w = id;",
  },
  'module imports the kernel': {
    [`${API}/kernel/k.ts`]: 'export const k = 1;',
    [m('assets')]: `import { k } from '../../kernel/k.ts'; export const a = k;`,
  },
  'Projects imports Assets, Jobs and Workspaces entry points': {
    [m('assets')]: 'export const a = 1;',
    [m('jobs')]: 'export const j = 1;',
    [m('workspaces')]: 'export const w = 1;',
    [m('projects')]:
      "import { a } from '../assets/index.ts'; import { j } from '../jobs/index.ts'; import { w } from '../workspaces/index.ts'; export const p = [a, j, w];",
  },
  'Admin may import any module through its entry point': {
    [m('billing')]: 'export const b = 1;',
    [m('admin')]: "import { b } from '../billing/index.ts'; export const x = b;",
  },
  'a module imports its own internals': {
    [m('jobs', 'internal.ts')]: 'export const c = 1;',
    [m('jobs')]: "import { c } from './internal.ts'; export const j = c;",
  },
  'API wiring imports a module entry point': {
    [m('identity')]: 'export const i = 1;',
    [`${API}/server.ts`]: "import { i } from './modules/identity/index.ts'; export const s = i;",
  },
  'kernel imports packages/config': {
    'packages/config/c.ts': 'export const c = 1;',
    [`${API}/kernel/k.ts`]: `import { c } from '${up(4)}packages/config/c.ts'; export const k = c;`,
  },
  'worker imports the kernel and a module entry point': {
    [`${API}/kernel/k.ts`]: 'export const k = 1;',
    [m('jobs')]: 'export const j = 1;',
    'apps/worker/src/w.ts': `import { k } from '${up(3)}apps/api/src/kernel/k.ts'; import { j } from '${up(3)}apps/api/src/modules/jobs/index.ts'; export const w = [k, j];`,
  },
  'studio imports a package': {
    'packages/audio-core/src/a.ts': 'export const a = 1;',
    'apps/studio/src/s.ts': `import { a } from '${up(3)}packages/audio-core/src/a.ts'; export const s = a;`,
  },
  'audio-core imports only itself': {
    'packages/audio-core/src/a.ts': 'export const a = 1;',
    'packages/audio-core/src/b.ts': "import { a } from './a.ts'; export const b = a;",
  },
  'testing helpers import packages/config': {
    'packages/config/c.ts': 'export const c = 1;',
    'packages/testing/src/t.ts': `import { c } from '${up(3)}packages/config/c.ts'; export const t = c;`,
  },
  'a spike imports a package and another spike file': {
    'packages/audio-core/src/a.ts': 'export const a = 1;',
    'spikes/x/helper.ts': 'export const h = 1;',
    'spikes/x/s.ts': `import { a } from '${up(3)}packages/audio-core/src/a.ts'; import { h } from './helper.ts'; export const s = [a, h];`,
  },
};

/** Imports the architecture forbids: each tree must report the named rule. */
const forbidden: [string, string, Record<string, string>][] = [
  [
    'module-identity-must-not-import-workspaces',
    'unauthorised module import',
    {
      [m('workspaces')]: 'export const w = 1;',
      [m('identity')]: "import { w } from '../workspaces/index.ts'; export const i = w;",
    },
  ],
  [
    'module-identity-must-not-import-workspaces',
    'type-only import across modules',
    {
      [m('workspaces')]: 'export type W = 1;',
      [m('identity')]: "import type { W } from '../workspaces/index.ts'; export type I = W;",
    },
  ],
  [
    'module-jobs-must-not-import-projects',
    'Jobs importing Projects (upward)',
    {
      [m('projects')]: 'export const p = 1;',
      [m('jobs')]: "import { p } from '../projects/index.ts'; export const j = p;",
    },
  ],
  [
    'no-deep-module-imports',
    'module importing another module internals',
    {
      [m('jobs', 'internal.ts')]: 'export const c = 1;',
      [m('assets')]: "import { c } from '../jobs/internal.ts'; export const a = c;",
    },
  ],
  [
    'no-deep-module-imports-from-outside',
    'API wiring bypassing a module entry point',
    {
      [m('identity', 'secret.ts')]: 'export const s = 1;',
      [`${API}/server.ts`]: "import { s } from './modules/identity/secret.ts'; export const x = s;",
    },
  ],
  [
    'no-circular',
    'circular import',
    {
      [`${API}/kernel/a.ts`]: "import { x } from './b.ts'; export const a = x;",
      [`${API}/kernel/b.ts`]: "import { a } from './a.ts'; export const x = a;",
    },
  ],
  [
    'kernel-must-not-import-modules',
    'kernel importing a module',
    {
      [m('identity')]: 'export const i = 1;',
      [`${API}/kernel/k.ts`]:
        "import { i } from '../modules/identity/index.ts'; export const k = i;",
    },
  ],
  [
    'kernel-must-not-import-packages',
    'kernel importing a package other than config',
    {
      'packages/audio-core/src/a.ts': 'export const a = 1;',
      [`${API}/kernel/k.ts`]: `import { a } from '${up(4)}packages/audio-core/src/a.ts'; export const k = a;`,
    },
  ],
  [
    'no-unregistered-module-imports',
    'import of an unregistered module',
    {
      [m('zzz')]: 'export const z = 1;',
      [`${API}/server.ts`]: "import { z } from './modules/zzz/index.ts'; export const s = z;",
    },
  ],
  [
    'no-unregistered-module-sources',
    'unregistered module with an import',
    {
      [`${API}/kernel/k.ts`]: 'export const k = 1;',
      [m('zzz')]: `import { k } from '${up(4)}kernel/k.ts'; export const z = k;`,
    },
  ],
  [
    'no-unregistered-module-orphans',
    'unregistered module with no imports',
    { [m('zzz')]: 'export const z = 1;' },
  ],
  [
    'audio-core-is-standalone',
    'audio-core importing a Node built-in',
    { 'packages/audio-core/src/a.ts': "import fs from 'node:fs'; export const f = fs;" },
  ],
  [
    'audio-core-is-standalone',
    'audio-core importing only a TYPE from another package',
    {
      'packages/project-format/t.ts': 'export type T = 1;',
      'packages/audio-core/src/a.ts': `import type { T } from '${up(3)}project-format/t.ts'; export type U = T;`,
    },
  ],
  [
    'project-format-is-standalone',
    'project-format importing a type from audio-core',
    {
      'packages/audio-core/src/a.ts': 'export type A = 1;',
      'packages/project-format/t.ts': `import type { A } from '${up(2)}audio-core/src/a.ts'; export type T = A;`,
    },
  ],
  [
    'packages-must-not-import-apps',
    'a package importing application source',
    {
      [`${API}/kernel/k.ts`]: 'export const k = 1;',
      'packages/foo/f.ts': `import { k } from '${up(2)}apps/api/src/kernel/k.ts'; export const f = k;`,
    },
  ],
  [
    'packages-must-not-import-apps',
    'testing helpers importing application source',
    {
      [`${API}/kernel/k.ts`]: 'export const k = 1;',
      'packages/testing/src/t.ts': `import { k } from '${up(3)}apps/api/src/kernel/k.ts'; export const t = k;`,
    },
  ],
  [
    'product-code-must-not-import-spikes',
    'product code importing a spike',
    {
      'spikes/x/s.ts': 'export const s = 1;',
      [`${API}/kernel/c.ts`]: `import { s } from '${up(4)}spikes/x/s.ts'; export const t = s;`,
    },
  ],
  [
    'studio-must-not-import-server-apps',
    'studio importing API internals',
    {
      [`${API}/kernel/k.ts`]: 'export const k = 1;',
      'apps/studio/src/s.ts': `import { k } from '${up(3)}apps/api/src/kernel/k.ts'; export const s = k;`,
    },
  ],
  [
    'api-must-not-import-studio-or-worker',
    'API importing the worker',
    {
      'apps/worker/src/w.ts': 'export const w = 1;',
      [`${API}/server.ts`]: `import { w } from '${up(2)}worker/src/w.ts'; export const s = w;`,
    },
  ],
  [
    'worker-must-not-import-studio',
    'worker importing the studio',
    {
      'apps/studio/src/s.ts': 'export const s = 1;',
      'apps/worker/src/w.ts': `import { s } from '${up(2)}studio/src/s.ts'; export const w = s;`,
    },
  ],
  [
    'worker-only-uses-kernel-and-module-entry-points',
    'worker importing module internals',
    {
      [m('jobs', 'internal.ts')]: 'export const c = 1;',
      'apps/worker/src/w.ts': `import { c } from '${up(3)}apps/api/src/modules/jobs/internal.ts'; export const w = c;`,
    },
  ],
  [
    'worker-only-uses-kernel-and-module-entry-points',
    'worker importing API wiring',
    {
      [`${API}/server.ts`]: 'export const s = 1;',
      'apps/worker/src/w.ts': `import { s } from '${up(3)}apps/api/src/server.ts'; export const w = s;`,
    },
  ],
];

describe('dependency boundary rules: allowed imports pass', () => {
  for (const [name, files] of Object.entries(allowed)) {
    it(name, () => {
      const r = cruise(files);
      expect(r.out).not.toMatch(/error/);
      expect(r.status).toBe(0);
    });
  }
});

describe('dependency boundary rules: forbidden imports fail', () => {
  for (const [rule, name, files] of forbidden) {
    it(`${name} -> ${rule}`, () => {
      const r = cruise(files);
      expect(r.out).toContain(rule);
      expect(r.status).not.toBe(0);
    });
  }
});
