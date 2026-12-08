[CmdletBinding()]
param(
    [ValidateSet("x64", "Win32", "ARM64")]
    [string]$Architecture = "x64",

    [ValidateSet("Release", "Debug", "RelWithDebInfo", "MinSizeRel")]
    [string]$Configuration = "Release",

    [switch]$Clean,
    [switch]$NoPackage
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$slug = $Architecture.ToLowerInvariant()
$build = Join-Path $root "out/build/$slug"
$install = Join-Path $root "out/install/$slug"

# Fall back to Visual Studio's bundled CMake, or the directory named in NPPMR_CMAKE_DIR, when cmake is not on PATH.
# No fixed or world-writable location is searched, so a planted cmake.exe cannot be picked up.
if (-not (Get-Command cmake -ErrorAction SilentlyContinue)) {
    $candidates = @()
    if ($env:NPPMR_CMAKE_DIR) { $candidates += $env:NPPMR_CMAKE_DIR }
    $vswhere = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio/Installer/vswhere.exe"
    if (Test-Path $vswhere) {
        $vs = & $vswhere -latest -products * -property installationPath
        if ($vs) { $candidates += Join-Path $vs "Common7/IDE/CommonExtensions/Microsoft/CMake/CMake/bin" }
    }
    $found = $candidates | Where-Object { Test-Path (Join-Path $_ "cmake.exe") } | Select-Object -First 1
    if (-not $found) { throw "cmake was not found. Add it to PATH or set NPPMR_CMAKE_DIR to its bin directory." }
    $env:PATH = "$found;$env:PATH"
}

if ($Clean) {
    Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $build, $install
}

cmake -S $root -B $build -A $Architecture -DNPPMR_BUILD_TESTS=ON
if ($LASTEXITCODE -ne 0) { throw "CMake configure failed." }

cmake --build $build --config $Configuration --parallel
if ($LASTEXITCODE -ne 0) { throw "CMake build failed." }

if ($Architecture -ne "ARM64") {
    ctest --test-dir $build -C $Configuration --output-on-failure
    if ($LASTEXITCODE -ne 0) { throw "Tests failed." }
}

Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $install
cmake --install $build --config $Configuration --prefix $install
if ($LASTEXITCODE -ne 0) { throw "Install staging failed." }

if (-not $NoPackage) {
    Push-Location $build
    try {
        cpack -C $Configuration
        if ($LASTEXITCODE -ne 0) { throw "CPack failed." }
    }
    finally {
        Pop-Location
    }
}

Write-Host "Staged plugin: $install/NppMarkdownReader" -ForegroundColor Green
