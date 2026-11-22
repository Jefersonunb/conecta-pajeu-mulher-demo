@echo off
rem Duplo clique: publica o sistema na internet com HTTPS (endereco provisorio *.trycloudflare.com).
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0publicar-na-internet.ps1"
echo.
pause
