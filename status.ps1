$ErrorActionPreference = 'Stop'
$pidFile = Join-Path $PSScriptRoot ".horalo.pid"
$port = if ($env:PORT) { $env:PORT } else { "3456" }
$url = "http://127.0.0.1:$port"

if (Test-Path $pidFile) {
    $targetPid = Get-Content $pidFile -ErrorAction SilentlyContinue
    $proc = if ($targetPid) { Get-Process -Id $targetPid -ErrorAction SilentlyContinue } else { $null }
    if ($proc) {
        try {
            $health = Invoke-RestMethod -Uri "$url/api/health" -TimeoutSec 3
            Write-Host "STATUS: RUNNING (PID $targetPid)" -ForegroundColor Green
            Write-Host "URL: $url/dashboard"
            Write-Host "DB DRIVER: $($health.dbDriver)"
            Write-Host "LOGIN REQUIRED: $($health.loginRequired)"
            exit 0
        } catch {
            Write-Host "STATUS: PROCESS RUNNING (PID $targetPid) BUT HEALTH CHECK FAILED" -ForegroundColor Yellow
            exit 1
        }
    }
}
Write-Host "STATUS: STOPPED" -ForegroundColor Yellow
Write-Host "EXPECTED URL: $url/dashboard"
exit 1
