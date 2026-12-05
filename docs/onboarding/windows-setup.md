# Windows setup (PowerShell): isolated toolchain

Goal: a working checkout of `dimts-next` on Windows 10 or 11 (64-bit Intel/AMD) that uses its **own** Node.js and pnpm, kept inside the repository folder.

**Your existing Node.js, npm and pnpm are never used, changed, upgraded or removed.** Other applications that depend on them (for example Exceed Helpdesk) keep working exactly as before. Setup needs no administrator rights, writes nothing outside this folder, does not edit permanent PATH or any environment variable, and does not change the PowerShell execution policy permanently.

Status: written on Linux. The two PowerShell scripts have **not been executed anywhere yet**; the first real run is yours (section 6).

## 1. What you need

| Item                                                     | Notes                                                                                                                                                                |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows 10 or 11, 64-bit Intel/AMD                       | Windows on ARM is not supported in Batch 0 (the script stops with a message).                                                                                        |
| PowerShell                                               | The built-in Windows PowerShell 5.1 is enough; PowerShell 7 also works.                                                                                              |
| Git for Windows                                          | Needed for the commit hook. This project does not install it; check with `git --version`. If missing, install Git for Windows from https://git-scm.com/download/win. |
| Internet access to `nodejs.org` and `registry.npmjs.org` | Used once, by setup.                                                                                                                                                 |
| About 400 MB free disk space                             | Everything lands in the repository folder.                                                                                                                           |
| A short folder path such as `C:\Mine\dimts-next`         | Avoids Windows path-length problems.                                                                                                                                 |

## 2. What is isolated, and how

| Thing                             | Where it lives                                                           | Mechanism                                                                                                                |
| --------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Node.js 26.13.1 (portable ZIP)    | `.toolchain\node-v26.13.1-win-x64\`                                      | Downloaded from nodejs.org and checked against the official SHA-256 list **and** the checksum pinned in `toolchain.json` |
| pnpm 12.23.0                      | `.toolchain\pnpm\`                                                       | Installed by the portable Node's own npm into that folder, install scripts off                                           |
| npm and pnpm caches, pnpm store   | `.toolchain\npm-cache`, `.toolchain\pnpm-cache`, `.toolchain\pnpm-store` | Environment settings applied to **one window** by the activation script                                                  |
| PATH                              | One PowerShell window                                                    | `activate-toolchain.ps1` puts the two folders first for that window only; closing the window discards it                 |
| Your user-level npm configuration | Ignored in activated windows                                             | Pointed at an empty file inside `.toolchain`                                                                             |

`.toolchain\` is excluded from Git, from the ZIP of this repository, and from linting, formatting and the boundary checker.

## 3. First-time setup

Open PowerShell, then:

```powershell
cd C:\Mine\dimts-next                                   # the folder you unzipped to (a NEW folder; keep the prototype untouched)
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass   # this window only; discarded when you close it
.\scripts\setup-toolchain.ps1
```

Setup downloads and verifies Node, extracts it into `.toolchain`, installs pnpm locally, and prints the verified versions. It is safe to run again: if everything is already in place it only verifies. It never overwrites an existing folder; if something looks half-finished it stops and tells you which folder to delete yourself.

## 4. Every time you open a new PowerShell window for Dimts

```powershell
cd C:\Mine\dimts-next
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
. .\scripts\activate-toolchain.ps1        # note the leading dot and space
```

It checks that `node` and `pnpm` now resolve to the copies inside `.toolchain` and report the pinned versions; if not, it undoes its changes and says why. The first time in a repository folder, then:

```powershell
node scripts/check-prereqs.mjs
pnpm install --frozen-lockfile
pnpm hooks:install
pnpm verify
```

`pnpm install` also refuses to run on a wrong Node version (a `preinstall` check). Prerelease, nightly and malformed version numbers are always refused. Any 26.x release from 26.13.1 up is accepted; the isolated toolchain uses exactly 26.13.1.

To stop using Dimts' tools, close the window. Other windows, and the Node.js you already have installed, are unaffected.

## 5. Prove to yourself that nothing else changed

In a **new** PowerShell window that has not been activated, before and after setup:

```powershell
node --version
(Get-Command node).Source
npm --version
```

The three lines must be identical before and after. In an activated window, `(Get-Command node).Source` points into `...\dimts-next\.toolchain\...`.

Optional safeguard demonstration (the token is assembled in two parts so this guide itself is clean):

```powershell
$t = "ghp_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"
"GITHUB_TOKEN=$t" | Out-File -Encoding ascii fake-secret.txt
git add fake-secret.txt
"clean" | Out-File -Encoding ascii fake-secret.txt      # change the working copy AFTER staging
git commit -m "should be blocked"                       # expected: "Secret scan FAILED", no commit
git reset -q fake-secret.txt; Remove-Item fake-secret.txt
```

## 6. What to report back

Please send:

- The full output of `.\scripts\setup-toolchain.ps1` and `. .\scripts\activate-toolchain.ps1`.
- The output of `node scripts/check-prereqs.mjs` and `pnpm verify` in the activated window.
- The three lines from section 5 before and after, and how long setup took: _____ minutes.

## 7. If something goes wrong

| Message                                              | Meaning and what to do                                                                                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| "running scripts is disabled"                        | Run the `Set-ExecutionPolicy -Scope Process ...` line from section 3 in this window.                                   |
| "official checksum differs from the one pinned"      | Nothing was downloaded. Report it; do not edit the pin.                                                                |
| "Checksum mismatch"                                  | The download was corrupted or altered and was removed. Run again; if it repeats, report it.                            |
| Download fails or times out                          | A proxy or firewall may block `nodejs.org` or `registry.npmjs.org`. Allow them, or tell me what your network requires. |
| "Not overwriting it ... delete that folder yourself" | Setup found a partial or different folder under `.toolchain`. Delete only the folder it names, then run setup again.   |
| Antivirus quarantines a file                         | Tell me which file; do not disable protection on my account.                                                           |
| "Only 64-bit Intel/AMD Windows (x64) is supported"   | Windows on ARM needs the arm64 build, which Batch 0 does not include.                                                  |

To remove the isolated toolchain completely, delete the `.toolchain` folder inside the repository. Nothing else needs undoing, because nothing outside that folder was changed.
