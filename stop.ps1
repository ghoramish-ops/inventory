$ErrorActionPreference = 'Stop'
$pidFile = Join-Path $PSScriptRoot ".horalo.pid"

if (-not (Test-Path $pidFile)) {
    Write-Host "[horalo-clone] No PID file found. Server does not appear to be running." -ForegroundColor Yellow
    exit 0
}

$targetPid = Get-Content $pidFile -ErrorAction SilentlyContinue
if ($targetPid) {
    $proc = Get-Process -Id $targetPid -ErrorAction SilentlyContinue
    if ($proc) {
        Stop-Process -Id $targetPid -Force
        Write-Host "[horalo-clone] Stopped project server (PID $targetPid)." -ForegroundColor Green
    } else {
        Write-Host "[horalo-clone] Process $targetPid was already stopped."
    }
}
Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
