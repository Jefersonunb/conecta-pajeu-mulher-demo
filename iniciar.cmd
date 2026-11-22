@echo off
rem Duplo clique para subir o Conecta Pajeu Mulher no Docker Desktop.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0iniciar.ps1" %*
echo.
pause
