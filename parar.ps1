# Para os containers (os dados ficam guardados no volume "conecta-dados").
Set-Location -Path $PSScriptRoot
docker compose --profile fhir --profile internet down --remove-orphans
