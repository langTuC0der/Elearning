# Wait until Docker daemon accepts commands.
param(
  [int]$TimeoutSec = 180,
  [int]$IntervalSec = 3
)

$deadline = (Get-Date).AddSeconds($TimeoutSec)
Write-Host "Waiting for Docker daemon (timeout ${TimeoutSec}s)..."

while ((Get-Date) -lt $deadline) {
  docker info 1>$null 2>$null
  if ($LASTEXITCODE -eq 0) {
    Write-Host "Docker is ready."
    exit 0
  }
  Start-Sleep -Seconds $IntervalSec
  Write-Host "  still waiting..."
}

Write-Error "Docker did not become ready within ${TimeoutSec}s"
exit 1
