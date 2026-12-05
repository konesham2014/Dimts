# Dimts isolated toolchain activation (Windows).
#
# Puts the repository's own Node.js and pnpm (installed by setup-toolchain.ps1 under .toolchain\)
# first on PATH for THIS PowerShell window only.
#
#   . .\scripts\activate-toolchain.ps1
#
# Everything it changes lives in the current PowerShell process: PATH and a few npm/pnpm settings
# that keep caches and stores inside .toolchain\ instead of your user profile. It does not write
# system or user environment variables, the registry, npm or pnpm global configuration, or the
# PowerShell execution policy. Closing the window discards all of it, and your own Node.js, npm and
# pnpm (for other applications) are unaffected in every other window.
# This file is ASCII-only on purpose (Windows PowerShell 5.1 misreads UTF-8 without a BOM).

# (No Set-StrictMode here: dot-sourcing would leave it switched on in your window.)

# This script must never close the window it is dot-sourced into, so it never calls `exit`:
# on any problem it restores PATH, reports the problem and returns.
$dimtsRoot = Split-Path -Parent $PSScriptRoot
$dimtsConfigPath = Join-Path $dimtsRoot 'toolchain.json'
$dimtsOriginalPath = $env:PATH
$dimtsProblem = $null

# Remember the current value (or absence) of every setting this script may change, so a failed
# activation can put them back exactly.
$dimtsManaged = @('NPM_CONFIG_USERCONFIG', 'NPM_CONFIG_GLOBALCONFIG', 'NPM_CONFIG_CACHE', 'NPM_CONFIG_PREFIX', 'npm_config_store_dir', 'npm_config_cache_dir', 'PNPM_HOME', 'NO_UPDATE_NOTIFIER', 'DIMTS_TOOLCHAIN_ACTIVE')
$dimtsSaved = @{}
foreach ($dimtsName in $dimtsManaged) {
    $dimtsSaved[$dimtsName] = [Environment]::GetEnvironmentVariable($dimtsName, 'Process')
}

if (-not (Test-Path -LiteralPath $dimtsConfigPath)) {
    $dimtsProblem = 'toolchain.json not found at ' + $dimtsConfigPath
} else {
    $dimtsConfig = Get-Content -LiteralPath $dimtsConfigPath -Raw | ConvertFrom-Json
    $dimtsNodeVersion = [string]$dimtsConfig.node.version
    $dimtsPnpmVersion = [string]$dimtsConfig.pnpm.version

    $dimtsToolchain = Join-Path $dimtsRoot '.toolchain'
    $dimtsNodeDir = Join-Path $dimtsToolchain ('node-v' + $dimtsNodeVersion + '-win-x64')
    $dimtsNodeExe = Join-Path $dimtsNodeDir 'node.exe'
    $dimtsPnpmBin = Join-Path $dimtsToolchain 'pnpm\node_modules\.bin'
    $dimtsPnpmCmd = Join-Path $dimtsPnpmBin 'pnpm.cmd'

    if (-not (Test-Path -LiteralPath $dimtsNodeExe) -or -not (Test-Path -LiteralPath $dimtsPnpmCmd)) {
        $dimtsProblem = 'The isolated toolchain is not installed yet. Run .\scripts\setup-toolchain.ps1 first.'
    }
}

