@echo off
rem Duplo clique: desliga o acesso pela internet. O sistema continua funcionando na rede local.
cd /d "%~dp0"
docker compose --profile internet stop internet
docker compose --profile internet rm -f internet
if exist endereco-publico.txt del endereco-publico.txt
echo.
echo Acesso pela internet desligado. A rede local continua em http://localhost:8080
echo.
pause
