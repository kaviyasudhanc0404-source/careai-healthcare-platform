<#
  CareAI - copy the OLD local MongoDB data (careai database) to MongoDB Atlas.

  Why this is needed:
    MongoDB Server was uninstalled from this PC (no mongod.exe, no Windows service),
    so Compass shows "connect ECONNREFUSED 127.0.0.1:27017". The data files are still in
    C:\Program Files\MongoDB\Server\8.0\data  (MongoDB 8.0.12, shut down cleanly).

  What this script does (your original data folder is NEVER modified):
    1. Copies the data folder to a temporary work folder
    2. Starts a temporary MongoDB 8.0.12 (portable ZIP, no install, no admin) on port 27018
    3. mongodump  the 'careai' database
    4. mongorestore it into the Atlas cluster from MONGO_URI in careai_backend\.env
    5. Compares document counts (local vs Atlas) for every collection
    6. Stops the temporary MongoDB

  Run from the project root (D:\MINI_PROJECT):
    powershell -ExecutionPolicy Bypass -File .\scripts\migrate-local-mongo-to-atlas.ps1
#>
param(
  [string]$DataDir = 'C:\Program Files\MongoDB\Server\8.0\data',
  [string]$WorkDir = (Join-Path $env:TEMP 'careai-mongo-migration'),
  [string]$Database = 'careai',
  [int]$Port = 27018,
  # Use -Drop to replace collections that already exist in Atlas (re-run after a partial restore)
  [switch]$Drop
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$backendEnv = Join-Path $root 'careai_backend\.env'

function Write-Step($text) { Write-Host "`n=== $text ===" -ForegroundColor Cyan }

# ---------- Target Atlas URI ----------
$line = Get-Content $backendEnv | Where-Object { $_ -match '^\s*MONGO_URI\s*=' } | Select-Object -First 1
if (-not $line) { throw "MONGO_URI not found in $backendEnv" }
$atlasUri = ($line -split '=', 2)[1].Trim().Trim('"').Trim("'")
if ($atlasUri -match 'localhost|127\.0\.0\.1') { throw 'MONGO_URI must point to MongoDB Atlas, not localhost' }
Write-Host "Target: Atlas cluster $(([uri]($atlasUri -replace '^mongodb\+srv','https')).Host)"

# ---------- Tools (portable ZIPs from fastdl.mongodb.org) ----------
New-Item -ItemType Directory -Force $WorkDir | Out-Null
$serverZip = Join-Path $WorkDir 'server.zip'
$toolsZip = Join-Path $WorkDir 'tools.zip'
$mongod = Join-Path $WorkDir 'server\mongodb-win32-x86_64-windows-8.0.12\bin\mongod.exe'
$mongodump = Join-Path $WorkDir 'tools\mongodb-database-tools-windows-x86_64-100.10.0\bin\mongodump.exe'
$mongorestore = Join-Path $WorkDir 'tools\mongodb-database-tools-windows-x86_64-100.10.0\bin\mongorestore.exe'

if (-not (Test-Path $mongod)) {
  Write-Step 'Downloading MongoDB Server 8.0.12 (portable ZIP, ~750 MB)'
  $ProgressPreference = 'SilentlyContinue'
  Invoke-WebRequest 'https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-8.0.12.zip' -OutFile $serverZip
  Expand-Archive $serverZip (Join-Path $WorkDir 'server') -Force
}
if (-not (Test-Path $mongodump)) {
  Write-Step 'Downloading MongoDB Database Tools 100.10.0'
  $ProgressPreference = 'SilentlyContinue'
  Invoke-WebRequest 'https://fastdl.mongodb.org/tools/db/mongodb-database-tools-windows-x86_64-100.10.0.zip' -OutFile $toolsZip
  Expand-Archive $toolsZip (Join-Path $WorkDir 'tools') -Force
}

# ---------- Copy data (original stays untouched) ----------
$dataCopy = Join-Path $WorkDir 'data-copy'
if (-not (Test-Path (Join-Path $dataCopy 'WiredTiger'))) {
  Write-Step "Copying data folder to $dataCopy"
  New-Item -ItemType Directory -Force $dataCopy | Out-Null
  robocopy $DataDir $dataCopy /E /NFL /NDL /NJH /NJS /NP /R:1 /W:1 | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy failed with exit code $LASTEXITCODE" }
}
Remove-Item (Join-Path $dataCopy 'mongod.lock') -ErrorAction SilentlyContinue

# ---------- Start temporary mongod ----------
Write-Step "Starting temporary MongoDB on 127.0.0.1:$Port"
$log = Join-Path $WorkDir 'mongod-temp.log'
$proc = Start-Process -FilePath $mongod -PassThru -WindowStyle Hidden -ArgumentList @(
  '--dbpath', "`"$dataCopy`"", '--port', $Port, '--bind_ip', '127.0.0.1', '--logpath', "`"$log`""
)

try {
  $ready = $false
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 1
    if ($proc.HasExited) { throw "mongod exited early - see $log" }
    $tcp = New-Object Net.Sockets.TcpClient
    try { $tcp.Connect('127.0.0.1', $Port); $ready = $true } catch {} finally { $tcp.Close() }
    if ($ready) { break }
  }
  if (-not $ready) { throw "mongod did not start in 60s - see $log" }
  Write-Host 'Temporary MongoDB is running.'

  # ---------- Dump ----------
  $dumpDir = Join-Path $WorkDir 'dump'
  if (Test-Path $dumpDir) { Remove-Item $dumpDir -Recurse -Force }
  Write-Step "mongodump database '$Database'"
  & $mongodump --uri "mongodb://127.0.0.1:$Port" --db $Database --out $dumpDir
  if ($LASTEXITCODE -ne 0) { throw 'mongodump failed' }

  # ---------- Restore to Atlas ----------
  Write-Step 'mongorestore into MongoDB Atlas'
  # mongorestore must get the URI WITHOUT a database path, otherwise it skips the dump folder
  $restoreUri = $atlasUri -replace '^(mongodb(\+srv)?://[^/?]+)/[^?]*', '$1/'
  $restoreArgs = @('--uri', $restoreUri, '--nsInclude', "$Database.*", $dumpDir)
  if ($Drop) { $restoreArgs = @('--drop') + $restoreArgs }
  & $mongorestore @restoreArgs
  if ($LASTEXITCODE -ne 0) { throw 'mongorestore failed' }

  # ---------- Verify counts ----------
  Write-Step 'Verifying document counts (local vs Atlas)'
  $python = Join-Path $root 'careai_ml\venv\Scripts\python.exe'
  $verify = @"
import sys
from pymongo import MongoClient
local = MongoClient('mongodb://127.0.0.1:$Port')['$Database']
atlas = MongoClient(sys.argv[1])['$Database']
ok = True
for name in sorted(local.list_collection_names()):
    a, b = local[name].count_documents({}), atlas[name].count_documents({})
    flag = 'OK ' if a == b else 'DIFF'
    ok &= a == b
    print(f'  [{flag}] {name:<32} local={a:<7} atlas={b}')
print('ALL COLLECTIONS MATCH' if ok else 'SOME COUNTS DIFFER - check the output above')
"@
  & $python -c $verify $atlasUri
}
finally {
  Write-Step 'Stopping temporary MongoDB'
  if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
  Write-Host "Done. Work folder (safe to delete later): $WorkDir"
}
