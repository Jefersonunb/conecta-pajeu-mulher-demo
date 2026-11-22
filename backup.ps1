# Cópia de segurança sob demanda: banco (cópia consistente) e anexos, na pasta backups deste projeto.
# O sistema também faz uma cópia diária automática dentro do volume (guarda 14 dias).
Set-Location -Path $PSScriptRoot
$carimbo = Get-Date -Format 'yyyy-MM-dd_HHmm'
$destino = Join-Path $PSScriptRoot "backups\conecta-$carimbo"
New-Item -ItemType Directory -Force -Path (Join-Path $PSScriptRoot 'backups') | Out-Null
Write-Host "Gerando a cópia de segurança..."
cmd /c "docker compose exec -T app node --disable-warning=ExperimentalWarning tools/backup.mjs"
if ($LASTEXITCODE -ne 0) { Write-Host "Falhou. O sistema está rodando? (iniciar.cmd)" -ForegroundColor Red; exit 1 }
cmd /c "docker compose cp app:/dados/backups/manual ""$destino"""
if ($LASTEXITCODE -ne 0 -or -not (Test-Path (Join-Path $destino 'conecta.db'))) { Write-Host "Não foi possível copiar para esta pasta." -ForegroundColor Red; exit 1 }
$tam = [math]::Round((Get-Item (Join-Path $destino 'conecta.db')).Length / 1KB)
Write-Host ""
Write-Host "Cópia de segurança gravada em:" -ForegroundColor Green
Write-Host "  $destino  (banco: $tam KB)"
Write-Host "Guarde uma cópia fora deste computador (pen drive criptografado ou servidor do consórcio). Contém dados de saúde."
