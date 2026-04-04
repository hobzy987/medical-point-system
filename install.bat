@echo off
echo ============================================
echo   Medical Point System - Installation Setup
echo   نظام النقطة الطبية - إعداد التثبيت
echo ============================================
echo.

:: Check for Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed!
    echo.
    echo Please download and install Node.js from:
    echo   https://nodejs.org/en/download/
    echo.
    echo Choose the LTS version and run the installer.
    echo After installation, run this script again.
    echo.
    pause
    exit /b 1
)

echo [OK] Node.js found: 
node --version
echo.

:: Install dependencies
echo [1/3] Installing dependencies...
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install dependencies.
    pause
    exit /b 1
)
echo.

:: Run the app in dev mode
echo [2/3] Setup complete!
echo.
echo ============================================
echo   To START the app (development mode):
echo     npm start
echo.
echo   To BUILD the Windows installer (.exe):
echo     npm run build
echo.
echo   The installer will be created in the
echo   "dist" folder.
echo ============================================
echo.

set /p choice="Start the app now? (Y/N): "
if /i "%choice%"=="Y" (
    echo Starting Medical Point System...
    call npm start
)
