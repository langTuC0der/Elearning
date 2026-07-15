# Run Supabase SQL verification suites against local Docker Postgres.
# Prerequisites: Docker Desktop running; from repo root.

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

function Assert-Docker {
  docker info 1>$null 2>$null
  if ($LASTEXITCODE -ne 0) {
    throw "Docker daemon is not running. Start Docker Desktop and retry."
  }
}

Write-Host "==> Checking Docker..."
Assert-Docker

Write-Host "==> supabase start (idempotent)..."
npx.cmd supabase start
if ($LASTEXITCODE -ne 0) { throw "supabase start failed" }

Write-Host "==> supabase db reset..."
npx.cmd supabase db reset
if ($LASTEXITCODE -ne 0) { throw "supabase db reset failed" }

Write-Host "==> supabase db lint..."
npx.cmd supabase db lint
if ($LASTEXITCODE -ne 0) { throw "supabase db lint failed" }

# Discover DB container (project name may vary)
$container = docker ps --format "{{.Names}}" | Where-Object { $_ -match "supabase_db" } | Select-Object -First 1
if (-not $container) {
  throw "No supabase_db container found. Is supabase start healthy?"
}
Write-Host "==> Using container: $container"

$tests = @(
  "supabase/tests/01_submission_constraints.sql",
  "supabase/tests/02_rls_matrix.sql"
)

foreach ($t in $tests) {
  Write-Host "==> Running $t ..."
  Get-Content -Raw $t | docker exec -i $container psql -U postgres -d postgres -v ON_ERROR_STOP=1
  if ($LASTEXITCODE -ne 0) { throw "SQL test failed: $t" }
  Write-Host "OK $t"
}

Write-Host ""
Write-Host "All SQL tests PASSED."
