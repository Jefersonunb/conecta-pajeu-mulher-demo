#!/usr/bin/env bash
# Conecta Pajeú Mulher: sincronizador entre a pasta do computador, o container do app e o GitHub.
#
# O que faz, a cada ciclo (padrão: 60 s):
#   1. Container -> pasta: arquivos criados, alterados ou apagados dentro do container do app (em /app) vão para app/ na pasta.
#   2. Pasta -> GitHub: alterações na pasta viram um commit, depois de passar pela guarda
#      (nenhum valor secreto do .env, nenhum termo proibido, nenhum arquivo de dados ou chave), e são enviadas.
#   3. GitHub -> pasta: o que mudou no GitHub é trazido para a pasta.
#   4. Pasta -> container: se o código do app mudou, o container é reconstruído e conferido (healthcheck).
#   A demonstração (docs/) é regerada pelo GitHub Actions a cada envio e volta no ciclo seguinte.
#
# Nunca sincroniza: .env, banco e anexos (volume /dados), backups, logs, pacotes .tgz.
#
# Uso dentro do container:   sincronizar [ciclo | agora | status | pausar | retomar | resolver github | resolver computador]
set -uo pipefail

P="${PROJETO:-/projeto}"
REPO="${SINC_REPO:-https://github.com/Jefersonunb/conecta-pajeu-mulher-demo.git}"
RAMO="${SINC_RAMO:-main}"
INTERVALO="${SINC_INTERVALO:-60}"
SERVICO="${SINC_SERVICO:-app}"
PROJ="${COMPOSE_PROJECT_NAME:-conecta-pajeu-mulher}"
TOKEN="${SINC_GITHUB_TOKEN:-}"
ARQ_TOKEN="$P/token-github.txt"   # alternativa ao .env: o token sozinho neste arquivo (nunca vai ao GitHub)
carregar_token() {
  TOKEN="${SINC_GITHUB_TOKEN:-}"
  if [ -z "$TOKEN" ] && [ -f "$ARQ_TOKEN" ]; then TOKEN=$(tr -d ' \r\n\t' < "$ARQ_TOKEN" | sed 's/^\xEF\xBB\xBF//'); fi
}
LOG="$P/sincronizacao.log"
ST="$P/sincronizacao-status.txt"
G="$P/.git"
CAMINHOS_APP=(app Dockerfile .dockerignore docker-compose.yml)
export GIT_AUTHOR_NAME="${SINC_AUTOR_NOME:-Sincronizador do computador}" GIT_AUTHOR_EMAIL="${SINC_AUTOR_EMAIL:-sincronizador@conecta-pajeu.local}"
export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME" GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"
export TZ="${TZ:-America/Sao_Paulo}"
export GIT_TERMINAL_PROMPT=0 GIT_HTTP_LOW_SPEED_LIMIT=1000 GIT_HTTP_LOW_SPEED_TIME=30

agora() { date '+%d/%m/%Y %H:%M:%S'; }
log() {
  local l; l="[$(agora)] $*"; echo "$l"
  if [ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 1048576 ]; then mv -f "$LOG" "$LOG.1"; fi
  echo "$l" >> "$LOG"
}
ESTADO=OK; DETALHE=""
estado() { ESTADO="$1"; DETALHE="${2:-}"; }
escrever_status() {
  local h gh impl
  h=$(git -C "$P" log -1 --format='%h  %s  (%cd)' --date=format:'%d/%m %H:%M' 2>/dev/null || echo '-')
  gh=$(git -C "$P" log -1 --format='%h  %s' "origin/$RAMO" 2>/dev/null || echo '-')
  impl=$(cat "$G/sinc-implantado" 2>/dev/null || echo '-')
  {
    echo "Estado: $ESTADO"
    echo "Conferido em: $(agora)"
    echo "Pasta do computador: $h"
    echo "GitHub ($RAMO):        $gh"
    echo "Container do app:      ${impl:0:7}"
    [ -n "$DETALHE" ] && { echo; echo "$DETALHE"; }
    [ -f "$G/sinc-pausa" ] && { echo; echo "Sincronização pausada. Para retomar: sincronizar.cmd retomar"; }
    [ -f "$G/sinc-reiniciar-imagem" ] && { echo; echo "Atualização do próprio sincronizador pendente: rode iniciar.cmd (ou iniciar-com-fhir.cmd) quando puder."; }
    true
  } > "$ST.tmp" && mv -f "$ST.tmp" "$ST"
}
gitp() { git -C "$P" "$@"; }
git_rede() {
  if [ -n "$TOKEN" ]; then
    local b; b=$(printf 'x-access-token:%s' "$TOKEN" | base64 | tr -d '\n')
    git -C "$P" -c "http.https://github.com/.extraheader=AUTHORIZATION: basic $b" "$@"
  else git -C "$P" "$@"; fi
}
dc() { docker compose -p "$PROJ" --project-directory "$P" -f "$P/docker-compose.yml" "$@"; }

