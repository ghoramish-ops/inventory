$ErrorActionPreference = 'Stop'
Write-Host "[horalo-clone] Building and validating project..." -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js 22.5+ or 24 is required but was not found on PATH."
}
$nodeVer = (& node -v)
Write-Host "Node version: $nodeVer"

if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Created .env from .env.example"
}

Write-Host "Installing npm dependencies..."
& npm.cmd install
if ($LASTEXITCODE -ne 0) {
    throw "npm.cmd install failed with exit code $LASTEXITCODE"
}

Write-Host "Seeding SQLite database..."
& node "src/database/seed.js"
if ($LASTEXITCODE -ne 0) {
    throw "Database seed failed with exit code $LASTEXITCODE"
}

Write-Host "[horalo-clone] Build complete." -ForegroundColor Green
