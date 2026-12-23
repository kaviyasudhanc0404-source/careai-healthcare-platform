# CareAI - stop all services by freeing their ports.

$services = [ordered]@{ 5086 = "Backend"; 5000 = "ML service"; 8080 = "Frontend" }

foreach ($port in $services.Keys) {
    $name = $services[$port]
    $procIds = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique
    if ($procIds) {
        Stop-Process -Id $procIds -Force -ErrorAction SilentlyContinue
        Write-Host "Stopped $name (port $port)" -ForegroundColor Green
    } else {
        Write-Host "$name not running (port $port)" -ForegroundColor Gray
    }
}