EXCLUIR_PADRAO='# Nunca sincronizar (gravado pelo sincronizador)
.env
*.env.local
backups/
app/dados/
node_modules/
sala-cooperacao-dados/
*.tgz
*.log
*.log.1
sincronizacao-status.txt
sincronizacao-status.txt.tmp
token-github.txt
azure-fala.txt
amostras-voz/
.git-danificado-*/
primeiro-acesso.txt
endereco-publico.txt
*.pfx
*.p12
*.pem
*.key'

configurar_git() {
  git config --global --get-all safe.directory 2>/dev/null | grep -qx '\*' || git config --global --add safe.directory '*' 2>/dev/null
  # Só grava quando o valor muda: cada gravação reescreve .git/config, e um desligamento no meio
  # da gravação (pasta do Windows) pode deixar o arquivo zerado.
  local k v
  for kv in core.fileMode=false core.autocrlf=false core.quotePath=false; do
    k="${kv%%=*}"; v="${kv#*=}"
    [ "$(gitp config --get "$k" 2>/dev/null)" = "$v" ] || gitp config "$k" "$v"
  done
  mkdir -p "$G/info"
  grep -q 'gravado pelo sincronizador' "$G/info/exclude" 2>/dev/null || printf '%s\n' "$EXCLUIR_PADRAO" >> "$G/info/exclude"
}

