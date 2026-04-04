@echo off
echo ============================================
echo   Building Medical Point System Installer
echo ============================================
echo.

:: Check dependencies
if not exist node_modules (
    echo Installing dependencies first...
    call npm install
)

echo Building Windows installer...
echo This may take a few minutes...
echo.

call npm run build

if %errorlevel% equ 0 (
    echo.
    echo ============================================
    echo   BUILD SUCCESSFUL!
    echo.
    echo   Your installer is in the "dist" folder.
    echo   Look for: Medical Point System Setup.exe
    echo ============================================
) else (
    echo.
    echo [ERROR] Build failed. Check the output above.
)

echo.
pause
