@echo off
rem Duplo clique: copia o banco e os anexos para a pasta backups.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0backup.ps1"
echo.
pause
