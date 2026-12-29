$ErrorActionPreference = 'Stop'
Write-Host "[horalo-clone] Running pre-push validation..." -ForegroundColor Cyan

& npm.cmd test
if ($LASTEXITCODE -ne 0) {
    throw "Smoke tests failed. Aborting deploy/push."
}

$status = & git status --porcelain
if ($status) {
    & git add .
    & git commit -m "chore: update horalo-clone"
    if ($LASTEXITCODE -ne 0) {
        throw "git commit failed."
    }
}

Write-Host "[horalo-clone] Pushing to origin main..."
& git push origin main
if ($LASTEXITCODE -ne 0) {
    throw "git push failed."
}

Write-Host "[horalo-clone] Push complete." -ForegroundColor Green
