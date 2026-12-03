#!/usr/bin/env bash
# Teste do sincronizador com um "GitHub" local (repositório bare) e um docker simulado.
# Uso: bash sincronizador/teste.sh
set -uo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
SINC="$AQUI/sincronizar.sh"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
FALHAS=0; OK=0
confere() { if eval "$2"; then OK=$((OK+1)); echo "ok   - $1"; else FALHAS=$((FALHAS+1)); echo "FALHA - $1"; fi; }

# docker simulado: registra construções, entrega docker diff e arquivos "do container"
F="$T/docker"; mkdir -p "$F/bin" "$F/ctr"
cat > "$F/bin/docker" <<'EOF'
#!/usr/bin/env bash
# docker simulado: o "container" é a pasta $F/ctr/app; "up" recria o container a partir da pasta do projeto
F="$(dirname "$(dirname "$0")")"
if [ "$1" = compose ]; then
  shift; while [[ "$1" == -* ]]; do shift 2; done
  case "$1" in
    ps) [ -f "$F/rodando" ] && cat "$F/cid"; exit 0 ;;
    up) [ -f "$F/falhar" ] && exit 1; echo "${FHIR_URL:-}" >> "$F/construcoes";         rm -rf "$F/ctr/app"; mkdir -p "$F/ctr/app"
        for x in server.js package.json lib tools public; do [ -e "$PROJETO/app/$x" ] && cp -r "$PROJETO/app/$x" "$F/ctr/app/"; done
        echo "cid$RANDOM$RANDOM" > "$F/cid"; exit 0 ;;
  esac; exit 0
fi
case "$1" in
  inspect) case "$3" in *Health*) cat "$F/saude" 2>/dev/null || echo healthy ;; *Running*) echo true ;; *) echo "FHIR_URL=http://fhir:8080/fhir"; echo "PORT=8080" ;; esac ;;
  exec) shift 2; if [ "$1" = sh ]; then c="${3//\/app/$F/ctr/app}"; bash -c "$c"; elif [ "$1" = test ]; then test -f "$F/ctr$3"; fi ;;
  cp) src="${2#*:}"; cp "$F/ctr$src" "$3" ;;
esac
EOF
chmod +x "$F/bin/docker"
export PATH="$F/bin:$PATH"

# "GitHub": repositório bare com uma versão inicial
GH="$T/github.git"; W="$T/editor-github"
git init -q --bare -b main "$GH"
git clone -q "$GH" "$W" 2>/dev/null
cd "$W"; git config user.name Pessoa; git config user.email pessoa@exemplo
mkdir -p app/lib app/public docs; echo 'console.log(1)' > app/server.js; echo 'a=1' > app/lib/x.js; echo 'linha 1' > app/public/a.js
echo 'demo v1' > docs/index.html; echo 'services: {}' > docker-compose.yml; printf '.env\n' > .gitignore
git add -A; git commit -q -m v1; echo 'a=2' > app/lib/x.js; git commit -qam v2; git push -q origin main
cd "$T"

# pasta do computador = v2 sem .git, com .env e arquivos locais
P="$T/pc"; mkdir -p "$P"; git -C "$W" archive HEAD | tar -x -C "$P"
cat > "$P/.env" <<'EOF'
CONTAS_TESTE_EMAIL=pessoa.real@exemplo.org
CONTAS_TESTE_SENHA_SERVICO=MinhaSenhaReal9
SALA_TERMOS_PROIBIDOS=termoproibido,outrotermo
PORTA=8080
EOF
echo pacote > "$P/atualizacao-v1.tgz"; echo anotacao > "$P/minhas-notas.txt"
# container já rodando com a versão da pasta
mkdir -p "$F/ctr"; cp -r "$P/app" "$F/ctr/app"; echo cid-inicial > "$F/cid"; touch "$F/rodando"
touch "$F/rodando"

export PROJETO="$P" SINC_REPO="$GH" SINC_GITHUB_TOKEN="tok-falso-123456" SINC_INTERVALO=1
ciclo() { bash "$SINC" ciclo > "$T/saida" 2>&1; }
estado() { head -1 "$P/sincronizacao-status.txt"; }
no_github() { git -C "$W" pull -q origin main 2>/dev/null; }
construcoes() { wc -l < "$F/construcoes" 2>/dev/null || echo 0; }

