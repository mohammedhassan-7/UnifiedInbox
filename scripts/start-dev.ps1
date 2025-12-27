# =============================================================================
# Unified Inbox - Start Development Servers
# =============================================================================
# Starts both backend and frontend in development mode
# Run from the project root directory
# =============================================================================

$ErrorActionPreference = "Stop"

Write-Host "========================================"
Write-Host "  Unified Inbox - Starting Dev Servers"
Write-Host "========================================"
Write-Host ""

$rootDir = Get-Location
$backendDir = Join-Path $rootDir "backend"
$frontendDir = Join-Path $rootDir "frontend"

# Check if .env exists
if (-not (Test-Path ".env")) {
    Write-Host "✗ .env file not found. Run setup.ps1 first." -ForegroundColor Red
    exit 1
}

# Start backend in a new PowerShell window
Write-Host "Starting backend server..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$backendDir'; npm run dev"

# Wait a moment for backend to start
Start-Sleep -Seconds 3

# Start frontend in a new PowerShell window
Write-Host "Starting frontend server..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$frontendDir'; npm run dev"

Write-Host ""
Write-Host "✓ Servers starting..." -ForegroundColor Green
Write-Host ""
Write-Host "Access the application:"
Write-Host "  Frontend: http://localhost:5173"
Write-Host "  Backend API: http://localhost:3001"
Write-Host ""
Write-Host "Two new PowerShell windows have been opened for the servers."
Write-Host "Press Ctrl+C in each window to stop the servers."
Write-Host ""

# Wait and open browser
Start-Sleep -Seconds 5
Start-Process "http://localhost:5173"
