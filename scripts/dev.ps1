$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

Write-Host "=== Khoi dong ToeicPulse (AI Sidecar :8001, Backend :5000, Frontend :3000) ===" -ForegroundColor Cyan

$aiPython = Join-Path $Root "ai-service\.venv\Scripts\python.exe"
if (-not (Test-Path $aiPython)) {
    Write-Host "[!] Chua thay ai-service\.venv. Dang tao moi..." -ForegroundColor Yellow
    python -m venv (Join-Path $Root "ai-service\.venv")
    & (Join-Path $Root "ai-service\.venv\Scripts\pip.exe") install -r (Join-Path $Root "ai-service\requirements.txt")
}

$pAi = Start-Process -FilePath $aiPython -ArgumentList "-m uvicorn app.main:app --host 127.0.0.1 --port 8001" -WorkingDirectory (Join-Path $Root "ai-service") -PassThru
$pApi = Start-Process -FilePath "dotnet" -ArgumentList "run --project src/ToeicPulse.Api --no-launch-profile" -WorkingDirectory (Join-Path $Root "backend") -PassThru
$pWeb = Start-Process -FilePath "npm.cmd" -ArgumentList "run dev" -WorkingDirectory (Join-Path $Root "frontend") -PassThru

Write-Host "Da khoi dong cac tien trinh:" -ForegroundColor Green
Write-Host "  - AI Sidecar : http://localhost:8001/health (PID $($pAi.Id))"
Write-Host "  - Backend API: http://localhost:5000/health (PID $($pApi.Id))"
Write-Host "  - Frontend   : http://localhost:3000        (PID $($pWeb.Id))"
Write-Host ""
Write-Host "Tai khoan Demo : demo@toeicpulse.vn / ToeicPulse123!" -ForegroundColor Yellow
Write-Host "Tai khoan Admin: admin@toeicpulse.vn / AdminPulse123!" -ForegroundColor Yellow
Write-Host "Nhan Enter de dung toan bo dich vu..."

try {
    [void][System.Console]::ReadLine()
} finally {
    foreach ($p in @($pWeb, $pApi, $pAi)) {
        if ($p -and -not $p.HasExited) {
            Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
        }
    }
    Write-Host "Da dung tat ca dich vu ToeicPulse." -ForegroundColor Cyan
}
