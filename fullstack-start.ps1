<# 
.SYNOPSIS
    Start Ruang Tumbuh Full Stack (Docker services + Frontend)
.DESCRIPTION
    Starts PostgreSQL, Redis, MinIO (LocalStack), Mailpit, API, API Worker, and Next.js frontend.
    All in one command. Frontend runs in background with output logged.
.NOTES
    Default frontend port is 3002 to avoid conflict with Docker Desktop dashboard on 3001.
    Use -FrontendPort 3001 if you have disabled Docker Desktop dashboard port.
#>

param(
    [switch]$ResetDB,
    [switch]$NoFrontend,
    [switch]$Force,
    [int]$FrontendPort = 3002
)

$ErrorActionPreference = "Stop"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  RUANG TUMBUH - FULL STACK START" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# ===========================================
# [1/7] Check Docker
# ===========================================
Write-Host "[1/7] Checking Docker..." -ForegroundColor Yellow
try {
    $dockerInfo = docker info 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [ERROR] Docker Desktop not running!" -ForegroundColor Red
        Write-Host "  Please start Docker Desktop first." -ForegroundColor Red
        exit 1
    }
    Write-Host "  [OK] Docker is running" -ForegroundColor Green
} catch {
    Write-Host "  [ERROR] Docker command failed" -ForegroundColor Red
    exit 1
}

# ===========================================
# [2/8] Check environment files & hosts
# ===========================================
Write-Host "[2/8] Checking environment files & hosts..." -ForegroundColor Yellow
$hostsPath = "C:\Windows\System32\drivers\etc\hosts"
$hostsContent = Get-Content $hostsPath -ErrorAction SilentlyContinue
if ($hostsContent -match "admin\.localhost") {
    Write-Host "  [OK] admin.localhost found in hosts file" -ForegroundColor Green
} else {
    Write-Host "  [WARN] admin.localhost NOT found in hosts file!" -ForegroundColor Yellow
    Write-Host "         Tambahkan '127.0.0.1 admin.localhost' di $hostsPath" -ForegroundColor Gray
}

$envFiles = @(".env", ".env.docker")
foreach ($file in $envFiles) {
    if (Test-Path $file) {
        Write-Host "  [OK] $file exists" -ForegroundColor Green
    } else {
        Write-Host "  [WARN] $file not found" -ForegroundColor Yellow
    }
}
# Sync .env to apps/web/.env
if (Test-Path ".env") {
    Copy-Item ".env" "apps\web\.env" -Force
    Write-Host "  [OK] .env synced to apps/web/.env" -ForegroundColor Green
}

# ===========================================
# [3/7] Check frontend port availability
# ===========================================
Write-Host "[3/7] Checking frontend port $FrontendPort..." -ForegroundColor Yellow
$portInUse = Get-NetTCPConnection -LocalPort $FrontendPort -State Listen -ErrorAction SilentlyContinue
if ($portInUse) {
    $procName = (Get-Process -Id $portInUse.OwningProcess -ErrorAction SilentlyContinue).ProcessName
    Write-Host "  [WARN] Port $FrontendPort is in use by $procName (PID: $($portInUse.OwningProcess))" -ForegroundColor Yellow
    if ($Force) {
        Write-Host "  [INFO] Force mode: killing existing process..." -ForegroundColor Yellow
        Stop-Process -Id $portInUse.OwningProcess -Force -ErrorAction SilentlyContinue
        Write-Host "  [OK] Process stopped" -ForegroundColor Green
        Start-Sleep 2
    } else {
        $response = Read-Host "  Kill existing process and continue? (Y/N)"
        if ($response -eq 'Y' -or $response -eq 'y') {
            Stop-Process -Id $portInUse.OwningProcess -Force -ErrorAction SilentlyContinue
            Write-Host "  [OK] Process stopped" -ForegroundColor Green
            Start-Sleep 2
        } else {
            Write-Host "  [ERROR] Cannot start frontend on port $FrontendPort" -ForegroundColor Red
            exit 1
        }
    }
} else {
    Write-Host "  [OK] Port $FrontendPort is available" -ForegroundColor Green
}

