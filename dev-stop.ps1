<# 
.SYNOPSIS
    Stop Ruang Tumbuh Hybrid Development Environment
.DESCRIPTION
    Stops all Docker services and any frontend processes (pnpm dev) started by scripts.
#>

param(
    [switch]$RemoveVolumes
)

$ErrorActionPreference = "Continue"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  RUANG TUMBUH - HYBRID DEV STOP" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Function to stop process tree
function Stop-ProcessTree {
    param([int]$ProcId)
    if (-not $ProcId -or $ProcId -eq 0) { return }
    try {
        $children = Get-CimInstance Win32_Process -Filter "ParentProcessId=$ProcId" | Select-Object -ExpandProperty ProcessId
        foreach ($child in $children) {
            Stop-ProcessTree $child
        }
        $proc = Get-Process -Id $ProcId -ErrorAction SilentlyContinue
        if ($proc) {
            Stop-Process -Id $ProcId -Force -ErrorAction SilentlyContinue
            Write-Host "  Stopped process $ProcId ($($proc.ProcessName))" -ForegroundColor Gray
        }
    } catch { }
}

# Stop frontend processes from PID files
$logDir = "$PSScriptRoot\.logs"
$pidFiles = @(
    "$logDir\frontend-3001.pid",
    "$logDir\frontend-3002.pid",
    "$logDir\admin-frontend-3001.pid",
    "$logDir\admin-frontend-3002.pid"
)

Write-Host "Stopping frontend processes..." -ForegroundColor Yellow
foreach ($pidFile in $pidFiles) {
    if (Test-Path $pidFile) {
        $pid = Get-Content $pidFile -Raw
        $pid = $pid.Trim()
        if ($pid -match "^\d+$") {
            Write-Host "  Stopping PID $pid..." -ForegroundColor Gray
            Stop-ProcessTree $pid
            Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
        }
    }
}

# Fallback: kill any node on common dev ports
$ports = @(3001, 3002, 3003)
foreach ($port in $ports) {
    try {
        $portProc = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess
        if ($portProc) {
            $procName = (Get-Process -Id $portProc -ErrorAction SilentlyContinue).ProcessName
            if ($procName -match "node|pnpm|next") {
                Write-Host "  Found $procName on port $port (PID: $portProc), stopping..." -ForegroundColor Yellow
                Stop-ProcessTree $portProc
            }
        }
    } catch { }
}

Write-Host "  [OK] Frontend processes stopped" -ForegroundColor Green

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
Write-Host "  HYBRID DEV STOPPED" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""