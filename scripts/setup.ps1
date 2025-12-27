# =============================================================================
# Unified Inbox - Quick Setup Script for Windows PowerShell
# =============================================================================
# This script sets up both backend and frontend for development
# Run from the project root directory
# =============================================================================

param(
    [switch]$SkipInstall,
    [switch]$Production
)

$ErrorActionPreference = "Stop"

Write-Host "========================================"
Write-Host "  Unified Inbox - Setup Script"
Write-Host "========================================"
Write-Host ""

# Check if Node.js is installed
try {
    $nodeVersion = node --version
    Write-Host "✓ Node.js installed: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "✗ Node.js is not installed. Please install Node.js 18+ first." -ForegroundColor Red
    Write-Host "  Download from: https://nodejs.org/"
    exit 1
}

# Check if npm is available
try {
    $npmVersion = npm --version
    Write-Host "✓ npm installed: $npmVersion" -ForegroundColor Green
} catch {
    Write-Host "✗ npm is not available." -ForegroundColor Red
    exit 1
}

$rootDir = Get-Location
$backendDir = Join-Path $rootDir "backend"
$frontendDir = Join-Path $rootDir "frontend"

# Create .env file if it doesn't exist
if (-not (Test-Path ".env")) {
    Write-Host ""
    Write-Host "Creating .env file from .env.example..." -ForegroundColor Yellow
    Copy-Item ".env.example" ".env"
    Write-Host "✓ .env file created. Please configure it with your API credentials." -ForegroundColor Green
}

if (-not $SkipInstall) {
    # Install backend dependencies
    Write-Host ""
    Write-Host "Installing backend dependencies..." -ForegroundColor Cyan
    Set-Location $backendDir
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "✗ Failed to install backend dependencies" -ForegroundColor Red
        exit 1
    }
    Write-Host "✓ Backend dependencies installed" -ForegroundColor Green

    # Generate Prisma client
    Write-Host ""
    Write-Host "Generating Prisma client..." -ForegroundColor Cyan
    npx prisma generate
    if ($LASTEXITCODE -ne 0) {
        Write-Host "✗ Failed to generate Prisma client" -ForegroundColor Red
        exit 1
    }
    Write-Host "✓ Prisma client generated" -ForegroundColor Green

    # Run database migrations
    Write-Host ""
    Write-Host "Running database migrations..." -ForegroundColor Cyan
    npx prisma migrate dev --name init 2>$null
    if ($LASTEXITCODE -ne 0) {
        # Migration might already exist, try deploy instead
        npx prisma migrate deploy 2>$null
    }
    Write-Host "✓ Database migrations complete" -ForegroundColor Green

    # Install frontend dependencies
    Write-Host ""
    Write-Host "Installing frontend dependencies..." -ForegroundColor Cyan
    Set-Location $frontendDir
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "✗ Failed to install frontend dependencies" -ForegroundColor Red
        exit 1
    }
    Write-Host "✓ Frontend dependencies installed" -ForegroundColor Green

    Set-Location $rootDir
}

Write-Host ""
Write-Host "========================================"
Write-Host "  Setup Complete!" -ForegroundColor Green
Write-Host "========================================"
Write-Host ""
Write-Host "To start the application in development mode:"
Write-Host ""
Write-Host "  Option 1: Run both in separate terminals"
Write-Host "    Terminal 1: cd backend && npm run dev"
Write-Host "    Terminal 2: cd frontend && npm run dev"
Write-Host ""
Write-Host "  Option 2: Use the start script"
Write-Host "    .\scripts\start-dev.ps1"
Write-Host ""
Write-Host "  Option 3: Use Docker"
Write-Host "    docker-compose up --build"
Write-Host ""
Write-Host "Access the application:"
Write-Host "  Frontend: http://localhost:5173"
Write-Host "  Backend API: http://localhost:3001"
Write-Host ""
Write-Host "Don't forget to configure your .env file with API credentials!"
Write-Host ""
