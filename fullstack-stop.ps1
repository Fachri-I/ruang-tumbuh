<# 
.SYNOPSIS
    Stop Ruang Tumbuh Full Stack (Docker services + Frontend)
.DESCRIPTION
    Stops Next.js frontend (by PID) and all Docker services.
    Optionally removes volumes (database data).
#>

param(
    [switch]$RemoveVolumes,
    [string]$FrontendPort = "3002"
)

$ErrorActionPreference = "Continue"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  RUANG TUMBUH - FULL STACK STOP" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Stop frontend by PID file
$logDir = "$PSScriptRoot\.logs"
$pidFile = "$logDir\frontend-$FrontendPort.pid"
$adminPidFile = "$logDir\admin-frontend-$FrontendPort.pid"

# Function to stop process tree
function Stop-ProcessTree {
    param([int]$ProcId)
    if (-not $ProcId -or $ProcId -eq 0) { return }
    try {
        # Get all child processes recursively
        $children = Get-CimInstance Win32_Process -Filter "ParentProcessId=$ProcId" | Select-Object -ExpandProperty ProcessId
        foreach ($child in $children) {
            Stop-ProcessTree $child
        }
        # Stop the process itself
        $proc = Get-Process -Id $ProcId -ErrorAction SilentlyContinue
        if ($proc) {
            Stop-Process -Id $ProcId -Force -ErrorAction SilentlyContinue
            Write-Host "  Stopped process $ProcId ($($proc.ProcessName))" -ForegroundColor Gray
        }
    } catch { }
}

# Stop regular frontend
if (Test-Path $pidFile) {
    $frontendPid = Get-Content $pidFile -Raw
    $frontendPid = $frontendPid.Trim()
    if ($frontendPid -match "^\d+$") {
        Write-Host "[1/3] Stopping frontend (PID: $frontendPid)..." -ForegroundColor Yellow
        Stop-ProcessTree $frontendPid
        Write-Host "  [OK] Frontend stopped" -ForegroundColor Green
        Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
    }
} else {
    Write-Host "[1/3] No frontend PID file found" -ForegroundColor Gray
}

# Stop admin frontend if exists
if (Test-Path $adminPidFile) {
    $adminPid = Get-Content $adminPidFile -Raw
    $adminPid = $adminPid.Trim()
    if ($adminPid -match "^\d+$") {
        Write-Host "[2/3] Stopping admin frontend (PID: $adminPid)..." -ForegroundColor Yellow
        Stop-ProcessTree $adminPid
        Write-Host "  [OK] Admin frontend stopped" -ForegroundColor Green
        Remove-Item $adminPidFile -Force -ErrorAction SilentlyContinue
    }
}

# Fallback: kill any node on the ports
Write-Host "[3/3] Checking for remaining processes on ports..." -ForegroundColor Yellow
$ports = @($FrontendPort, 3001, 3002)
foreach ($port in $ports) {
    try {
        $portProc = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess
        if ($portProc) {
            $procName = (Get-Process -Id $portProc -ErrorAction SilentlyContinue).ProcessName
            if ($procName -match "node|pnpm|next") {
                Write-Host "  Found $procName on port $port (PID: $portProc), stopping..." -ForegroundColor Yellow
                Stop-ProcessTree $portProc
                Write-Host "  [OK] Stopped" -ForegroundColor Green
            }
        }
    } catch { }
}

# Stop Docker services
Write-Host ""
Write-Host "Stopping Docker services..." -ForegroundColor Yellow

if ($RemoveVolumes) {
    Write-Host "[WARNING] This will DELETE all database data!" -ForegroundColor Red
    $confirm = Read-Host "Type 'YES' to confirm"
    if ($confirm -ne "YES") {
        Write-Host "Cancelled." -ForegroundColor Yellow
        exit 0
    }
    docker compose down -v
    Write-Host "[OK] All containers stopped, volumes removed" -ForegroundColor Green
} else {
    docker compose down
    Write-Host "[OK] All containers stopped (volumes preserved)" -ForegroundColor Green
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  FULL STACK STOPPED" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""