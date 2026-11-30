<# 
.SYNOPSIS
    Ruang Tumbuh Development Helper
.DESCRIPTION
    Unified commands for hybrid development workflow
#>

param(
    [Parameter(Mandatory=$true, Position=0)]
    [ValidateSet("up", "down", "restart", "logs", "db:reset", "db:migrate", "db:seed", "shell:api", "shell:db", "shell:redis", "status")]
    [string]$Command,

    [string[]]$Args
)

function Show-Help {
    Write-Host "Ruang Tumbuh Dev Helper" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Usage: .\dev.ps1 <command> [args]" -ForegroundColor White
    Write-Host ""
    Write-Host "Commands:" -ForegroundColor Yellow
    Write-Host "  up              Start backend services (Docker)" -ForegroundColor Green
    Write-Host "  down            Stop backend services" -ForegroundColor Green
    Write-Host "  restart         Restart backend services" -ForegroundColor Green
    Write-Host "  logs [service]  Show logs (default: api)" -ForegroundColor Green
    Write-Host "  db:reset        Reset database (migrate + seed)" -ForegroundColor Green
    Write-Host "  db:migrate      Run migrations only" -ForegroundColor Green
    Write-Host "  db:seed         Seed demo data only" -ForegroundColor Green
    Write-Host "  shell:api       Open shell in API container" -ForegroundColor Green
    Write-Host "  shell:db        Open psql in Postgres" -ForegroundColor Green
    Write-Host "  shell:redis     Open redis-cli" -ForegroundColor Green
    Write-Host "  status          Show container status" -ForegroundColor Green
    Write-Host ""
    Write-Host "Full startup (backend + frontend):" -ForegroundColor Yellow
    Write-Host "  .\dev-start.ps1" -ForegroundColor White
    Write-Host ""
    Write-Host "Full shutdown:" -ForegroundColor Yellow
    Write-Host "  .\dev-stop.ps1" -ForegroundColor White
}

switch ($Command) {
    "up" {
        .\dev-start.ps1 -NoFrontend
    }
    "down" {
        .\dev-stop.ps1 @Args
    }
    "restart" {
        docker compose restart postgres redis s3 mailpit api api-worker
        Write-Host "[OK] Services restarted" -ForegroundColor Green
    }
    "logs" {
        $service = if ($Args.Count -gt 0) { $Args[0] } else { "api" }
        docker compose logs -f $service
    }
    "db:reset" {
        docker compose exec api pnpm --filter @ruang-tumbuh/db db:migrate
        docker compose exec api pnpm --filter @ruang-tumbuh/db db:seed
    }
    "db:migrate" {
        docker compose exec api pnpm --filter @ruang-tumbuh/db db:migrate
    }
    "db:seed" {
        docker compose exec api pnpm --filter @ruang-tumbuh/db db:seed
    }
    "shell:api" {
        docker compose exec api sh
    }
    "shell:db" {
        docker compose exec postgres psql -U postgres -d ruang_tumbuh
    }
    "shell:redis" {
        docker compose exec redis redis-cli
    }
    "status" {
        docker compose ps
    }
    default {
        Show-Help
    }
}