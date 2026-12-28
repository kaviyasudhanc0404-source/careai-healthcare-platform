# Nalvia - start all services, each in its own window.
#   Frontend:   http://localhost:8080
#   Backend:    http://localhost:5086
#   ML service: http://localhost:5000

# The project folder, which holds the three services
$root = Split-Path (Split-Path $PSScriptRoot)

function Stop-ProcessOnPort {
    param([int]$Port)
    $procIds = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique
    if ($procIds) {
        Write-Host "Port $Port is busy - stopping the process using it..." -ForegroundColor Yellow
        Stop-Process -Id $procIds -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
    }
}

function Start-ServiceWindow {
    param([string]$Path, [string]$Command)
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Path'; $Command"
}

Write-Host "Starting Nalvia services..." -ForegroundColor Cyan
5086, 5000, 8080 | ForEach-Object { Stop-ProcessOnPort -Port $_ }

Write-Host "Backend    (port 5086)" -ForegroundColor Cyan
Start-ServiceWindow -Path "$root\careai_backend" -Command "npm run dev"
Start-Sleep -Seconds 5

Write-Host "ML service (port 5000)" -ForegroundColor Cyan
$python = if (Test-Path "$root\careai_ml\venv\Scripts\python.exe") { ".\venv\Scripts\python.exe" } else { "python" }
Start-ServiceWindow -Path "$root\careai_ml" -Command "& $python -m uvicorn main:app --port 5000"
Start-Sleep -Seconds 3

Write-Host "Frontend   (port 8080)" -ForegroundColor Cyan
Start-ServiceWindow -Path "$root\careai_frontend" -Command "npm run dev"

Write-Host ""
Write-Host "All services started:" -ForegroundColor Green
Write-Host "  Frontend:   http://localhost:8080"
Write-Host "  Backend:    http://localhost:5086"
Write-Host "  ML service: http://localhost:5000"
Write-Host "Stop them with $PSScriptRoot\stop-services.ps1"
