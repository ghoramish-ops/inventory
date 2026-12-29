$ErrorActionPreference = 'Stop'
$pidFile = Join-Path $PSScriptRoot ".horalo.pid"
$port = if ($env:PORT) { $env:PORT } else { "3456" }
$url = "http://127.0.0.1:$port"

if (Test-Path $pidFile) {
    $existingPid = Get-Content $pidFile -ErrorAction SilentlyContinue
    if ($existingPid) {
        $proc = Get-Process -Id $existingPid -ErrorAction SilentlyContinue
        if ($proc) {
            Write-Host "[horalo-clone] Already running (PID $existingPid) at $url/dashboard" -ForegroundColor Yellow
            exit 0
        }
    }
    Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
}

if (-not (Test-Path "logs")) {
    New-Item -ItemType Directory -Path "logs" | Out-Null
}

Write-Host "[horalo-clone] Starting server at $url/dashboard ..." -ForegroundColor Cyan
$proc = Start-Process -FilePath "node" -ArgumentList "server.js" -WorkingDirectory $PSScriptRoot -RedirectStandardOutput "logs/server.log" -RedirectStandardError "logs/server-error.log" -PassThru
$proc.Id | Out-File -FilePath $pidFile -Encoding ascii

Start-Sleep -Seconds 2
try {
    $resp = Invoke-RestMethod -Uri "$url/api/health" -TimeoutSec 5
    Write-Host "[horalo-clone] Running (PID $($proc.Id)) - Status: $($resp.status) - Login required: $($resp.loginRequired)" -ForegroundColor Green
    Write-Host "Open: $url/dashboard"
} catch {
    throw "Server started (PID $($proc.Id)) but failed health check at $url/api/health"
}