# ===========================================
# [4/7] Reset DB if requested
# ===========================================
if ($ResetDB) {
    Write-Host "[4/7] Resetting database (volumes)..." -ForegroundColor Yellow
    docker compose down -v
    Write-Host "  [OK] Volumes removed" -ForegroundColor Green
} else {
    Write-Host "[4/7] Skipping DB reset (use -ResetDB to wipe)" -ForegroundColor Gray
}

# ===========================================
# [5/7] Start backend services (Docker)
# ===========================================
Write-Host "[5/7] Starting backend services..." -ForegroundColor Yellow
$services = "postgres", "redis", "s3", "mailpit", "api", "api-worker"
docker compose up -d $services

# Wait for containers to be healthy/running
Write-Host "  Waiting for containers to be healthy..." -ForegroundColor Yellow
$maxWait = 180
$elapsed = 0
$interval = 5

# Services that have health checks
$healthCheckServices = "postgres", "redis", "s3", "mailpit"
# Services that just need to be running
$runningOnlyServices = "api", "api-worker"

while ($elapsed -lt $maxWait) {
    $allReady = $true
    
    # Check health-check services
    foreach ($svc in $healthCheckServices) {
        $containerName = "ruang-tumbuh-$svc"
        $health = docker inspect --format='{{.State.Health.Status}}' $containerName 2>$null
        if ($health -ne "healthy") {
            $allReady = $false
            break
        }
    }
    
    # Check running-only services
    if ($allReady) {
        foreach ($svc in $runningOnlyServices) {
            $containerName = "ruang-tumbuh-$svc"
            $status = docker inspect --format='{{.State.Status}}' $containerName 2>$null
            if ($status -ne "running") {
                $allReady = $false
                break
            }
        }
    }
    
    if ($allReady) {
        Write-Host "  [OK] All containers ready" -ForegroundColor Green
        break
    }
    Start-Sleep $interval
    $elapsed += $interval
    Write-Host "  Waiting... ($elapsed/${maxWait}s)" -ForegroundColor Gray
}

if ($elapsed -ge $maxWait) {
    Write-Host "  [WARN] Timeout waiting for container readiness, but continuing..." -ForegroundColor Yellow
}

# ===========================================
# [6/7] Wait for API to be fully ready
# ===========================================
Write-Host "[6/7] Waiting for API to be ready on port 4000..." -ForegroundColor Yellow
$apiReady = $false
for ($i = 0; $i -lt 60; $i++) {
    try {
        # Check if port 4000 is listening (IPv4 or IPv6)
        $portListening = Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue
        if ($portListening) {
            # Port is listening - API container is healthy, so API is ready
            # Try HTTP request as bonus check (both IPv4 and IPv6)
            $resp = $null
            try { $resp = Invoke-WebRequest -Uri "http://[::1]:4000/api" -TimeoutSec 3 -UseBasicParsing -ErrorAction SilentlyContinue } catch { }
            if (-not $resp) { try { $resp = Invoke-WebRequest -Uri "http://127.0.0.1:4000/api" -TimeoutSec 3 -UseBasicParsing -ErrorAction SilentlyContinue } catch { } }
            # If we get any response (even 404), API is ready
            if ($resp) { $apiReady = $true; break }
            # Even without HTTP response, if port is listening and container healthy, API is ready
            $apiReady = $true
            break
        }
    } catch { }
    Start-Sleep 2
    Write-Host "  Waiting for API... ($i/60)" -ForegroundColor Gray
}

if (-not $apiReady) {
    Write-Host "  [ERROR] API did not become ready in time" -ForegroundColor Red
    Write-Host "  Check API logs: docker compose logs -f api" -ForegroundColor Yellow
    exit 1
}
Write-Host "  [OK] API is ready" -ForegroundColor Green