# 1. primeira execução
ciclo
confere "primeira execução encontra a linha de base (v2)" '[ "$(git -C "$P" log -1 --format=%s)" = v2 ]'
confere "estado OK" '[ "$(estado)" = "Estado: OK" ]'
confere "confere o container na primeira vez, preservando o FHIR_URL" '[ "$(construcoes)" -eq 1 ] && grep -q fhir "$F/construcoes"'
confere "arquivos locais soltos ficam fora" 'grep -q "^/minhas-notas.txt" "$P/.git/info/exclude"'
ciclo
confere "sem mudança, não reconstrói" '[ "$(construcoes)" -eq 1 ]'

# 2. computador -> GitHub
echo 'a=3' > "$P/app/lib/x.js"; ciclo; no_github
confere "edição no computador chega ao GitHub" '[ "$(cat "$W/app/lib/x.js")" = a=3 ]'
confere "commit marcado como do sincronizador" 'git -C "$W" log -1 --format=%B | grep -q "\[sincronizador\]"'
confere "edição no computador reconstrói o container" '[ "$(construcoes)" -eq 2 ]'
confere ".env, .tgz e notas não vão ao GitHub" '[ ! -e "$W/.env" ] && [ ! -e "$W/atualizacao-v1.tgz" ] && [ ! -e "$W/minhas-notas.txt" ]'

# 3. GitHub -> computador
echo 'linha 1 (GitHub)' > "$W/app/public/a.js"; git -C "$W" commit -qam "edição no GitHub"; git -C "$W" push -q origin main
ciclo
confere "edição no GitHub chega à pasta" '[ "$(cat "$P/app/public/a.js")" = "linha 1 (GitHub)" ]'
confere "edição no GitHub reconstrói o container" '[ "$(construcoes)" -eq 3 ]'
echo 'demo v2' > "$W/docs/index.html"; git -C "$W" commit -qam "Demonstração regerada"; git -C "$W" push -q origin main
ciclo
confere "mudança só na demonstração chega, sem reconstruir" '[ "$(cat "$P/docs/index.html")" = "demo v2" ] && [ "$(construcoes)" -eq 3 ]'

# 4. container -> computador -> GitHub (trabalhando dentro do container)
nb=$(construcoes)
echo 'editado no container' > "$F/ctr/app/public/a.js"; mkdir -p "$F/ctr/app/lib/novo"; echo 'novo' > "$F/ctr/app/lib/novo/n.js"
ciclo; no_github
confere "edição no container volta para a pasta" '[ "$(cat "$P/app/public/a.js")" = "editado no container" ]'
confere "edição no container chega ao GitHub" '[ "$(cat "$W/app/public/a.js")" = "editado no container" ] && [ -e "$W/app/lib/novo/n.js" ]'
confere "edição feita no container não reconstrói o container" '[ "$(construcoes)" -eq "$nb" ]'
rm -f "$F/ctr/app/lib/novo/n.js"; ciclo; no_github
confere "arquivo apagado no container some da pasta e do GitHub" '[ ! -e "$P/app/lib/novo/n.js" ] && [ ! -e "$W/app/lib/novo/n.js" ] && [ "$(construcoes)" -eq "$nb" ]'
echo 'mudou no GitHub' > "$W/app/public/a.js"; git -C "$W" commit -qam "GitHub mexe em a.js"; git -C "$W" push -q origin main
touch "$F/falhar"; ciclo; rm -f "$F/falhar"
confere "versão nova do GitHub não é desfeita pelo container antigo" '[ "$(cat "$P/app/public/a.js")" = "mudou no GitHub" ]'
rm -f "$P/.git/sinc-falhou"; ciclo; no_github
confere "depois, o container recebe a versão do GitHub" '[ "$(cat "$F/ctr/app/public/a.js")" = "mudou no GitHub" ] && [ "$(cat "$W/app/public/a.js")" = "mudou no GitHub" ]'

