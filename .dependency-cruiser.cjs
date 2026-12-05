/* Dependency boundary rules. Source of truth: Workstream 2 plan, section 4 and correction C2.
 * Type-only imports count exactly like value imports: no rule below exempts them.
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

const registered = Object.keys(MODULES).filter((m) => m !== 'kernel');
/** Anything under apps/api/src/modules/ that is not a registered module directory. */
const UNREGISTERED = `^apps/api/src/modules/(?!(?:${registered.join('|')})/)`;
const API_NON_PUBLIC = '^apps/api/src/(?!kernel/|modules/[^/]+/index\\.ts$)';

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
    // --- Standalone packages: nothing from the repository, no dependency, type-only included. ---
    {
      name: 'audio-core-is-standalone',
      comment: 'audio-core imports nothing outside itself, not even types, and no dependency.',
      severity: 'error',
      from: { path: '^packages/audio-core/' },
      to: { pathNot: '^packages/audio-core/' },
    },
    {
      name: 'project-format-is-standalone',
      comment: 'project-format imports nothing outside itself, not even types, and no dependency.',
      severity: 'error',
      from: { path: '^packages/project-format/' },
      to: { pathNot: '^packages/project-format/' },
    },
    // --- Packages, apps and spikes. ---
    {
      name: 'packages-must-not-import-apps',
      comment: 'Packages never import application source.',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^apps/' },
    },
    {
      name: 'product-code-must-not-import-spikes',
      comment: 'Spike code is throwaway and is never imported by the product.',
      severity: 'error',
      from: { pathNot: '^spikes/' },
      to: { path: '^spikes/' },
    },
    {
      name: 'studio-must-not-import-server-apps',
      comment: 'The studio never imports API or worker source; it talks to the API over HTTP.',
      severity: 'error',
      from: { path: '^apps/studio/' },
      to: { path: '^apps/(?:api|worker)/' },
    },
    {
      name: 'api-must-not-import-studio-or-worker',
      comment: 'The API imports neither the studio nor the worker.',
      severity: 'error',
      from: { path: '^apps/api/' },
      to: { path: '^apps/(?:studio|worker)/' },
    },
    {
      name: 'worker-must-not-import-studio',
      comment: 'The worker never imports the studio.',
      severity: 'error',
      from: { path: '^apps/worker/' },
      to: { path: '^apps/studio/' },
    },
    {
      name: 'worker-only-uses-kernel-and-module-entry-points',
      comment: 'The worker may use the API kernel and module public entry points, nothing else.',
      severity: 'error',
      from: { path: '^apps/worker/' },
      to: { path: API_NON_PUBLIC },
    },
    // --- Kernel: configuration only. ---
    {
      name: 'kernel-must-not-import-modules',
      comment: 'The kernel owns no business data and depends on no module.',
      severity: 'error',
      from: { path: '^apps/api/src/kernel/' },
      to: { path: '^apps/api/src/modules/' },
    },
    {
      name: 'kernel-must-not-import-packages',
      comment: 'The kernel may use packages/config only.',
      severity: 'error',
      from: { path: '^apps/api/src/kernel/' },
      to: { path: '^packages/', pathNot: '^packages/config/' },
    },
    // --- Module public interfaces and registration. ---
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
      name: 'no-deep-module-imports-from-outside',
      comment: 'Code outside the modules (kernel, worker, API wiring) uses entry points only.',
      severity: 'error',
      from: { pathNot: '^apps/api/src/modules/' },
      to: { path: '^apps/api/src/modules/[^/]+/(?!index\\.ts$)' },
    },
    {
      name: 'no-unregistered-module-imports',
      comment: 'Imports of a module directory that is not in the dependency matrix are forbidden.',
      severity: 'error',
      from: {},
      to: { path: UNREGISTERED },
    },
    {
      name: 'no-unregistered-module-sources',
      comment: 'A module directory must be added to MODULES (and the plan) before it has code.',
      severity: 'error',
      from: { path: UNREGISTERED },
      to: {},
    },
    {
      name: 'no-unregistered-module-orphans',
      comment: 'Same as above for files with no imports at all.',
      severity: 'error',
      from: { path: UNREGISTERED, orphan: true },
      to: {},
    },
    ...moduleRules,
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    exclude: { path: ['^\\.toolchain/', '^node_modules/', '(^|/)dist/', '^coverage/'] },
  },
};
