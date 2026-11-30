@echo off
title Ruang Tumbuh - Full Stack Launcher
cd /d "%~dp0"
echo ========================================
echo   RUANG TUMBUH - STARTING FULL STACK
echo ========================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0fullstack-start.ps1" %*
pause
