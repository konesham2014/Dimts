# Dimts isolated toolchain setup (Windows x64).
#
# Installs the pinned Node.js (portable ZIP) and the pinned pnpm INSIDE this repository, under
# .toolchain\, so Dimts never uses or changes any Node.js, npm or pnpm already installed on this
# computer.
#
# What it does NOT do: it does not need administrator rights, does not touch the registry, system
# or user environment variables, PATH, npm or pnpm global settings, or PowerShell execution
# policy, and does not delete or overwrite anything outside the files it creates itself.
#
# Run from the repository root (the execution-policy change below lasts only for this window):
#   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
#   .\scripts\setup-toolchain.ps1
#
# Safe to run again: if the pinned tools are already present and correct it only verifies them.
# This file is ASCII-only on purpose (Windows PowerShell 5.1 misreads UTF-8 without a BOM).

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Set-StrictMode -Version 2.0

function Fail([string]$Message) {
    Write-Host ''
    Write-Host ('SETUP STOPPED: ' + $Message) -ForegroundColor Red
    throw $Message
}

function Get-ToolVersion([string]$Executable, [string[]]$Arguments) {
    # Runs a tool and returns its first output line, or $null if it cannot run.
    try {
        $output = & $Executable @Arguments 2>&1
        if ($LASTEXITCODE -ne 0) { return $null }
        return (($output | Select-Object -First 1) | Out-String).Trim()
    } catch {
        return $null
    }
}

# --- Locate the repository and read the pins ------------------------------------------------------
$repoRoot = Split-Path -Parent $PSScriptRoot
$configPath = Join-Path $repoRoot 'toolchain.json'
if (-not (Test-Path -LiteralPath $configPath)) { Fail ('toolchain.json not found at ' + $configPath) }
$config = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json

$nodeVersion = [string]$config.node.version
$nodeArchive = [string]$config.node.archive
$nodeBaseUrl = ([string]$config.node.baseUrl).TrimEnd('/')
$pinnedSha256 = ([string]$config.node.sha256).ToLowerInvariant()
$pnpmVersion = [string]$config.pnpm.version

if ($nodeVersion -notmatch '^\d+\.\d+\.\d+$') { Fail ('Node version in toolchain.json is not a plain release: ' + $nodeVersion) }
if ($pnpmVersion -notmatch '^\d+\.\d+\.\d+$') { Fail ('pnpm version in toolchain.json is not a plain release: ' + $pnpmVersion) }
if ($pinnedSha256 -notmatch '^[0-9a-f]{64}$') { Fail 'The pinned SHA-256 in toolchain.json is not 64 hexadecimal characters.' }
if ($nodeArchive -ne ('node-v' + $nodeVersion + '-win-x64.zip')) { Fail 'toolchain.json archive name does not match the pinned Node version.' }
if (-not $nodeBaseUrl.StartsWith('https://nodejs.org/dist/')) { Fail 'The Node.js download must come from https://nodejs.org/dist/.' }

# --- Check the platform -----------------------------------------------------------------------------
if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) { Fail 'This script is for Windows only.' }
if (-not [Environment]::Is64BitOperatingSystem) { Fail 'A 64-bit version of Windows is required.' }
$architecture = $env:PROCESSOR_ARCHITEW6432
if (-not $architecture) { $architecture = $env:PROCESSOR_ARCHITECTURE }
if ($architecture -ne 'AMD64') {
    Fail ('Only 64-bit Intel/AMD Windows (x64) is supported in Batch 0. This computer reports: ' + $architecture)
}

# --- Paths (everything lives under .toolchain\) -----------------------------------------------------
$toolchain = Join-Path $repoRoot '.toolchain'
$downloads = Join-Path $toolchain 'downloads'
$nodeDir = Join-Path $toolchain ('node-v' + $nodeVersion + '-win-x64')
$nodeExe = Join-Path $nodeDir 'node.exe'
$npmCli = Join-Path $nodeDir 'node_modules\npm\bin\npm-cli.js'
$pnpmPrefix = Join-Path $toolchain 'pnpm'
$pnpmCmd = Join-Path $pnpmPrefix 'node_modules\.bin\pnpm.cmd'
$pnpmPackageJson = Join-Path $pnpmPrefix 'node_modules\pnpm\package.json'
$npmCache = Join-Path $toolchain 'npm-cache'
$npmConfig = Join-Path $toolchain 'npmrc'

