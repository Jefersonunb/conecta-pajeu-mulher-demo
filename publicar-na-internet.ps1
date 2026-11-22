# Publica o Conecta Pajeú Mulher na internet com HTTPS (Cloudflare Tunnel, modo rápido).
# Uso: duplo clique em publicar-na-internet.cmd, com o sistema já iniciado (iniciar.cmd ou iniciar-com-fhir.cmd).
Set-Location -Path $PSScriptRoot
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$log = Join-Path $PSScriptRoot 'publicar.log'
"=== $(Get-Date -Format s) publicar-na-internet.ps1 ===" | Out-File -FilePath $log -Encoding utf8
function Falhar($msg) { Write-Host $msg -ForegroundColor Red; "ERRO: $msg" | Out-File -FilePath $log -Append -Encoding utf8; exit 1 }

$porta = 8080
if (Test-Path .env) { $l = Select-String -Path .env -Pattern '^PORTA=(\d+)'; if ($l) { $porta = $l.Matches[0].Groups[1].Value } }
try { Invoke-RestMethod "http://localhost:$porta/api/saude" -TimeoutSec 3 | Out-Null } catch { Falhar "O sistema não está rodando. Dê duplo clique em iniciar.cmd (ou iniciar-com-fhir.cmd) e depois rode este de novo." }

Write-Host "Abrindo o túnel HTTPS (Cloudflare)..."
# --no-deps: não recria o app (mantém a configuração com que ele foi iniciado, inclusive o FHIR)
cmd /c "docker compose --profile internet up -d --no-deps --force-recreate internet >> ""$log"" 2>&1"
if ($LASTEXITCODE -ne 0) { Falhar "Não foi possível subir o túnel. Veja publicar.log nesta pasta." }

$endereco = $null
for ($i = 0; $i -lt 60 -and -not $endereco; $i++) {
  Start-Sleep -Seconds 1
  $saida = cmd /c "docker compose --profile internet logs internet 2>&1"
  $m = [regex]::Matches(($saida -join "`n"), 'https://[a-z0-9-]+\.trycloudflare\.com')
  if ($m.Count -gt 0) { $endereco = $m[$m.Count - 1].Value }
}
if (-not $endereco) { cmd /c "docker compose --profile internet logs --tail 40 internet >> ""$log"" 2>&1"; Falhar "O túnel não informou o endereço em 60 segundos. Verifique a internet deste computador. Detalhes em publicar.log." }
"ENDERECO $endereco" | Out-File -FilePath $log -Append -Encoding utf8

Write-Host "Aguardando o endereço ficar acessível: $endereco"
$ok = $false
for ($i = 0; $i -lt 40; $i++) { try { $r = Invoke-RestMethod "$endereco/api/saude" -TimeoutSec 5; if ($r.ok) { $ok = $true; break } } catch { Start-Sleep -Seconds 3 } }
$endereco | Out-File -FilePath (Join-Path $PSScriptRoot 'endereco-publico.txt') -Encoding utf8
Write-Host ""
if ($ok) {
  Write-Host "Conecta Pajeú Mulher publicado na internet com HTTPS:" -ForegroundColor Green
} else {
  Write-Host "Túnel aberto, mas o endereço ainda não respondeu (pode levar mais 1 ou 2 minutos):" -ForegroundColor Yellow
}
Write-Host "  Portal da Mulher:  $endereco" -ForegroundColor Cyan
Write-Host "  Equipe de saúde:   $endereco/#equipe" -ForegroundColor Cyan
Write-Host ""
Write-Host "O sistema passa a usar este endereço nos links enviados às mulheres (Gestão > Integrações)."
Write-Host "Atenção: este endereço é provisório e MUDA cada vez que o túnel ou o computador reinicia."
Write-Host "Para desligar o acesso pela internet: duplo clique em parar-internet.cmd"
Write-Host "Endereço gravado em endereco-publico.txt"
if ($ok) { Start-Process $endereco }
