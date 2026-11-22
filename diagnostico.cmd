@echo off
rem Duplo clique: grava o estado dos containers e os registros recentes em diagnostico.log
cd /d "%~dp0"
(
echo === %date% %time% ===
docker compose --profile fhir --profile internet ps -a
echo.
echo === sistema ===
docker compose logs --tail 80 app
echo.
echo === internet ===
docker compose --profile internet logs --tail 30 internet
) > diagnostico.log 2>&1
echo Gravado em diagnostico.log
timeout /t 3 >nul
