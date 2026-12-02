@echo off
rem Duplo clique: mostra a situacao da sincronizacao entre este computador, o container e o GitHub.
rem No terminal: sincronizar.cmd [agora | pausar | retomar | resolver github | resolver computador]
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0sincronizar.ps1" %*
echo.
pause
