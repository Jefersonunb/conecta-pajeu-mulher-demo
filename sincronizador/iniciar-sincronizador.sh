#!/bin/sh
# Ponto de entrada do container: usa sempre a versão do sincronizador que está na pasta do projeto,
# para que uma atualização vinda do GitHub valha sem reconstruir a imagem.
S=/projeto/sincronizador/sincronizar.sh
[ -f "$S" ] || S=/usr/local/share/sincronizar.sh
if [ "${1:-laco}" = laco ]; then
  cp "$S" /tmp/sincronizar-laco.sh 2>/dev/null || cp /usr/local/share/sincronizar.sh /tmp/sincronizar-laco.sh
  exec bash /tmp/sincronizar-laco.sh laco
fi
exec bash "$S" "$@"
