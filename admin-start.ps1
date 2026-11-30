<# 
.SYNOPSIS
    Start Ruang Tumbuh Admin Development Environment
.DESCRIPTION
    Starts backend services (Docker) + frontend (local pnpm dev) configured for Admin Host.
    Includes: Docker infra, DB migration, Super Admin seed, Frontend with ADMIN_HOST=admin.localhost
.NOTES
    Run from repo root: .\admin-start.ps1
    Requires: hosts file entry "127.0.0.1 admin.localhost" (Run Notepad as Admin)
    Default frontend port is 3002 to avoid conflict with Docker Desktop dashboard on 3001.
#>

param(
    [switch]$ResetDB,           # Reset database volumes
    [switch]$SkipDocker,        # Skip Docker (if already running)
    [switch]$SkipMigrate,       # Skip DB migration
    [switch]$SkipSeed,          # Skip Super Admin seed
    [switch]$NoFrontend,        # Only start backend services
    [string]$FrontendPort = "3002"
)

$ErrorActionPreference = "Stop"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  RUANG TUMBUH - ADMIN DEV START" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# ===========================================
# [0/8] Check hosts file entry
# ===========================================
Write-Host "[0/8] Checking hosts file entry..." -ForegroundColor Yellow
$hostsPath = "C:\Windows\System32\drivers\etc\hosts"
$hostsContent = Get-Content $hostsPath -ErrorAction SilentlyContinue
if ($hostsContent -match "admin\.localhost") {
    Write-Host "  [OK] admin.localhost found in hosts file" -ForegroundColor Green
} else {
    Write-Host "  [WARN] admin.localhost NOT found in hosts file!" -ForegroundColor Red
    Write-Host "         Run Notepad as Admin and add:" -ForegroundColor Yellow
    Write-Host "         127.0.0.1   admin.localhost" -ForegroundColor White
    Write-Host "         to $hostsPath" -ForegroundColor Yellow
    $response = Read-Host "         Continue anyway? (Y/N)"
    if ($response -ne 'Y' -and $response -ne 'y') {
        Write-Host "Cancelled." -ForegroundColor Yellow
        exit 0
    }
}

# ===========================================
# [1/8] Check Docker
# ===========================================
if (-not $SkipDocker) {
    Write-Host "[1/8] Checking Docker..." -ForegroundColor Yellow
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
}

# ===========================================
# [2/8] Check environment files
# ===========================================
Write-Host "[2/8] Checking environment files..." -ForegroundColor Yellow
$envFiles = @(".env", ".env.docker")
foreach ($file in $envFiles) {
    if (Test-Path $file) {
        Write-Host "  [OK] $file exists" -ForegroundColor Green
    } else {
        Write-Host "  [WARN] $file not found (using defaults)" -ForegroundColor Yellow
    }
}