if (-not $dimtsProblem) {
    # PATH: remove any earlier copy of our two folders, then put them first (safe to run twice).
    $dimtsKeep = @()
    foreach ($dimtsEntry in ($dimtsOriginalPath -split ';')) {
        if ($dimtsEntry -and ($dimtsEntry.TrimEnd('\') -ne $dimtsNodeDir.TrimEnd('\')) -and ($dimtsEntry.TrimEnd('\') -ne $dimtsPnpmBin.TrimEnd('\'))) {
            $dimtsKeep += $dimtsEntry
        }
    }
    $env:PATH = $dimtsNodeDir + ';' + $dimtsPnpmBin + ';' + ($dimtsKeep -join ';')

    # Keep npm and pnpm state inside .toolchain\ and ignore the user-level npm configuration of
    # this computer (it may belong to other applications). Process-level only.
    $dimtsNpmConfig = Join-Path $dimtsToolchain 'npmrc'
    $env:NPM_CONFIG_USERCONFIG = $dimtsNpmConfig
    $env:NPM_CONFIG_GLOBALCONFIG = $dimtsNpmConfig
    $env:NPM_CONFIG_CACHE = Join-Path $dimtsToolchain 'npm-cache'
    $env:NPM_CONFIG_PREFIX = Join-Path $dimtsToolchain 'npm-global'
    $env:npm_config_store_dir = Join-Path $dimtsToolchain 'pnpm-store'
    $env:npm_config_cache_dir = Join-Path $dimtsToolchain 'pnpm-cache'
    $env:PNPM_HOME = Join-Path $dimtsToolchain 'pnpm-home'
    $env:NO_UPDATE_NOTIFIER = '1'
    $env:DIMTS_TOOLCHAIN_ACTIVE = '1'

    # Verify that the commands this window will now run are really the isolated ones.
    $dimtsNodeResolved = (Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1)
    $dimtsPnpmResolved = (Get-Command pnpm -ErrorAction SilentlyContinue | Select-Object -First 1)
    $dimtsNodePath = $null
    $dimtsPnpmPath = $null
    if ($dimtsNodeResolved) { $dimtsNodePath = [IO.Path]::GetFullPath($dimtsNodeResolved.Source) }
    if ($dimtsPnpmResolved) { $dimtsPnpmPath = [IO.Path]::GetFullPath($dimtsPnpmResolved.Source) }
    $dimtsToolchainFull = [IO.Path]::GetFullPath($dimtsToolchain).TrimEnd('\') + '\'

    if (-not $dimtsNodePath -or -not $dimtsNodePath.StartsWith($dimtsToolchainFull, [StringComparison]::OrdinalIgnoreCase)) {
        $dimtsProblem = 'node resolves to "' + $dimtsNodePath + '", not to the isolated copy in ' + $dimtsToolchainFull
    } elseif (-not $dimtsPnpmPath -or -not $dimtsPnpmPath.StartsWith($dimtsToolchainFull, [StringComparison]::OrdinalIgnoreCase)) {
        $dimtsProblem = 'pnpm resolves to "' + $dimtsPnpmPath + '", not to the isolated copy in ' + $dimtsToolchainFull
    } else {
        $dimtsNodeReported = (& node --version | Out-String).Trim()
        $dimtsPnpmReported = (& pnpm --version | Out-String).Trim()
        if ($dimtsNodeReported -ne ('v' + $dimtsNodeVersion)) {
            $dimtsProblem = 'node reports ' + $dimtsNodeReported + ', expected v' + $dimtsNodeVersion
        } elseif ($dimtsPnpmReported -ne $dimtsPnpmVersion) {
            $dimtsProblem = 'pnpm reports ' + $dimtsPnpmReported + ', expected ' + $dimtsPnpmVersion
        }
    }
}

if ($dimtsProblem) {
    # Undo everything this script touched in this process, then report.
    $env:PATH = $dimtsOriginalPath
    foreach ($dimtsName in $dimtsManaged) {
        [Environment]::SetEnvironmentVariable($dimtsName, $dimtsSaved[$dimtsName], 'Process')
    }
    Write-Host ('Toolchain NOT activated: ' + $dimtsProblem) -ForegroundColor Red
    Write-Host 'This window is unchanged.'
} else {
    Write-Host 'Dimts toolchain active in this window only.' -ForegroundColor Green
    Write-Host ('  node : ' + $dimtsNodePath + '  (' + $dimtsNodeReported + ')')
    Write-Host ('  pnpm : ' + $dimtsPnpmPath + '  (' + $dimtsPnpmReported + ')')
    Write-Host '  Closing this PowerShell window discards these settings. Other windows and your installed Node.js are unaffected.'
}
