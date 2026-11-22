@echo off
rem Duplo clique para subir o sistema e o repositorio FHIR local (HAPI).
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0iniciar.ps1" -Fhir
echo.
pause
