import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const json = (p: string) => JSON.parse(read(p)) as Record<string, unknown>;

describe('repository invariants (Batch 0)', () => {
  it('pins the same exact Node version in .nvmrc and .node-version, and it is the engines lower bound', () => {
    const nvmrc = read('.nvmrc').trim();
    expect(nvmrc).toMatch(/^\d+\.\d+\.\d+$/);
    expect(read('.node-version').trim()).toBe(nvmrc);
    const major = nvmrc.split('.')[0] ?? '';
    const engines = (json('package.json').engines as Record<string, string>).node;
    expect(engines).toBe(`>=${nvmrc} <${String(Number(major) + 1)}`);
  });

  it('pins an exact pnpm version consistent with engines', () => {
    const pkg = json('package.json');
    const pinned = String(pkg.packageManager);
    expect(pinned).toMatch(/^pnpm@\d+\.\d+\.\d+$/);
    const major = Number(pinned.slice(5).split('.')[0]);
    expect((pkg.engines as Record<string, string>).pnpm).toBe(
      `>=${pinned.slice(5)} <${String(major + 1)}`,
    );
  });

  it('uses only exact dependency versions (no ranges, no "latest")', () => {
    const dev = json('package.json').devDependencies as Record<string, string>;
    for (const [name, version] of Object.entries(dev)) {
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it('enables the strict TypeScript flags the blueprint requires', () => {
    const options = (json('tsconfig.base.json') as { compilerOptions: Record<string, unknown> })
      .compilerOptions;
    for (const flag of [
      'strict',
      'noUncheckedIndexedAccess',
      'exactOptionalPropertyTypes',
      'noImplicitOverride',
      'verbatimModuleSyntax',
    ]) {
      expect(options[flag], flag).toBe(true);
    }
    expect(options.paths).toBeUndefined();
  });

  it('refuses wrong engines and blocks dependency install scripts by default', () => {
    expect(read('.npmrc')).toMatch(/^engine-strict=true$/m);
    expect(read('pnpm-workspace.yaml')).toMatch(/^allowBuilds: \{\}$/m);
    const scripts = json('package.json').scripts as Record<string, string>;
    expect(scripts.preinstall).toContain('check-prereqs');
  });

  it('has a committed lockfile', () => {
    expect(existsSync(join(root, 'pnpm-lock.yaml'))).toBe(true);
  });

  it('contains ADR-001 to ADR-023 and the template', () => {
    const files = readdirSync(join(root, 'docs', 'adr'));
    expect(files).toContain('0000-template.md');
    for (let n = 1; n <= 23; n += 1) {
      const id = String(n).padStart(4, '0');
      expect(
        files.some((f) => f.startsWith(`${id}-`)),
        `ADR-${id}`,
      ).toBe(true);
    }
  });

  it('keeps the master architecture documents in the repository', () => {
    for (const f of [
      'README.md',
      'blueprint-v1.1.md',
      'workstream-2-plan.md',
      'accepted-clarifications.md',
      'licences.md',
      'dependency-selection.md',
    ]) {
      expect(existsSync(join(root, 'docs', 'architecture', f)), f).toBe(true);
    }
  });

  it('keeps the exported master documents byte-for-byte unchanged', () => {
    const expected: Record<string, string> = {
      'blueprint-v1.1.md': 'b7d93612419a1d49d7e1d36637b6ac6d238f4eb241f4c852b7bb0756dbd027a7',
      'workstream-2-plan.md': '3d78c1358d980604146b8c9f30994ffa4d12a10c5f38e027da63644307b22754',
    };
    for (const [file, hash] of Object.entries(expected)) {
      const bytes = readFileSync(join(root, 'docs', 'architecture', file));
      expect(createHash('sha256').update(bytes).digest('hex'), file).toBe(hash);
    }
  });

  it('does not scaffold anything beyond Batch 0', () => {
    for (const dir of ['apps', 'spikes', 'infra', 'packages/audio-core', 'packages/testing']) {
      expect(existsSync(join(root, dir)), dir).toBe(false);
    }
  });
});
