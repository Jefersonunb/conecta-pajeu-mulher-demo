# Para os containers (os dados ficam guardados no volume "conecta-dados").
Set-Location -Path $PSScriptRoot
# Antes de parar, o sincronizador guarda e envia o que foi editado dentro do container.
cmd /c "docker compose exec -T sincronizador sincronizar agora 2>nul" | Out-Null
docker compose --profile fhir --profile internet down --remove-orphans
