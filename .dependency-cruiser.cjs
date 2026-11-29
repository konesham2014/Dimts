/* Dependency boundary rules. Source of truth: Workstream 2 plan, section 4 and correction C2.
 * Modules may depend only on the earlier, explicitly authorised foundational modules listed
 * in MODULES below. Everything else, and every cycle, is a violation. */

/** Module name -> modules it may import (public entry point only). '*' means any module. */
const MODULES = {
  kernel: [],
  identity: ['kernel'],
  workspaces: ['identity', 'kernel'],
  audit: ['kernel'],
  'entitlements-core': ['workspaces', 'kernel'],
  jobs: ['kernel'],
  assets: ['workspaces', 'entitlements-core', 'jobs', 'audit', 'kernel'],
  projects: ['workspaces', 'assets', 'entitlements-core', 'jobs', 'kernel'],
  sharing: ['workspaces', 'projects', 'assets', 'kernel'],
  'entitlements-commercial': ['entitlements-core', 'kernel'],
  billing: ['entitlements-commercial', 'workspaces', 'audit', 'kernel'],
  admin: ['*'],
  notifications: ['*'],
};

const dir = (name) =>
  name === 'kernel' ? '^apps/api/src/kernel/' : `^apps/api/src/modules/${name}/`;

const moduleRules = Object.entries(MODULES).flatMap(([name, allowed]) => {
  if (allowed.includes('*')) return [];
  const permitted = [name, ...allowed];
  return Object.keys(MODULES)
    .filter((other) => !permitted.includes(other))
    .map((other) => ({
      name: `module-${name}-must-not-import-${other}`,
      comment: `Module "${name}" is not authorised to depend on "${other}" (dependency matrix, C2).`,
      severity: 'error',
      from: { path: dir(name) },
      to: { path: dir(other) },
    }));
});

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      comment: 'Circular imports are never allowed.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'audio-core-is-standalone',
      comment: 'audio-core imports nothing from this repository and no dependency.',
      severity: 'error',
      from: { path: '^packages/audio-core/' },
      to: { pathNot: '^packages/audio-core/', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'project-format-is-standalone',
      comment: 'project-format imports nothing from this repository and no dependency.',
      severity: 'error',
      from: { path: '^packages/project-format/' },
      to: { pathNot: '^packages/project-format/', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'product-code-must-not-import-spikes',
      comment: 'Spike code is throwaway and is never imported by the product.',
      severity: 'error',
      from: { pathNot: '^spikes/' },
      to: { path: '^spikes/' },
    },
    {
      name: 'testing-must-not-import-apps',
      comment: 'packages/testing supplies harnesses; it never imports application source.',
      severity: 'error',
      from: { path: '^packages/testing/' },
      to: { path: '^apps/' },
    },
    {
      name: 'no-deep-module-imports',
      comment: 'Modules are imported through their public entry point (index.ts) only.',
      severity: 'error',
      from: { path: '^apps/api/src/modules/([^/]+)/' },
      to: {
        path: '^apps/api/src/modules/([^/]+)/(?!index\\.ts$)',
        pathNot: '^apps/api/src/modules/$1/',
      },
    },
    {
      name: 'kernel-must-not-import-modules',
      comment: 'The kernel owns no business data and depends on no module.',
      severity: 'error',
      from: { path: '^apps/api/src/kernel/' },
      to: { path: '^apps/api/src/modules/' },
    },
    ...moduleRules,
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    exclude: { path: ['^node_modules/', '(^|/)dist/', '^coverage/'] },
  },
};
