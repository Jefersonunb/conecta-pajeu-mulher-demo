# Imagens do Guia de navegação

As imagens de `app/public/img/guia/` mostram as telas com dados fictícios. Para refazê-las depois de mudar uma tela:

1. Suba um servidor vazio, com as contas de teste: `PORT=18081 MODO_INTEGRADO=0 CONTAS_TESTE=1 DATA_DIR=$(mktemp -d) node server.js` (na pasta `app`).
2. Crie os dados fictícios: `node tools/guia-telas/semear.mjs http://localhost:18081`.
3. Capture: `python3 tools/guia-telas/capturar.py http://localhost:18081 /tmp/telas` (precisa do Playwright para Python).
4. Converta para WebP com 960 × 600 e qualidade 72, com o mesmo nome usado em `public/js/guia-pagina.js` (lista `IMGS`).
