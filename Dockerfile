# Conecta Pajeú Mulher — imagem do app (sem dependências externas)
FROM node:22-alpine
WORKDIR /app
# /app pertence ao usuário node para permitir trabalhar direto no container (docker exec, VS Code, Docker Desktop);
# o sincronizador leva essas edições para a pasta e para o GitHub.
ENV NODE_ENV=production PORT=8080 DATA_DIR=/dados
COPY --chown=node:node app/package.json ./
COPY --chown=node:node app/server.js ./
COPY --chown=node:node app/lib ./lib
COPY --chown=node:node app/tools ./tools
COPY --chown=node:node app/public ./public
RUN mkdir -p /dados && chown -R node:node /dados /app
USER node
EXPOSE 8080
VOLUME ["/dados"]
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:8080/api/saude >/dev/null || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server.js"]
