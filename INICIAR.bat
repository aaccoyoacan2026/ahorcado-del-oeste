@echo off
title Ahorcado del Oeste
cd /d "%~dp0"
echo.
echo   Iniciando el servidor del Ahorcado (puerto 3500)...
echo.
start "" http://localhost:3500/
node server.js 3500
pause
