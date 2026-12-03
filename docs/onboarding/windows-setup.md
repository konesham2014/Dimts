# Windows setup (PowerShell)

Goal: a working checkout of `dimts-next` on Windows 10 or 11 with no C++ compiler and no administrator-only steps beyond installing Node and Git. Nothing in this repository modifies global machine configuration. Status: **written on Linux; not yet verified on Windows** (see section 6).

## 1. Prerequisites

| Tool            | Required version                                                                      | Why                                                             |
| --------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Git for Windows | any current                                                                           | version control, pre-commit hook                                |
| Node.js         | pin **26.13.1**; any plain 26.x release from 26.13.1 up is accepted (`>=26.13.1 <27`) | pinned in `.nvmrc` and `.node-version`; range in `package.json` |
| pnpm            | pin **12.23.0**; `>=12.23.0 <13` accepted                                             | pinned in `package.json` (`packageManager`, `engines`)          |
| Docker Desktop  | not needed until Batch 1                                                              | local PostgreSQL and S3-compatible store                        |

Prerelease, nightly and malformed version numbers are always refused, even inside the range. Your current Node (22.x) is **not** accepted: Node 22 leaves support on 30 April 2027, which fails the 12-months-of-support criterion in the plan. The repository refuses it with a clear message.

## 2. Install the tools

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
```

Close and reopen PowerShell, then check `node --version` prints `v26.13.1` or a newer 26.x release. If it prints an older number, a previous Node is earlier on your PATH; uninstall the old one (Settings, Apps) or use a version manager such as fnm.

Install pnpm at the pinned version (this is per-user on Windows, under `%AppData%\npm`):

```powershell
npm install -g pnpm@12.23.0
pnpm --version
```

Corepack is not relied on, because recent Node releases no longer bundle it.

## 3. Get the repository

Unzip `dimts-next-batch-0.zip` to a folder that is **not** inside the old prototype folder, for example `C:\Mine\dimts-next`.

```powershell
cd C:\Mine\dimts-next
git init -b main            # only if the folder has no .git directory
node scripts/check-prereqs.mjs
```

The check names every missing or wrong prerequisite and how to fix it.

## 4. Install and verify

```powershell
pnpm install --frozen-lockfile
pnpm hooks:install
pnpm verify
```

`pnpm verify` runs: prerequisites, type check, lint, formatting check, dependency-boundary check, tests and secret scan. It prints PASS or FAIL for each and exits non-zero on any failure.

`pnpm install` also refuses to run on a wrong Node version (a `preinstall` check). Expected: no compiler is invoked and no `node-gyp` output appears. If you see `node-gyp`, stop and report it: that breaks the Batch 0 stop condition.

## 5. Try the safeguards

```powershell
# Planted fake secret is blocked (the token is assembled in two parts so this guide itself is clean):
$t = "ghp_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"
"GITHUB_TOKEN=$t" | Out-File -Encoding ascii fake-secret.txt
git add fake-secret.txt
git commit -m "should be blocked"      # expected: "Secret scan FAILED", commit refused
git reset -q fake-secret.txt; Remove-Item fake-secret.txt
```

## 6. What to report back

Please send the output of `node scripts/check-prereqs.mjs` and `pnpm verify`, the time the whole setup took, and anything that confused you. Record the time here: _____ minutes.