Write-Host 'Dimts isolated toolchain setup'
Write-Host ('  Repository : ' + $repoRoot)
Write-Host ('  Toolchain  : ' + $toolchain + '  (the only place this script writes)')
Write-Host ('  Node.js    : ' + $nodeVersion + ' (portable ZIP)')
Write-Host ('  pnpm       : ' + $pnpmVersion)
Write-Host ''

# Only the current process sees these changes; they vanish when this PowerShell window closes.
$originalPath = $env:PATH
$originalSecurityProtocol = [Net.ServicePointManager]::SecurityProtocol
try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

    New-Item -ItemType Directory -Force -Path $toolchain | Out-Null
    New-Item -ItemType Directory -Force -Path $downloads | Out-Null

    # --- 1. Node.js ---------------------------------------------------------------------------------
    $nodeReady = $false
    if (Test-Path -LiteralPath $nodeExe) {
        $found = Get-ToolVersion $nodeExe @('--version')
        if ($found -eq ('v' + $nodeVersion)) {
            Write-Host ('[1/3] Node.js ' + $found + ' is already installed in .toolchain. Nothing to download.')
            $nodeReady = $true
        } else {
            Fail ('.toolchain already contains ' + $nodeDir + ' but it does not report v' + $nodeVersion + ' (it reported: ' + $found + '). Not overwriting it. Delete that folder yourself and run this script again.')
        }
    } elseif (Test-Path -LiteralPath $nodeDir) {
        Fail ($nodeDir + ' exists but has no node.exe (an interrupted earlier run?). Not overwriting it. Delete that folder yourself and run this script again.')
    }

    if (-not $nodeReady) {
        $zipPath = Join-Path $downloads $nodeArchive
        $partPath = $zipPath + '.part'
        $archiveUrl = $nodeBaseUrl + '/' + $nodeArchive
        $sumsUrl = $nodeBaseUrl + '/SHASUMS256.txt'

        Write-Host '[1/3] Downloading the official checksum list ...'
        $sums = (Invoke-WebRequest -UseBasicParsing -Uri $sumsUrl).Content
        if ($sums -is [byte[]]) { $sums = [System.Text.Encoding]::ASCII.GetString($sums) }
        $officialSha256 = $null
        foreach ($line in ($sums -split "`n")) {
            if ($line -match '^([0-9a-fA-F]{64})\s+(\S+)\s*$' -and $Matches[2] -eq $nodeArchive) {
                $officialSha256 = $Matches[1].ToLowerInvariant()
            }
        }
        if (-not $officialSha256) { Fail ('The official checksum list does not contain ' + $nodeArchive + '.') }
        if ($officialSha256 -ne $pinnedSha256) {
            Fail ('The official checksum (' + $officialSha256 + ') differs from the one pinned in toolchain.json (' + $pinnedSha256 + '). Nothing was downloaded. Please report this; do not edit the pin unless you have verified the release.')
        }

        $needDownload = $true
        if (Test-Path -LiteralPath $zipPath) {
            $existing = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
            if ($existing -eq $officialSha256) {
                Write-Host '      A verified copy of the ZIP is already in .toolchain\downloads; reusing it.'
                $needDownload = $false
            } else {
                Fail ($zipPath + ' exists but its checksum does not match the official one. Not overwriting it. Delete that file yourself and run this script again.')
            }
        }

        if ($needDownload) {
            Write-Host ('      Downloading ' + $archiveUrl + ' ...')
            Invoke-WebRequest -UseBasicParsing -Uri $archiveUrl -OutFile $partPath
            $actual = (Get-FileHash -LiteralPath $partPath -Algorithm SHA256).Hash.ToLowerInvariant()
            if ($actual -ne $officialSha256) {
                Remove-Item -LiteralPath $partPath -Force
                Fail ('Checksum mismatch. Expected ' + $officialSha256 + ' but the download was ' + $actual + '. The bad download was removed and nothing was installed.')
            }
            Move-Item -LiteralPath $partPath -Destination $zipPath
            Write-Host ('      SHA-256 verified: ' + $actual)
        }

        # Extract into a fresh staging folder, then move into place, so an interrupted extraction
        # can never look like a finished installation.
        $staging = Join-Path $toolchain ('staging-' + [Guid]::NewGuid().ToString('N'))
        New-Item -ItemType Directory -Path $staging | Out-Null
        Write-Host '      Extracting ...'
        Expand-Archive -LiteralPath $zipPath -DestinationPath $staging
        $extracted = Join-Path $staging ('node-v' + $nodeVersion + '-win-x64')
        if (-not (Test-Path -LiteralPath (Join-Path $extracted 'node.exe'))) {
            Fail ('The ZIP did not contain the expected folder. Leftover staging folder (safe to delete): ' + $staging)
        }
        Move-Item -LiteralPath $extracted -Destination $nodeDir
        Remove-Item -LiteralPath $staging   # empty folder this script created; fails (safely) if not empty

        $found = Get-ToolVersion $nodeExe @('--version')
        if ($found -ne ('v' + $nodeVersion)) { Fail ('Installed Node reported ' + $found + ', expected v' + $nodeVersion + '.') }
        Write-Host ('      Node.js ' + $found + ' installed in ' + $nodeDir)
    }

    # --- 2. pnpm, installed locally with the portable Node's own npm --------------------------------
    $pnpmReady = $false
    if (Test-Path -LiteralPath $pnpmPackageJson) {
        $installed = (Get-Content -LiteralPath $pnpmPackageJson -Raw | ConvertFrom-Json).version
        if ($installed -eq $pnpmVersion) {
            Write-Host ('[2/3] pnpm ' + $installed + ' is already installed in .toolchain. Nothing to install.')
            $pnpmReady = $true
        } else {
            Fail ('.toolchain\pnpm contains pnpm ' + $installed + ', not ' + $pnpmVersion + '. Not overwriting it. Delete the folder ' + $pnpmPrefix + ' yourself and run this script again.')
        }
    }

    if (-not $pnpmReady) {
        if (-not (Test-Path -LiteralPath $npmCli)) { Fail ('npm was not found inside the portable Node.js at ' + $npmCli) }
        Write-Host ('[2/3] Installing pnpm ' + $pnpmVersion + ' into .toolchain\pnpm (not global) ...')
        New-Item -ItemType Directory -Force -Path $pnpmPrefix | Out-Null
        New-Item -ItemType Directory -Force -Path $npmCache | Out-Null
        if (-not (Test-Path -LiteralPath $npmConfig)) { Set-Content -LiteralPath $npmConfig -Value '' }
        $pnpmManifest = Join-Path $pnpmPrefix 'package.json'
        if (-not (Test-Path -LiteralPath $pnpmManifest)) {
            Set-Content -LiteralPath $pnpmManifest -Value '{ "name": "dimts-toolchain-pnpm", "private": true }'
        }

        # Portable Node first on PATH for this process only; the user's own Node is never consulted.
        $env:PATH = $nodeDir + ';' + $originalPath
        $env:NO_UPDATE_NOTIFIER = '1'
        & $nodeExe $npmCli install ('pnpm@' + $pnpmVersion) --prefix $pnpmPrefix --save-exact --ignore-scripts --no-audit --no-fund --no-update-notifier --cache $npmCache --userconfig $npmConfig --globalconfig $npmConfig
        if ($LASTEXITCODE -ne 0) { Fail 'npm could not install pnpm into .toolchain\pnpm.' }
        if (-not (Test-Path -LiteralPath $pnpmPackageJson)) { Fail 'pnpm was not installed where expected.' }
    }

    # --- 3. Verify ------------------------------------------------------------------------------------
    $env:PATH = $nodeDir + ';' + (Join-Path $pnpmPrefix 'node_modules\.bin') + ';' + $originalPath
    $nodeCheck = Get-ToolVersion $nodeExe @('--version')
    $pnpmCheck = Get-ToolVersion $pnpmCmd @('--version')
    if ($nodeCheck -ne ('v' + $nodeVersion)) { Fail ('Node check failed: ' + $nodeCheck) }
    if ($pnpmCheck -ne $pnpmVersion) { Fail ('pnpm check failed: ' + $pnpmCheck) }
    Write-Host ('[3/3] Verified: Node.js ' + $nodeCheck + ', pnpm ' + $pnpmCheck)
} finally {
    $env:PATH = $originalPath
    [Net.ServicePointManager]::SecurityProtocol = $originalSecurityProtocol
}

Write-Host ''
Write-Host 'Done. Nothing outside this repository was changed.' -ForegroundColor Green
Write-Host 'Next, in this window:'
Write-Host '  . .\scripts\activate-toolchain.ps1'
Write-Host '  pnpm install --frozen-lockfile'
Write-Host '  pnpm verify'
