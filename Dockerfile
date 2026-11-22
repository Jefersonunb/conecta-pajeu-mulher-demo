# Conecta Pajeú Mulher — imagem do app (sem dependências externas)
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080 DATA_DIR=/dados
COPY app/package.json ./
COPY app/server.js ./
COPY app/lib ./lib
COPY app/tools ./tools
COPY app/public ./public
RUN mkdir -p /dados && chown -R node:node /dados
USER node
EXPOSE 8080
VOLUME ["/dados"]
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:8080/api/saude >/dev/null || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server.js"]
