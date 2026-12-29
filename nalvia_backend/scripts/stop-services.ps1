# Nalvia - stop all services by freeing their ports.

$services = [ordered]@{ 5086 = "Backend"; 5000 = "ML service"; 8080 = "Frontend" }

foreach ($service in $services.GetEnumerator()) {
    $port = $service.Key
    $name = $service.Value
    $procIds = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique
    if ($procIds) {
        Stop-Process -Id $procIds -Force -ErrorAction SilentlyContinue
        Write-Host "Stopped $name (port $port)" -ForegroundColor Green
    } else {
        Write-Host "$name not running (port $port)" -ForegroundColor Gray
    }
}