# 5. guarda
echo 'const s = "MinhaSenhaReal9"' > "$P/app/lib/y.js"; ciclo
confere "senha do .env bloqueia o envio" '[ "$(estado)" = "Estado: BLOQUEADO" ] && grep -q CONTAS_TESTE_SENHA_SERVICO "$P/sincronizacao-status.txt"'
confere "status não mostra o valor secreto" '! grep -q MinhaSenhaReal9 "$P/sincronizacao-status.txt" "$P/sincronizacao.log"'
no_github; confere "nada foi enviado" '[ ! -e "$W/app/lib/y.js" ]'
echo 'texto com TermoProibido' > "$P/app/lib/y.js"; ciclo
confere "termo proibido bloqueia (sem diferenciar maiúsculas)" '[ "$(estado)" = "Estado: BLOQUEADO" ] && grep -q "termo proibido" "$P/sincronizacao-status.txt"'
echo 'contato: pessoa.real@exemplo.org' > "$P/app/lib/y.js"; ciclo
confere "e-mail pessoal do .env bloqueia" '[ "$(estado)" = "Estado: BLOQUEADO" ]'
echo 'const ok = 1' > "$P/app/lib/y.js"; ciclo; no_github
confere "corrigido, o envio segue sozinho" '[ "$(estado)" = "Estado: OK" ] && [ -e "$W/app/lib/y.js" ]'

# 6. sem token: guarda no computador e espera
SINC_GITHUB_TOKEN="" ; export SINC_GITHUB_TOKEN
echo 'b=1' > "$P/app/lib/z.js"; ciclo; no_github
confere "sem token: commit fica no computador" '[ "$(estado)" = "Estado: AGUARDANDO TOKEN" ] && [ ! -e "$W/app/lib/z.js" ]'
export SINC_GITHUB_TOKEN="tok-falso-123456"; ciclo; no_github
confere "com token: o que estava guardado é enviado" '[ -e "$W/app/lib/z.js" ]'

# 6b. token no arquivo token-github.txt (sem .env)
SINC_GITHUB_TOKEN="" ; export SINC_GITHUB_TOKEN
printf '\xEF\xBB\xBFtok-falso-arquivo-987\r\n' > "$P/token-github.txt"
echo 'b=2' > "$P/app/lib/z.js"; ciclo; no_github
confere "token lido do token-github.txt" '[ "$(cat "$W/app/lib/z.js")" = b=2 ] && [ "$(estado)" = "Estado: OK" ]'
confere "token-github.txt nunca vai ao GitHub" '[ ! -e "$W/token-github.txt" ]'
echo 'x = "tok-falso-arquivo-987"' > "$P/app/lib/vaza.js"; ciclo
confere "valor do token-github.txt também é bloqueado" '[ "$(estado)" = "Estado: BLOQUEADO" ]'
rm -f "$P/app/lib/vaza.js" "$P/token-github.txt"; export SINC_GITHUB_TOKEN="tok-falso-123456"; ciclo

# 6c. chave da Azure: o arquivo e o valor nunca vão ao GitHub
printf 'abcdefghij0123456789CHAVEFALSA\nbrazilsouth\n' > "$P/azure-fala.txt"
echo 'k = "abcdefghij0123456789CHAVEFALSA"' > "$P/app/lib/azvaza.js"; ciclo
confere "chave da Azure num arquivo bloqueia o envio" '[ "$(estado)" = "Estado: BLOQUEADO" ] && grep -q "chave da Azure" "$P/sincronizacao-status.txt"'
rm -f "$P/app/lib/azvaza.js"; ciclo; no_github
confere "azure-fala.txt nunca vai ao GitHub" '[ "$(estado)" = "Estado: OK" ] && [ ! -e "$W/azure-fala.txt" ]'
rm -f "$P/azure-fala.txt"

# 7. edições em arquivos diferentes nos dois lados ao mesmo tempo
echo 'lado computador' > "$P/app/lib/c.js"; echo 'lado github' > "$W/app/lib/g.js"; git -C "$W" add -A; git -C "$W" commit -qm g; git -C "$W" push -q origin main
ciclo; no_github
confere "edições simultâneas em arquivos diferentes se juntam" '[ -e "$P/app/lib/g.js" ] && [ -e "$W/app/lib/c.js" ] && [ "$(estado)" = "Estado: OK" ]'