# Conserta o que um desligamento no meio de uma gravação pode estragar (arquivos zerados).
# Se o repositório continuar ilegível, guarda o .git danificado e recomeça pela linha de base,
# sem tocar nos arquivos do projeto.
reparar_repo() {
  [ -d "$G" ] || return 0
  local f consertou=""
  if ! gitp config -l >/dev/null 2>&1 || ! tr -d '\0' < "$G/config" | grep -q '\[core\]'; then
    printf '[core]\n\trepositoryformatversion = 0\n\tfilemode = false\n\tbare = false\n\tlogallrefupdates = true\n\tautocrlf = false\n\tquotePath = false\n[remote "origin"]\n\turl = %s\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n' "$REPO" > "$G/config.novo" && mv -f "$G/config.novo" "$G/config"
    consertou+=" config"
  fi
  for f in FETCH_HEAD ORIG_HEAD sinc-implantado sinc-falhou; do
    if [ -f "$G/$f" ] && [ -s "$G/$f" ] && [ -z "$(tr -d '\0[:space:]' < "$G/$f")" ]; then rm -f "$G/$f"; consertou+=" $f"; fi
  done
  for f in "$G"/*.lock "$G"/refs/heads/*.lock "$G"/refs/remotes/origin/*.lock; do
    [ -f "$f" ] && [ -n "$(find "$f" -mmin +10 2>/dev/null)" ] && { rm -f "$f"; consertou+=" $(basename "$f")"; }
  done
  [ -n "$consertou" ] && log "Repositório consertado:$consertou."
  if ! gitp rev-parse --verify -q HEAD >/dev/null 2>&1 || ! gitp status --porcelain >/dev/null 2>&1; then
    local quando; quando=$(date +%Y%m%d-%H%M%S)
    mv "$G" "$P/.git-danificado-$quando"
    log "O repositório da pasta estava danificado e foi guardado em .git-danificado-$quando. Recomeçando pela linha de base (os arquivos do projeto não mudam)."
  fi
  return 0
}

# Primeira vez: transforma a pasta em repositório sem tocar nos arquivos.
# Procura no histórico do GitHub a versão idêntica à pasta (linha de base).
iniciar_repo() {
  [ -d "$G" ] && { configurar_git; return 0; }
  log "Primeira execução: preparando o repositório na pasta (os arquivos não são alterados)."
  git init -q -b "$RAMO" "$P" && configurar_git
  gitp remote add origin "$REPO"
  if ! git_rede fetch -q origin "$RAMO"; then
    rm -rf "$G"; estado "SEM CONEXÃO" "Não foi possível falar com o GitHub para a primeira configuração. Nova tentativa no próximo ciclo."; return 1
  fi
  local base="" c
  for c in $(gitp rev-list --max-count=80 "origin/$RAMO"); do
    gitp reset -q --mixed "$c"
    if [ -z "$(gitp status --porcelain --untracked-files=no)" ]; then base="$c"; break; fi
  done
  if [ -z "$base" ]; then
    gitp reset -q --mixed "origin/$RAMO"
    local dif; dif=$(gitp status --porcelain --untracked-files=no | head -40)
    printf 'divergente-inicial\n' > "$G/sinc-bloqueio"
    log "A pasta não é igual a nenhuma versão do GitHub. Sincronização em espera até a escolha de um lado."
    estado "ESPERANDO ESCOLHA" "A pasta do computador e o GitHub têm versões diferentes e não dá para saber qual é a certa.
Arquivos diferentes (até 40):
$dif

Escolha um lado com sincronizar.cmd:
  sincronizar.cmd resolver github      (a pasta fica igual ao GitHub; as diferenças locais são guardadas no histórico)
  sincronizar.cmd resolver computador  (o GitHub fica igual à pasta)"
    return 1
  fi
  # Arquivos que já estavam na pasta e não são do projeto (versões antigas, anotações): ficam de fora.
  local soltos; soltos=$(gitp ls-files --others --exclude-standard)
  if [ -n "$soltos" ]; then
    { echo "# Arquivos que já estavam na pasta na primeira execução (não são enviados ao GitHub)"; while IFS= read -r f; do printf '/%s\n' "$f"; done <<< "$soltos"; } >> "$G/info/exclude"
    log "Arquivos locais deixados fora da sincronização: $(echo "$soltos" | tr '\n' ' ')"
  fi
  log "Linha de base: $(gitp log -1 --format='%h %s' "$base")"
  return 0
}

# 1. Container -> pasta
# A cada ciclo, o sincronizador tira um inventário (sha1) dos arquivos do app dentro do container.
# O que mudou, entrou ou saiu desde o inventário anterior do MESMO container foi editado lá dentro
# e é copiado para a pasta (ou apagado dela). Um container novo só registra o inventário.
INV="$G/sinc-container"
inventario() { docker exec "$1" sh -c 'cd /app && find server.js package.json lib tools public -type f -print0 2>/dev/null | xargs -0 sha1sum' 2>/dev/null | sort -k2; }
caminhos() { sed -E 's/^[0-9a-f]{40}  //'; }
do_container() {
  local cid novo antigo antigo_cid rel mud apag n=0 falhou=""
  cid=$(dc ps -q "$SERVICO" 2>/dev/null | head -1)
  [ -z "$cid" ] && return 0
  [ "$(docker inspect -f '{{.State.Running}}' "$cid" 2>/dev/null)" = true ] || return 0
  novo=$(inventario "$cid"); [ -z "$novo" ] && return 0
  antigo_cid=$(head -1 "$INV" 2>/dev/null)
  if [ "$antigo_cid" != "$cid" ]; then printf '%s\n%s\n' "$cid" "$novo" > "$INV"; return 0; fi
  antigo=$(tail -n +2 "$INV")
  mud=$(comm -13 <(echo "$antigo" | sort) <(echo "$novo" | sort) | caminhos)
  apag=$(comm -23 <(echo "$antigo" | caminhos | sort) <(echo "$novo" | caminhos | sort))
  while IFS= read -r rel; do
    [ -z "$rel" ] && continue
    mkdir -p "$(dirname "$P/app/$rel")"
    if docker cp "$cid:/app/$rel" "$P/app/$rel" 2>/dev/null; then n=$((n+1)); log "Do container para a pasta: app/$rel"; else falhou=1; fi
  done <<< "$mud"
  while IFS= read -r rel; do
    [ -z "$rel" ] && continue
    if [ -f "$P/app/$rel" ]; then rm -f "$P/app/$rel"; n=$((n+1)); log "Apagado no container, apagado na pasta: app/$rel"; fi
  done <<< "$apag"
  [ -z "$falhou" ] && printf '%s\n%s\n' "$cid" "$novo" > "$INV"
  [ "$n" -gt 0 ] && log "$n alteração(ões) trazidas do container."
  return 0
}
# O container já tem exatamente o conteúdo desta versão? (compara o inventário com o commit)
container_em_dia() {
  local head="$1"; shift
  local cid; cid=$(dc ps -q "$SERVICO" 2>/dev/null | head -1)
  [ -n "$cid" ] && [ "$(head -1 "$INV" 2>/dev/null)" = "$cid" ] || return 1
  local f rel esperado atual
  for f in "$@"; do
    case "$f" in
      Dockerfile|.dockerignore|docker-compose.yml) return 1 ;;
      app/server.js|app/package.json|app/lib/*|app/tools/*|app/public/*) rel="${f#app/}" ;;
      *) continue ;;
    esac
    atual=$(grep -F "  $rel" "$INV" | awk -v r="$rel" 'substr($0,43)==r {print $1}')
    if gitp cat-file -e "$head:$f" 2>/dev/null; then esperado=$(gitp cat-file -p "$head:$f" | sha1sum | cut -d' ' -f1); else esperado=""; fi
    [ "$atual" = "$esperado" ] || return 1
  done
  return 0
}

# Guarda: o que vai para o GitHub (demonstração pública) não pode ter segredo, dado pessoal nem termo proibido.
guarda() {
  local arquivos f v k problemas="" valores=() nomes=()
  arquivos=$(gitp diff --cached --name-only --diff-filter=AMR)
  if [ -f "$P/.env" ]; then
    while IFS= read -r linha; do
      linha="${linha%$'\r'}"; [[ "$linha" =~ ^[[:space:]]*# ]] && continue
      k="${linha%%=*}"; v="${linha#*=}"; v="${v%\"}"; v="${v#\"}"; v="${v%\'}"; v="${v#\'}"
      [[ "$k" =~ (SENHA|PASS|TOKEN|CHAVE|SECRET|SEGREDO|EMAIL|KEY|CPF|TELEFONE) ]] || continue
      [ "${#v}" -ge 6 ] || continue
      case "$v" in demo@conecta-pajeu.exemplo|demo-servico|demo-cidada) continue ;; esac
      valores+=("$v"); nomes+=("valor de $k (.env)")
    done < "$P/.env"
    local termos; termos=$(grep -E '^SALA_TERMOS_PROIBIDOS=' "$P/.env" | head -1 | cut -d= -f2- | tr -d '"\r')
    IFS=',' read -ra TT <<< "$termos"
    for v in "${TT[@]}"; do v=$(echo "$v" | xargs); [ -n "$v" ] && { valores+=("$v"); nomes+=("termo proibido (SALA_TERMOS_PROIBIDOS)"); }; done
  fi
  [ -n "$TOKEN" ] && { valores+=("$TOKEN"); nomes+=("token do GitHub"); }
  if [ -f "$P/azure-fala.txt" ]; then
    while IFS= read -r v; do v=$(echo "${v#*=}" | tr -d ' \r\t\357\273\277'); [ "${#v}" -ge 16 ] && { valores+=("$v"); nomes+=("chave da Azure (azure-fala.txt)"); }; done < "$P/azure-fala.txt"
  fi
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    case "$f" in
      .env|*/.env|token-github.txt|azure-fala.txt|*.pfx|*.p12|*.pem|*.key|backups/*|app/dados/*|*.tgz|sala-cooperacao-dados/*) problemas+="- $f: tipo de arquivo que nunca vai ao GitHub"$'\n'; continue ;;
    esac
    if [ "$(gitp cat-file -s ":$f" 2>/dev/null || echo 0)" -gt 20971520 ]; then problemas+="- $f: maior que 20 MB"$'\n'; continue; fi
    local i
    for i in "${!valores[@]}"; do
      if gitp show ":$f" 2>/dev/null | grep -a -F -i -q -- "${valores[$i]}" || [[ "${f,,}" == *"${valores[$i],,}"* ]]; then
        problemas+="- $f: contém ${nomes[$i]}"$'\n'
      fi
    done
  done <<< "$arquivos"
  if [ -n "$problemas" ]; then
    GUARDA_MSG="$problemas"; return 1
  fi
  return 0
}

# 2. Pasta -> commit local
do_commit_local() {
  [ -z "$(gitp status --porcelain)" ] && return 0
  gitp add -A
  [ -z "$(gitp diff --cached --name-only)" ] && return 0
  GUARDA_MSG=""
  if ! guarda; then
    gitp reset -q
    log "Envio bloqueado pela guarda: $(echo "$GUARDA_MSG" | tr '\n' ' ')"
    estado "BLOQUEADO" "Há alterações na pasta que não podem ir para o GitHub (que é público):
$GUARDA_MSG
Retire o conteúdo apontado (ou mova o arquivo para fora da pasta). A sincronização volta sozinha no próximo ciclo.
Enquanto isso, nada é enviado nem recebido, para não misturar versões."
    return 1
  fi
  local n lista; n=$(gitp diff --cached --name-only | wc -l)
  lista=$(gitp diff --cached --name-status | head -15)
  gitp commit -q -m "Computador: $n arquivo(s) alterado(s)" -m "$lista" -m "[sincronizador]"
  log "Commit local: $n arquivo(s). $(echo "$lista" | tr '\n' ' ')"
  return 0
}

# 3. GitHub <-> pasta
do_rede() {
  if ! git_rede fetch -q origin "$RAMO" 2>/dev/null; then
    estado "SEM CONEXÃO" "Não foi possível falar com o GitHub. As alterações ficam guardadas no computador e seguem quando a conexão voltar."
    return 1
  fi
  local frente atras
  frente=$(gitp rev-list --count "origin/$RAMO..HEAD")
  atras=$(gitp rev-list --count "HEAD..origin/$RAMO")
  if [ "$atras" -gt 0 ] && [ "$frente" -eq 0 ]; then
    if gitp merge -q --ff-only "origin/$RAMO"; then log "Do GitHub para a pasta: $atras commit(s) ($(gitp log -1 --format='%h %s'))."
    else estado "ERRO" "Não foi possível trazer as alterações do GitHub (merge rápido falhou)."; return 1; fi
  elif [ "$atras" -gt 0 ] && [ "$frente" -gt 0 ]; then
    if gitp rebase -q "origin/$RAMO" >/dev/null 2>&1; then
      log "Alterações do computador reaplicadas sobre as do GitHub ($frente local, $atras remoto)."
    else
      local conf; conf=$(gitp diff --name-only --diff-filter=U | head -20)
      gitp rebase --abort >/dev/null 2>&1
      printf 'conflito\n' > "$G/sinc-bloqueio"
      log "Conflito: o mesmo trecho mudou no computador e no GitHub. Arquivos: $(echo "$conf" | tr '\n' ' ')"
      estado "CONFLITO" "O mesmo trecho foi alterado no computador e no GitHub ao mesmo tempo:
$conf

Nada foi perdido. Escolha qual lado vale com sincronizar.cmd:
  sincronizar.cmd resolver github      (vale o GitHub; a versão do computador fica guardada num ramo salvo/)
  sincronizar.cmd resolver computador  (vale o computador; a versão do GitHub continua no histórico)"
      return 1
    fi
  fi
  frente=$(gitp rev-list --count "origin/$RAMO..HEAD")
  if [ "$frente" -gt 0 ]; then
    if [ -z "$TOKEN" ]; then
      estado "AGUARDANDO TOKEN" "Há $frente alteração(ões) do computador esperando para ir ao GitHub.
Falta o token: cole-o no arquivo token-github.txt desta pasta (ou em SINC_GITHUB_TOKEN no .env)."
      return 0
    fi
    if git_rede push -q origin "HEAD:$RAMO" 2>/dev/null; then
      gitp fetch -q origin "$RAMO" 2>/dev/null; gitp update-ref "refs/remotes/origin/$RAMO" HEAD
      log "Da pasta para o GitHub: $frente commit(s) enviados."
    else
      estado "ERRO NO ENVIO" "O GitHub recusou o envio. Confira se o token vale e tem permissão de escrita (Contents e Workflows). Nova tentativa no próximo ciclo."
      return 1
    fi
  fi
  return 0
}

# 4. Pasta -> container
do_container_atualizar() {
  local impl head mud falhou
  head=$(gitp rev-parse --verify -q HEAD) || { estado "ERRO" "Não foi possível ler o repositório da pasta. Veja sincronizacao.log."; return 1; }
  impl=$(cat "$G/sinc-implantado" 2>/dev/null || echo "")
  [ "$impl" = "$head" ] && return 0
  if [ -n "$impl" ] && gitp cat-file -e "$impl^{commit}" 2>/dev/null; then
    mud=$(gitp diff --name-only "$impl" "$head" -- "${CAMINHOS_APP[@]}")
    if [ -z "$mud" ]; then echo "$head" > "$G/sinc-implantado"; return 0; fi
    # Mudança feita dentro do próprio container (ou que não entra na imagem): não precisa reconstruir.
    # shellcheck disable=SC2086
    if container_em_dia "$head" $mud; then echo "$head" > "$G/sinc-implantado"; return 0; fi
  else mud="(primeira implantação conferida pelo sincronizador)"; fi
  falhou=$(cat "$G/sinc-falhou" 2>/dev/null || echo "")
  if [ "$falhou" = "$head" ]; then
    estado "FALHA NA RECONSTRUÇÃO" "A versão $(gitp log -1 --format='%h %s') não subiu. O container segue na versão anterior. Veja sincronizacao.log; a próxima alteração tenta de novo."
    return 1
  fi
  local cid fhir
  cid=$(dc ps -q "$SERVICO" 2>/dev/null | head -1)
  if [ -n "$cid" ]; then
    fhir=$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$cid" | grep '^FHIR_URL=' | cut -d= -f2-)
    [ -n "$fhir" ] && export FHIR_URL="$fhir"
  fi
  log "Reconstruindo o container do app: $(echo "$mud" | head -8 | tr '\n' ' ')"
  if ! dc up -d --build --no-deps "$SERVICO" >> "$LOG" 2>&1; then
    echo "$head" > "$G/sinc-falhou"
    log "Falha ao construir o app. O container anterior continua no ar."
    estado "FALHA NA RECONSTRUÇÃO" "A construção da versão $(gitp log -1 --format='%h %s') falhou. O container segue na versão anterior. Detalhes em sincronizacao.log."
    return 1
  fi
  cid=$(dc ps -q "$SERVICO" | head -1); local s="" i
  for i in $(seq 1 60); do
    s=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$cid" 2>/dev/null)
    [ "$s" = "healthy" ] && break
    [ "$s" = "unhealthy" ] || [ "$s" = "exited" ] && break
    sleep 3
  done
  if [ "$s" = "healthy" ] || [ "$s" = "running" ]; then
    echo "$head" > "$G/sinc-implantado"; rm -f "$G/sinc-falhou"
    log "Container do app atualizado para $(gitp log -1 --format='%h %s') e respondendo."
  else
    echo "$head" > "$G/sinc-falhou"
    log "O container subiu mas não respondeu (estado: $s). Veja: docker compose logs app"
    estado "FALHA NA RECONSTRUÇÃO" "O app da versão $(gitp log -1 --format='%h') não respondeu ao teste de saúde (estado: $s). Veja: docker compose logs app"
    return 1
  fi
}

ciclo() {
  carregar_token
  estado OK ""
  if [ -f "$G/sinc-pausa" ]; then estado "PAUSADA"; escrever_status; return 0; fi
  reparar_repo
  iniciar_repo || { escrever_status; return 0; }
  if [ -f "$G/sinc-bloqueio" ]; then
    [ "$ESTADO" = OK ] && estado "ESPERANDO ESCOLHA" "Sincronização parada por $(cat "$G/sinc-bloqueio"). Use sincronizar.cmd resolver github ou sincronizar.cmd resolver computador."
    escrever_status; return 0
  fi
  do_container
  do_commit_local || { escrever_status; return 0; }
  local antes; antes=$(gitp rev-parse HEAD 2>/dev/null)
  do_rede
  local depois; depois=$(gitp rev-parse HEAD 2>/dev/null)
  if [ "$antes" != "$depois" ]; then
    gitp diff --name-only "$antes" "$depois" -- sincronizador/sincronizar.sh | grep -q . && REINICIAR=1
    if gitp diff --name-only "$antes" "$depois" -- sincronizador/Dockerfile sincronizador/iniciar-sincronizador.sh | grep -q .; then
      echo pendente > "$G/sinc-reiniciar-imagem"
      log "A imagem do sincronizador mudou. Para usá-la: rode iniciar.cmd (ou iniciar-com-fhir.cmd) de novo."
    fi
  fi
  do_container_atualizar
  escrever_status
}

resolver() {
  carregar_token
  reparar_repo
  iniciar_repo >/dev/null 2>&1 || [ -d "$G" ] || { echo "Repositório ainda não preparado."; return 1; }
  git_rede fetch -q origin "$RAMO" || { echo "Sem conexão com o GitHub."; return 1; }
  local quando; quando=$(date +%Y%m%d-%H%M%S)
  case "${1:-}" in
    github)
      gitp rebase --abort >/dev/null 2>&1
      gitp add -A; GUARDA_MSG=""
      if [ -n "$(gitp diff --cached --name-only)" ]; then gitp commit -q -m "Computador: versão guardada antes de seguir o GitHub" -m "[sincronizador]"; fi
      gitp branch -f "salvo/computador-$quando" HEAD
      gitp reset -q --hard "origin/$RAMO"
      rm -f "$G/sinc-bloqueio"
      log "Resolvido a favor do GitHub. A versão anterior do computador está no ramo salvo/computador-$quando."
      echo "Pronto: a pasta agora é igual ao GitHub. A versão anterior do computador ficou guardada (ramo salvo/computador-$quando)." ;;
    computador)
      gitp rebase --abort >/dev/null 2>&1
      gitp add -A
      if [ -n "$(gitp diff --cached --name-only)" ]; then
        if ! guarda; then gitp reset -q; echo "A guarda impediu o envio:"; echo "$GUARDA_MSG"; return 1; fi
        gitp commit -q -m "Computador: versão escolhida como a certa" -m "[sincronizador]"
      fi
      if ! gitp merge-base --is-ancestor "origin/$RAMO" HEAD; then
        gitp merge -q -s ours --no-edit -m "Computador: versão do computador mantida no conflito [sincronizador]" "origin/$RAMO"
      fi
      rm -f "$G/sinc-bloqueio"
      log "Resolvido a favor do computador."
      echo "Pronto: a versão do computador vale. Ela vai para o GitHub no próximo ciclo." ;;
    *) echo "Use: resolver github | resolver computador"; return 1 ;;
  esac
}

com_trava() { exec 9>"/tmp/sincronizador.trava"; flock 9; "$@"; flock -u 9; }

case "${1:-laco}" in
  laco)
    carregar_token
    if [ "${SINC_ATIVO:-1}" = "0" ]; then log "Sincronizador desligado (SINC_ATIVO=0)."; estado "DESLIGADA" "SINC_ATIVO=0 no .env."; escrever_status 2>/dev/null; exec sleep infinity; fi
    [ -z "${SINC_RECARREGADO:-}" ] && rm -f "$G/sinc-reiniciar-imagem"
    log "Sincronizador iniciado (a cada ${INTERVALO}s; repositório $REPO, ramo $RAMO; token: $([ -n "$TOKEN" ] && echo configurado || echo ausente, só recebe))."
    while true; do
      REINICIAR=""; com_trava ciclo
      if [ -n "$REINICIAR" ] && [ -x /usr/local/bin/sincronizar ]; then log "O sincronizador foi atualizado pelo GitHub; recarregando."; SINC_RECARREGADO=1 exec /usr/local/bin/sincronizar laco; fi
      sleep "$INTERVALO"
    done ;;
  ciclo|agora) com_trava ciclo; cat "$ST" ;;
  status) cat "$ST" 2>/dev/null || echo "Ainda sem status."; echo; tail -n 15 "$LOG" 2>/dev/null ;;
  pausar) mkdir -p "$G"; touch "$G/sinc-pausa"; log "Sincronização pausada."; com_trava ciclo >/dev/null; echo "Pausada." ;;
  retomar) rm -f "$G/sinc-pausa"; log "Sincronização retomada."; com_trava ciclo ;;
  resolver) shift; com_trava resolver "${1:-}" && com_trava ciclo ;;
  *) echo "Uso: sincronizar [agora | status | pausar | retomar | resolver github | resolver computador]"; exit 1 ;;
esac