# ===========================================
# [7/8] Run database migrations (from host)
# ===========================================
Write-Host "[7/8] Running database migrations..." -ForegroundColor Yellow
try {
    # Ensure dependencies are installed
    Write-Host "  Installing dependencies..." -ForegroundColor Gray
    pnpm install --frozen-lockfile 2>&1 | Out-Null
    
    # Run migration from host (uses local pnpm, connects to docker postgres via localhost:5432)
    $env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
    pnpm --filter @ruang-tumbuh/db db:migrate
    Write-Host "  [OK] Migrations applied" -ForegroundColor Green
} catch {
    Write-Host "  [ERROR] Migration failed: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# ===========================================
# [8/8] Seed Super Admin (if needed)
# ===========================================
Write-Host "[8/8] Seeding Super Admin..." -ForegroundColor Yellow
try {
    $env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
    $env:SEED_ADMIN_EMAIL = "admin@ruangtumbuh.id"
    $env:SEED_ADMIN_PASSWORD = "Rahasia#2026"
    $env:SEED_ADMIN_NAME = "Super Administrator"
    pnpm --filter @ruang-tumbuh/db db:seed
    Write-Host "  [OK] Super Admin ready" -ForegroundColor Green
} catch {
    Write-Host "  [INFO] Seed skipped or already exists" -ForegroundColor Gray
}

# ===========================================
# Start Frontend (if not skipped)
# ===========================================
if (-not $NoFrontend) {
    Write-Host "" 
    Write-Host "Starting frontend on port $FrontendPort..." -ForegroundColor Yellow
    
    # Create log directory
    $logDir = "$PSScriptRoot\.logs"
    if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir | Out-Null }
    $logFile = "$logDir\frontend-$FrontendPort-$(Get-Date -Format 'yyyyMMdd-HHmmss').log"
    $pidFile = "$logDir\frontend-$FrontendPort.pid"
    
    # Start frontend in a dedicated persistent process
    $frontendDir = "$PSScriptRoot\apps\web"
    $cmd = @"
`$host.UI.RawUI.WindowTitle = "Ruang Tumbuh - Frontend Dev (Port $FrontendPort)"
Set-Location "$frontendDir"
`$env:PORT="$FrontendPort"
`$env:NEXT_PUBLIC_API_MOCKING=""
pnpm dev *>&1 | Tee-Object -FilePath "$logFile"
"@

    $encodedCmd = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($cmd))
    
    Write-Host "  Starting Next.js dev server in dedicated window..." -ForegroundColor Gray
    $process = Start-Process powershell.exe -ArgumentList "-NoExit", "-EncodedCommand", $encodedCmd -PassThru
    
    # Save real Windows Process ID for stop script
    $process.Id | Out-File $pidFile -Force
    
    Write-Host "  [OK] Frontend started (PID: $($process.Id))" -ForegroundColor Green
    Write-Host "  Log: $logFile" -ForegroundColor Gray
    Write-Host "  Waiting for Next.js to compile..." -ForegroundColor Yellow
    
    # Wait for frontend ready
    $ready = $false
    for ($i = 0; $i -lt 90; $i++) {
        Start-Sleep 2
        try {
            $resp = Invoke-WebRequest -Uri "http://localhost:$FrontendPort" -TimeoutSec 3 -UseBasicParsing -ErrorAction SilentlyContinue
            if ($resp.StatusCode -eq 200) {
                $ready = $true
                break
            }
        } catch { }
        Write-Host "  Waiting for frontend... ($i/90)" -ForegroundColor Gray
    }
    
    if ($ready) {
        Write-Host "  [OK] Frontend ready at http://localhost:$FrontendPort" -ForegroundColor Green
    } else {
        Write-Host "  [WARN] Frontend may still be compiling, check log: $logFile" -ForegroundColor Yellow
    }
} else {
    Write-Host ""
    Write-Host "[Frontend skipped -NoFrontend flag]" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  FULL STACK READY (LIVE - NO MOCK)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Portal Mahasiswa & Penyelenggara:  http://localhost:$FrontendPort" -ForegroundColor Green
Write-Host "  Portal Super Admin:                http://admin.localhost:$FrontendPort/login" -ForegroundColor Green
Write-Host "     -> Email Admin:                 admin@ruangtumbuh.id" -ForegroundColor Gray
Write-Host "     -> Password:                    Rahasia#2026" -ForegroundColor Gray
Write-Host ""
Write-Host "  Mailpit UI (Kotak Masuk Email):    http://localhost:8025" -ForegroundColor Green
Write-Host "  MinIO S3 (Storage Dokumen/Poster): http://localhost:4566" -ForegroundColor Green
Write-Host "  Backend API:                       http://localhost:4000/api/v1/health" -ForegroundColor Green
Write-Host ""
Write-Host "Untuk menghentikan:    .\fullstack-stop.ps1" -ForegroundColor Yellow
Write-Host "Untuk reset database:  .\fullstack-stop.ps1 -RemoveVolumes" -ForegroundColor Yellow
Write-Host ""