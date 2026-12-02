# Sobe o Conecta Pajeú Mulher no Docker Desktop e abre o navegador.
# Uso: duplo clique em iniciar.cmd (ou iniciar-com-fhir.cmd), ou no terminal: .\iniciar.ps1 [-Fhir]
param([switch]$Fhir)
Set-Location -Path $PSScriptRoot
$log = Join-Path $PSScriptRoot 'iniciar.log'
"=== $(Get-Date -Format s) iniciar.ps1 Fhir=$Fhir ===" | Out-File -FilePath $log -Encoding utf8

function Falhar($msg) { Write-Host $msg -ForegroundColor Red; "ERRO: $msg" | Out-File -FilePath $log -Append -Encoding utf8; exit 1 }

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Falhar "Docker não encontrado. Instale o Docker Desktop: https://www.docker.com/products/docker-desktop/" }

Write-Host "Verificando o Docker Desktop..."
$pronto = $false
for ($i = 0; $i -lt 60; $i++) {
  cmd /c "docker info >nul 2>&1"
  if ($LASTEXITCODE -eq 0) { $pronto = $true; break }
  if ($i -eq 0) {
    Write-Host "O Docker ainda não está pronto. Tentando abrir o Docker Desktop e aguardando até 2 minutos..." -ForegroundColor Yellow
    $exe = Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\Docker Desktop.exe'
    if (-not (Test-Path $exe)) { $exe = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe' }
    if (Test-Path $exe) { Start-Process $exe }
  }
  Start-Sleep -Seconds 2
}
if (-not $pronto) { Falhar "O Docker Desktop não ficou pronto. Abra o Docker Desktop, espere 'Engine running' e rode de novo." }
cmd /c "docker version >> ""$log"" 2>&1"

Write-Host "Construindo e subindo os containers (na primeira vez pode levar alguns minutos)..."
$perfis = ''
if ($Fhir) { $perfis = '--profile fhir'; $env:FHIR_URL = 'http://fhir:8080/fhir' }
# Antes de reconstruir, o sincronizador guarda na pasta o que foi editado dentro do container.
cmd /c "docker compose exec -T sincronizador sincronizar agora >> ""$log"" 2>&1"
cmd /c "docker compose $perfis up -d --build --remove-orphans >> ""$log"" 2>&1"
$codigo = $LASTEXITCODE
Get-Content $log -Tail 15
if ($codigo -ne 0) { Falhar "O docker compose falhou (código $codigo). Veja o arquivo iniciar.log nesta pasta." }

$porta = 8080
if (Test-Path .env) { $l = Select-String -Path .env -Pattern '^PORTA=(\d+)'; if ($l) { $porta = $l.Matches[0].Groups[1].Value } }
Write-Host "Aguardando o app responder..."
$ok = $false
for ($i = 0; $i -lt 45; $i++) { try { Invoke-RestMethod "http://localhost:$porta/api/saude" -TimeoutSec 2 | Out-Null; $ok = $true; break } catch { Start-Sleep -Seconds 1 } }
if (-not $ok) { Falhar "Os containers subiram, mas o app não respondeu em http://localhost:$porta. Veja: docker compose logs app" }
"APP OK em http://localhost:$porta" | Out-File -FilePath $log -Append -Encoding utf8

$ip = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notmatch '^(127|169\.254|172\.)' -and $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -First 1).IPAddress
Write-Host ""
Write-Host "Conecta Pajeú Mulher no ar:" -ForegroundColor Green
Write-Host "  Neste computador:      http://localhost:$porta"
if ($ip) { Write-Host "  Celular (mesmo Wi-Fi): http://$($ip):$porta"; "CELULAR http://$($ip):$porta" | Out-File -FilePath $log -Append -Encoding utf8 }
if ($Fhir) { Write-Host "  Repositório FHIR:      http://localhost:8090  (leva 1 a 2 minutos para subir)" }
$senhaAdmin = cmd /c "docker compose exec -T app cat /dados/senha-inicial-admin.txt 2>nul"
Write-Host ""
Write-Host "Portal da Mulher (pacientes): http://localhost:$porta/#portal" -ForegroundColor Cyan
$tok = $false; if (Test-Path .env) { $tok = [bool](Select-String -Path .env -Pattern '^SINC_GITHUB_TOKEN=\S+') }
if (-not $tok -and (Test-Path token-github.txt)) { $tok = ((Get-Content token-github.txt -Raw) -match '\S') }
if ($tok) { Write-Host "Sincronização com o GitHub: ligada nos dois sentidos (sincronizar.cmd mostra a situação)." -ForegroundColor Cyan }
else { Write-Host "Sincronização com o GitHub: só recebe. Para enviar também, cole o token em token-github.txt (README, seção Sincronização)." -ForegroundColor Yellow }
if ($senhaAdmin) { Write-Host "Primeiro acesso da coordenação:" -ForegroundColor Cyan; $senhaAdmin | ForEach-Object { Write-Host "  $_" }; $senhaAdmin | Out-File -FilePath (Join-Path $PSScriptRoot "primeiro-acesso.txt") -Encoding utf8 }
Start-Process "http://localhost:$porta"
