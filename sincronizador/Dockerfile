# Sincronizador: mantém a pasta do computador, o container do app e o GitHub iguais.
FROM docker:27-cli
RUN apk add --no-cache bash git coreutils util-linux findutils grep tzdata
COPY sincronizar.sh /usr/local/share/sincronizar.sh
COPY iniciar-sincronizador.sh /usr/local/bin/sincronizar
RUN chmod +x /usr/local/bin/sincronizar
WORKDIR /projeto
ENTRYPOINT ["sincronizar"]
CMD ["laco"]