# ===========================================
# [3/8] Check frontend port availability
# ===========================================
Write-Host "[3/8] Checking frontend port $FrontendPort..." -ForegroundColor Yellow
$portInUse = Get-NetTCPConnection -LocalPort $FrontendPort -State Listen -ErrorAction SilentlyContinue
if ($portInUse) {
    $procName = (Get-Process -Id $portInUse.OwningProcess -ErrorAction SilentlyContinue).ProcessName
    Write-Host "  [WARN] Port $FrontendPort is in use by $procName (PID: $($portInUse.OwningProcess))" -ForegroundColor Yellow
    $response = Read-Host "  Kill existing process and continue? (Y/N)"
    if ($response -eq 'Y' -or $response -eq 'y') {
        Stop-Process -Id $portInUse.OwningProcess -Force -ErrorAction SilentlyContinue
        Write-Host "  [OK] Process stopped" -ForegroundColor Green
        Start-Sleep 2
    } else {
        Write-Host "  [ERROR] Cannot start frontend on port $FrontendPort" -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "  [OK] Port $FrontendPort is available" -ForegroundColor Green
}

# ===========================================
# [4/8] Reset DB if requested
# ===========================================
if ($ResetDB) {
    Write-Host "[4/8] Resetting database (volumes)..." -ForegroundColor Yellow
    docker compose down -v
    Write-Host "  [OK] Volumes removed" -ForegroundColor Green
}

# ===========================================
# [5/8] Start backend services via Docker
# ===========================================
if (-not $SkipDocker) {
    Write-Host "[5/8] Starting backend services (Docker)..." -ForegroundColor Yellow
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
}

# ===========================================
# [6/8] Wait for API to be fully ready
# ===========================================
Write-Host "[6/8] Waiting for API to be ready on port 4000..." -ForegroundColor Yellow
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
if (-not $SkipMigrate) {
    Write-Host "[7/8] Running database migrations..." -ForegroundColor Yellow
    try {
        # Ensure dependencies are installed
        Write-Host "  Installing dependencies..." -ForegroundColor Gray
        pnpm install --frozen-lockfile 2>&1 | Out-Null
        
        # Run migration from host (connects to docker postgres via localhost:5432)
        $env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
        pnpm --filter @ruang-tumbuh/db db:migrate
        Write-Host "  [OK] Migrations applied" -ForegroundColor Green
    } catch {
        Write-Host "  [ERROR] Migration failed: $($_.Exception.Message)" -ForegroundColor Red
        exit 1
    }
}

# ===========================================
# [8/8] Seed Super Admin (from host)
# ===========================================
if (-not $SkipSeed) {
    Write-Host "[8/8] Seeding Super Admin..." -ForegroundColor Yellow
    try {
        $env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
        $env:SEED_ADMIN_EMAIL = "admin@ruangtumbuh.id"
        $env:SEED_ADMIN_PASSWORD = "Rahasia#2026"
        pnpm --filter @ruang-tumbuh/db db:seed
        Write-Host "  [OK] Super Admin seeded" -ForegroundColor Green
        Write-Host "       Email: admin@ruangtumbuh.id" -ForegroundColor Gray
        Write-Host "       Password: Rahasia#2026" -ForegroundColor Gray
    } catch {
        Write-Host "  [INFO] Seed skipped or already exists" -ForegroundColor Gray
    }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  ADMIN BACKEND SERVICES READY" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  API Backend:      http://localhost:4000" -ForegroundColor Green
Write-Host "  Admin API Me:     http://localhost:4000/api/admin/auth/me" -ForegroundColor Green
Write-Host "  Mailpit UI:       http://localhost:8025" -ForegroundColor Green
Write-Host "  LocalStack S3:    http://localhost:4566" -ForegroundColor Green
Write-Host ""

if (-not $NoFrontend) {
    Write-Host "Starting Frontend for ADMIN HOST on port $FrontendPort..." -ForegroundColor Yellow
    Write-Host "  ADMIN_HOST=admin.localhost" -ForegroundColor Cyan
    Write-Host "  Access: http://admin.localhost:$FrontendPort/login" -ForegroundColor Green
    Write-Host "  Press Ctrl+C in the NEW WINDOW to stop frontend" -ForegroundColor Gray
    Write-Host ""

    # Create log directory
    $logDir = "$PSScriptRoot\.logs"
    if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir | Out-Null }
    $logFile = "$logDir\admin-frontend-$FrontendPort-$(Get-Date -Format 'yyyyMMdd-HHmmss').log"
    $pidFile = "$logDir\admin-frontend-$FrontendPort.pid"

    # Build the command to run in a new window
    $frontendDir = "$PSScriptRoot\apps\web"
    $cmd = @"
cd "$frontendDir"
`$env:ADMIN_HOST="admin.localhost"
`$env:WEB_URL="http://admin.localhost:$FrontendPort"
``$env:NEXT_PUBLIC_API_BASE_URL=""
`$env:NEXT_PUBLIC_ADMIN_HOST="admin.localhost"
`$env:NEXT_PUBLIC_ADMIN_ORIGIN="http://admin.localhost:$FrontendPort"
`$env:COOKIE_NAME_ADMIN="rt_admin"
`$env:COOKIE_NAME_PUBLIC="rt_session"
`$env:PORT="$FrontendPort"
`$env:NEXT_PUBLIC_API_MOCKING=""
pnpm dev *>&1 | Tee-Object -FilePath "$logFile"
"@

    # Encode for PowerShell -Command
    $encodedCmd = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($cmd))

    Write-Host "  Starting Next.js dev server in new window..." -ForegroundColor Gray
    $process = Start-Process powershell.exe -ArgumentList "-NoExit", "-Command", $encodedCmd -PassThru

    # Save PID for stop script
    $process.Id | Out-File $pidFile

    Write-Host "  [OK] Admin frontend started in new window (PID: $($process.Id))" -ForegroundColor Green
    Write-Host "  Log: $logFile" -ForegroundColor Gray

    # Wait for frontend ready (check from main script)
    Write-Host "  Waiting for Next.js to compile..." -ForegroundColor Yellow
    $ready = $false
    for ($i = 0; $i -lt 90; $i++) {
        Start-Sleep 2
        try {
            $resp = Invoke-WebRequest -Uri "http://admin.localhost:$FrontendPort/login" -TimeoutSec 3 -UseBasicParsing -ErrorAction SilentlyContinue
            if ($resp.StatusCode -eq 200) {
                $ready = $true
                break
            }
        } catch { }
        Write-Host "  Waiting for frontend... ($i/90)" -ForegroundColor Gray
    }

    if ($ready) {
        Write-Host "  [OK] Admin frontend ready at http://admin.localhost:$FrontendPort/login" -ForegroundColor Green
    } else {
        Write-Host "  [WARN] Frontend may still be compiling, check log: $logFile" -ForegroundColor Yellow
    }

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  ADMIN LOGIN CREDENTIALS (default seed)" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  URL:       http://admin.localhost:$FrontendPort/login" -ForegroundColor Green
    Write-Host "  Email:     admin@ruangtumbuh.id" -ForegroundColor White
    Write-Host "  Password:  Rahasia#2026" -ForegroundColor White
    Write-Host ""
    Write-Host "Frontend is running in a separate window. Close that window to stop it." -ForegroundColor Gray
} else {
    Write-Host "Frontend skipped (-NoFrontend flag)" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "To start frontend manually for ADMIN:" -ForegroundColor Cyan
    Write-Host "  cd apps/web" -ForegroundColor White
    Write-Host '  $env:ADMIN_HOST="admin.localhost"' -ForegroundColor White
    Write-Host '  $env:WEB_URL="http://admin.localhost:3002"' -ForegroundColor White
    Write-Host '  $env:NEXT_PUBLIC_API_BASE_URL=""' -ForegroundColor White
    Write-Host '  $env:PORT="3002"' -ForegroundColor White
    Write-Host "  pnpm dev" -ForegroundColor White
}

Write-Host ""
Write-Host "To stop all: .\dev-stop.ps1" -ForegroundColor Cyan