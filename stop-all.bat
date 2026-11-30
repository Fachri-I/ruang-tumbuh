@echo off
title Ruang Tumbuh - Stop Full Stack
cd /d "%~dp0"
echo ========================================
echo   RUANG TUMBUH - STOPPING FULL STACK
echo ========================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0fullstack-stop.ps1" %*
pause