# 8. conflito e escolha
echo 'versão computador' > "$P/app/lib/x.js"; echo 'versão github' > "$W/app/lib/x.js"; git -C "$W" commit -qam conflito; git -C "$W" push -q origin main
ciclo
confere "conflito para a sincronização sem perder nada" '[ "$(estado)" = "Estado: CONFLITO" ] && [ "$(cat "$P/app/lib/x.js")" = "versão computador" ]'
ciclo; confere "continua parado até a escolha" '[ "$(estado)" = "Estado: ESPERANDO ESCOLHA" ]'
bash "$SINC" resolver computador > "$T/saida" 2>&1; no_github
confere "resolver computador: GitHub fica com a versão do computador" '[ "$(cat "$W/app/lib/x.js")" = "versão computador" ] && [ "$(estado)" = "Estado: OK" ]'
echo 'de novo computador' > "$P/app/lib/x.js"; echo 'de novo github' > "$W/app/lib/x.js"; git -C "$W" commit -qam conflito2; git -C "$W" push -q origin main
ciclo; bash "$SINC" resolver github > "$T/saida" 2>&1
confere "resolver github: pasta fica igual ao GitHub" '[ "$(cat "$P/app/lib/x.js")" = "de novo github" ]'
confere "a versão do computador fica guardada num ramo salvo/" 'git -C "$P" branch --list "salvo/*" | grep -q salvo && git -C "$P" show "$(git -C "$P" branch --list "salvo/*" --format="%(refname:short)" | head -1):app/lib/x.js" | grep -q "de novo computador"'

# 9. falha na construção: container anterior fica, não tenta de novo a mesma versão
touch "$F/falhar"; antes=$(construcoes)
echo 'quebrado' > "$W/app/server.js"; git -C "$W" commit -qam quebra; git -C "$W" push -q origin main
ciclo
confere "falha na construção aparece no status" '[ "$(estado)" = "Estado: FALHA NA RECONSTRUÇÃO" ]'
n1=$(grep -c "Reconstruindo" "$P/sincronizacao.log"); ciclo; n2=$(grep -c "Reconstruindo" "$P/sincronizacao.log")
confere "não insiste na mesma versão" '[ "$n1" -eq "$n2" ] && [ "$(estado)" = "Estado: FALHA NA RECONSTRUÇÃO" ]'
rm -f "$F/falhar"; echo 'consertado' > "$W/app/server.js"; git -C "$W" commit -qam conserto; git -C "$W" push -q origin main
ciclo; confere "versão seguinte constrói de novo" '[ "$(estado)" = "Estado: OK" ] && [ "$(construcoes)" -gt "$antes" ]'

# 10. pausa
bash "$SINC" pausar > /dev/null 2>&1; echo 'pausado' > "$P/app/lib/p.js"; ciclo; no_github
confere "pausado: nada sai" '[ ! -e "$W/app/lib/p.js" ] && [ "$(estado)" = "Estado: PAUSADA" ]'
bash "$SINC" retomar > /dev/null 2>&1; no_github
confere "retomado: segue" '[ -e "$W/app/lib/p.js" ]'

# 11. pasta diferente de qualquer versão: espera a escolha
P2="$T/pc2"; mkdir -p "$P2"; git -C "$W" archive HEAD | tar -x -C "$P2"; echo 'mexido' >> "$P2/app/server.js"
PROJETO="$P2" bash "$SINC" ciclo > "$T/saida" 2>&1
confere "pasta divergente na primeira vez: espera escolha, sem enviar" 'head -1 "$P2/sincronizacao-status.txt" | grep -q "ESPERANDO ESCOLHA" && grep -q "app/server.js" "$P2/sincronizacao-status.txt"'
no_github; confere "GitHub intacto" '! grep -q mexido "$W/app/server.js"'

# 13. .git/config zerado (desligamento no meio da gravação): conserta sozinho
head -c 280 /dev/zero > "$P/.git/config"; head -c 116 /dev/zero > "$P/.git/FETCH_HEAD"
echo 'depois do apagão' > "$P/app/lib/q.js"; ciclo; no_github
confere ".git/config zerado é consertado e a sincronização segue" '[ "$(estado)" = "Estado: OK" ] && [ -e "$W/app/lib/q.js" ] && grep -q "Repositório consertado" "$P/sincronizacao.log"'

# 12. o token nunca fica gravado no repositório
confere "token não fica no .git/config" '! grep -rq "tok-falso" "$P/.git/config"'

echo; echo "$OK passaram, $FALHAS falharam"
[ "$FALHAS" -eq 0 ]
