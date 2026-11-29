# Dimts Next

The next-generation Dimts foundation. **Batch 0: repository skeleton and tooling only.** There is no application code yet.

Master design: Phase 0 Architecture Blueprint v1.1 plus the accepted Workstream 2 amendments (C1 to C9). See [docs/architecture/README.md](docs/architecture/README.md).

## Quick start (Windows PowerShell)

Full guide: [docs/onboarding/windows-setup.md](docs/onboarding/windows-setup.md).

```powershell
node scripts/check-prereqs.mjs        # names anything missing
pnpm install --frozen-lockfile
pnpm hooks:install                    # repository-local git hook (secret scan)
pnpm verify                           # type check, lint, format, boundaries, tests, secrets
```

## Commands

| Command                                           | Does                                                                  |
| ------------------------------------------------- | --------------------------------------------------------------------- |
| `pnpm verify`                                     | Everything below, in order, with a PASS/FAIL summary                  |
| `pnpm check:prereqs`                              | Checks Node, pnpm and Git versions; reports each missing prerequisite |
| `pnpm typecheck`                                  | Strict TypeScript (project references)                                |
| `pnpm lint` / `pnpm format` / `pnpm format:check` | ESLint 10 and Prettier                                                |
| `pnpm boundaries`                                 | Dependency-boundary and circular-import rules                         |
| `pnpm test`                                       | Vitest unit tests                                                     |
| `pnpm secrets`                                    | Secret scan of tracked files                                          |

## Layout

```
.dependency-cruiser.cjs   module dependency matrix and package boundaries (C2)
.githooks/                pre-commit secret scan
docs/adr/                 ADR template and ADR-001 to ADR-023
docs/architecture/        design index, dependency selection record
docs/onboarding/          Windows setup
docs/port-ledger.md       what was ported from the prototype, and how it was checked
packages/config/          shared ESLint config and repository-invariant tests
scripts/                  prerequisite check, verify, secret scan (plain Node, no dependencies)
```

Packages and apps are created by the batch that first needs them, never earlier.

## Safeguards

- Node and pnpm versions are pinned; a wrong runtime is refused at install (`engine-strict`) and by `pnpm verify`.
- Dependency install scripts are disabled (`ignore-scripts=true`); the allow-list is empty.
- Exact dependency versions and a committed lockfile.
- `.env` files, keys and certificates are git-ignored; a secret scanner runs before every commit.
