# Mostra e controla o sincronizador (pasta do computador <-> container do app <-> GitHub).
# Uso: duplo clique em sincronizar.cmd, ou no terminal: .\sincronizar.ps1 [agora | pausar | retomar | resolver github | resolver computador]
Set-Location -Path $PSScriptRoot
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$acao = if ($args.Count -gt 0) { $args -join ' ' } else { '' }

$id = cmd /c "docker compose ps -q sincronizador 2>nul"
if (-not $id) {
  Write-Host "O sincronizador não está rodando. Dê dois cliques em iniciar.cmd (ou iniciar-com-fhir.cmd)." -ForegroundColor Yellow
  if (Test-Path sincronizacao-status.txt) { Write-Host ""; Write-Host "Último status gravado:"; Get-Content sincronizacao-status.txt -Encoding UTF8 }
  exit 1
}

if ($acao -eq 'resolver github') {
  Write-Host "A pasta deste computador vai ficar igual ao GitHub." -ForegroundColor Yellow
  Write-Host "A versão atual do computador não se perde: fica guardada num ramo salvo/ do histórico."
  $r = Read-Host "Confirmar? (s/n)"
  if ($r -ne 's') { Write-Host "Nada foi feito."; exit 0 }
}
if ($acao -eq 'resolver computador') {
  Write-Host "O GitHub vai ficar igual à pasta deste computador (a versão do GitHub continua no histórico)." -ForegroundColor Yellow
  $r = Read-Host "Confirmar? (s/n)"
  if ($r -ne 's') { Write-Host "Nada foi feito."; exit 0 }
}

if ($acao -eq '') {
  docker compose exec -T sincronizador sincronizar status
  Write-Host ""
  Write-Host "Comandos: sincronizar.cmd agora | pausar | retomar | resolver github | resolver computador"
} else {
  $partes = $acao -split ' '
  docker compose exec -T sincronizador sincronizar @partes
}
