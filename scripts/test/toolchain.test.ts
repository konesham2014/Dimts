import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The PowerShell scripts cannot be executed on Linux. These tests check what can be checked
// without PowerShell: pin consistency, that the scripts can only do what the isolation promise
// allows (static safety rules), that they are ASCII-only (Windows PowerShell 5.1), and that the
// repository ignores the toolchain and no document recommends a global install.

const root = join(import.meta.dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const bytes = (p: string) => readFileSync(join(root, p));

interface ToolchainConfig {
  node: { version: string; platform: string; archive: string; baseUrl: string; sha256: string };
  pnpm: { version: string };
}
const config = JSON.parse(read('toolchain.json')) as ToolchainConfig;
const pkg = JSON.parse(read('package.json')) as { packageManager: string };

const setup = read('scripts/setup-toolchain.ps1');
const activate = read('scripts/activate-toolchain.ps1');

/** Code with comment lines removed, so safety rules judge what actually runs. */
const code = (text: string) =>
  text
    .split('\n')
    .filter((l) => !l.trim().startsWith('#'))
    .join('\n');

describe('toolchain.json pins', () => {
  it('matches .nvmrc, .node-version and packageManager exactly', () => {
    expect(config.node.version).toBe(read('.nvmrc').trim());
    expect(config.node.version).toBe(read('.node-version').trim());
    expect(`pnpm@${config.pnpm.version}`).toBe(pkg.packageManager);
  });

  it('names the official win-x64 ZIP for the pinned version, from nodejs.org over https', () => {
    expect(config.node.platform).toBe('win-x64');
    expect(config.node.archive).toBe(`node-v${config.node.version}-win-x64.zip`);
    expect(config.node.baseUrl).toBe(`https://nodejs.org/dist/v${config.node.version}`);
    expect(config.node.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('PowerShell scripts: encoding', () => {
  it.each(['scripts/setup-toolchain.ps1', 'scripts/activate-toolchain.ps1'])(
    '%s is ASCII-only (Windows PowerShell 5.1 misreads BOM-less UTF-8)',
    (file) => {
      for (const b of bytes(file)) expect(b).toBeLessThan(128);
    },
  );

  it('git checks .ps1 files out with Windows line endings', () => {
    expect(read('.gitattributes')).toMatch(/^\*\.ps1 text eol=crlf$/m);
  });
});

describe('PowerShell scripts: they cannot break the isolation promise', () => {
  const both = { setup: code(setup), activate: code(activate) };

  const forbidden: [string, RegExp][] = [
    [
      'writes a user- or machine-level environment variable',
      /SetEnvironmentVariable\([^)]*,\s*'(User|Machine)'/i,
    ],
    ['calls setx', /\bsetx\b/i],
    ['changes the execution policy', /Set-ExecutionPolicy/i],
    ['touches the registry', /HKCU:|HKLM:|Registry::|reg\s+add|New-ItemProperty/i],
    ['installs npm or pnpm globally', /\b(install|i|add)\b[^\n]*(\s-g\b|--global\b)/i],
    ['uses a package installer', /\b(winget|choco|scoop|msiexec)\b/i],
    ['asks for administrator rights', /RunAs|#Requires\s+-RunAsAdministrator/i],
    ['deletes recursively', /Remove-Item[^\n]*-Recurse/i],
    ['uses a wildcard deletion', /Remove-Item[^\n]*[*?]/i],
    ['modifies the persistent PATH', /\[Environment\]::SetEnvironmentVariable\(\s*'Path'/i],
    ['installs a Node version manager', /\b(nvm|fnm|volta|n-install)\b/i],
  ];

  for (const [what, pattern] of forbidden) {
    it(`neither script ${what}`, () => {
      expect(both.setup, 'setup').not.toMatch(pattern);
      expect(both.activate, 'activate').not.toMatch(pattern);
    });
  }

  it('only ever sets environment variables at Process scope', () => {
    for (const text of [both.setup, both.activate]) {
      for (const call of text.match(/SetEnvironmentVariable\([^)]*\)/g) ?? []) {
        expect(call).toMatch(/'Process'\)$/);
      }
    }
  });

  it('activation never exits the window it is dot-sourced into, and leaves no strict mode behind', () => {
    expect(both.activate).not.toMatch(/\bexit\b/i);
    expect(both.activate).not.toMatch(/Set-StrictMode/i);
  });

  it('activation restores the previous value of every setting it changes when it fails', () => {
    expect(both.activate).toMatch(/\$dimtsSaved\[\$dimtsName\]/);
    expect(both.activate).toMatch(/\$env:PATH = \$dimtsOriginalPath/);
  });

  it('activation verifies resolved paths and versions before reporting success', () => {
    expect(both.activate).toMatch(/Get-Command node/);
    expect(both.activate).toMatch(/Get-Command pnpm/);
    expect(both.activate).toMatch(/GetFullPath/);
    expect(both.activate).toMatch(/StartsWith\(\$dimtsToolchainFull/);
    expect(both.activate).toMatch(/& node --version/);
    expect(both.activate).toMatch(/& pnpm --version/);
  });

  it('all writes stay under .toolchain and the scripts take every path from the repository root', () => {
    expect(both.setup).toMatch(/\$toolchain = Join-Path \$repoRoot '\.toolchain'/);
    expect(both.activate).toMatch(/\$dimtsToolchain = Join-Path \$dimtsRoot '\.toolchain'/);
  });
});

describe('setup-toolchain.ps1: download safety and idempotence', () => {
  it('downloads only from the pinned nodejs.org URL and verifies SHA-256 against both the official list and the pin', () => {
    expect(setup).toMatch(/StartsWith\('https:\/\/nodejs\.org\/dist\/'\)/);
    expect(setup).toMatch(/SHASUMS256\.txt/);
    expect(setup).toMatch(/Get-FileHash[^\n]*SHA256/);
    expect(setup).toMatch(/\$officialSha256 -ne \$pinnedSha256/);
    expect(setup).toMatch(/\$actual -ne \$officialSha256/);
  });

  it('installs nothing when the checksum does not match', () => {
    const mismatch = setup.indexOf('$actual -ne $officialSha256');
    const extract = setup.indexOf('Expand-Archive');
    expect(mismatch).toBeGreaterThan(0);
    expect(extract).toBeGreaterThan(mismatch);
    expect(setup).toMatch(/Checksum mismatch[^\n]*nothing was installed/);
  });

  it('never overwrites existing installations: it verifies and reuses, or stops', () => {
    expect(setup).toMatch(/is already installed in \.toolchain\. Nothing to download/);
    expect(setup).toMatch(/is already installed in \.toolchain\. Nothing to install/);
    expect(setup).toMatch(/Not overwriting it/);
    expect(setup).not.toMatch(/Expand-Archive[^\n]*-Force/);
    expect(setup).not.toMatch(/Move-Item[^\n]*-Force/);
  });

  it('installs pnpm locally with the portable npm: pinned version, no scripts, local cache, user npm config ignored', () => {
    expect(setup).toMatch(/'pnpm@' \+ \$pnpmVersion/);
    expect(setup).toMatch(/--prefix \$pnpmPrefix/);
    expect(setup).toMatch(/--ignore-scripts/);
    expect(setup).toMatch(/--cache \$npmCache/);
    expect(setup).toMatch(/--userconfig \$npmConfig/);
    expect(setup).toMatch(/--globalconfig \$npmConfig/);
    expect(setup).toMatch(/& \$nodeExe \$npmCli install/);
  });

  it('restores PATH and the TLS setting for the process even when it fails', () => {
    expect(setup).toMatch(/\} finally \{\s*\$env:PATH = \$originalPath/);
  });

  it('refuses unsupported platforms instead of guessing', () => {
    expect(setup).toMatch(/Win32NT/);
    expect(setup).toMatch(/Is64BitOperatingSystem/);
    expect(setup).toMatch(/AMD64/);
  });
});

describe('repository rules for the toolchain', () => {
  it('git ignores .toolchain, its binaries and downloads', () => {
    for (const path of [
      '.toolchain/node-v1/node.exe',
      '.toolchain/downloads/x.zip',
      '.toolchain/pnpm/package.json',
    ]) {
      const r = spawnSync('git', ['check-ignore', '-q', '--no-index', path], { cwd: root });
      expect(r.status, path).toBe(0);
    }
  });

  it('prettier, eslint and the boundary checker skip .toolchain', () => {
    expect(read('.prettierignore')).toMatch(/^\.toolchain$/m);
    expect(read('packages/config/eslint.mjs')).toContain("'.toolchain/**'");
    expect(read('.dependency-cruiser.cjs')).toContain('^\\\\.toolchain/');
  });
});

describe('no document or message recommends touching existing installations', () => {
  const files = [
    'README.md',
    'docs/onboarding/windows-setup.md',
    'docs/architecture/dependency-selection.md',
    'scripts/check-prereqs.mjs',
    'scripts/setup-toolchain.ps1',
    'scripts/activate-toolchain.ps1',
  ];
  const banned: [string, RegExp][] = [
    ['a global npm install', /npm\s+(install|i)\s+(-g|--global)/i],
    ['a global pnpm install', /pnpm\s+(add|install)\s+(-g|--global)/i],
    ['winget, choco or scoop', /\b(winget|choco|scoop)\s+install/i],
    ['corepack enable', /corepack\s+enable/i],
    ['uninstalling Node', /uninstall[^.\n]*\bnode/i],
    [
      'replacing the existing Node',
      /(replace|upgrade|overwrite)[^.\n]*(your|existing|installed)\s+node/i,
    ],
    ['a version manager install', /install[^.\n]*\b(nvm|fnm|volta)\b/i],
  ];

  for (const file of files) {
    for (const [what, pattern] of banned) {
      it(`${file} does not recommend ${what}`, () => {
        // Statements that say we do NOT do these things are allowed: look only at sentences
        // that do not contain a negation.
        const offending = read(file)
          .split(/\r?\n/)
          .filter((line) => pattern.test(line))
          .filter((line) => !/\b(not|never|no|without|nothing|neither)\b/i.test(line));
        expect(offending).toEqual([]);
      });
    }
  }

  it('Set-ExecutionPolicy is only ever shown with -Scope Process', () => {
    for (const file of files) {
      for (const line of read(file).split(/\r?\n/)) {
        if (line.includes('Set-ExecutionPolicy') && !/\b(not|never|no)\b/i.test(line)) {
          expect(line, file).toMatch(/-Scope Process/);
        }
      }
    }
  });

  it('the prerequisite messages point to the isolated toolchain scripts', () => {
    const messages = read('scripts/check-prereqs.mjs');
    expect(messages).toContain('setup-toolchain.ps1');
    expect(messages).toContain('activate-toolchain.ps1');
  });
});
