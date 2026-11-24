// Gera a demonstração estática (GitHub Pages) em ../docs:
// o servidor do sistema empacotado para o navegador + os arquivos públicos do app.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const aqui = path.dirname(fileURLToPath(import.meta.url));
const app = path.join(aqui, '..', 'app');
const saida = path.join(aqui, '..', 'docs');
const shim = n => path.join(aqui, 'shims', n);
const ALIAS = { 'node:sqlite': 'sqlite.js', 'node:http': 'http.js', 'node:net': 'net.js', 'node:fs': 'fs.js', 'node:crypto': 'crypto.js', 'node:url': 'url.js', 'node:zlib': 'indisponivel.js', 'node:https': 'indisponivel.js', 'node:tls': 'indisponivel.js' };

fs.rmSync(saida, { recursive: true, force: true });
fs.cpSync(path.join(app, 'public'), saida, { recursive: true });
fs.rmSync(path.join(saida, 'sw.js'), { force: true });

await esbuild.build({
  entryPoints: [path.join(app, 'server.js')], bundle: true, format: 'esm', platform: 'browser', target: 'es2022',
  outfile: path.join(saida, 'servidor.js'), minify: true, legalComments: 'none', logLevel: 'warning',
  inject: [shim('globais.js')],
  plugins: [{
    name: 'demo', setup(b) {
      b.onResolve({ filter: /^node:(sqlite|http|net|fs|crypto|url|zlib|https|tls)$/ }, a => ({ path: shim(ALIAS[a.path]) }));
      b.onResolve({ filter: /^node:path$/ }, () => ({ path: path.join(aqui, 'node_modules', 'path-browserify', 'index.js') }));
      b.onResolve({ filter: /(^|\/)push\.js$/ }, a => a.importer.startsWith(app) ? { path: shim('push.js') } : undefined);
    }
  }]
});

fs.mkdirSync(path.join(saida, 'vendor'), { recursive: true });
for (const f of ['sql-wasm.js', 'sql-wasm.wasm']) fs.copyFileSync(path.join(aqui, 'node_modules', 'sql.js', 'dist', f), path.join(saida, 'vendor', f));
fs.copyFileSync(path.join(aqui, 'demo-shim.js'), path.join(saida, 'demo-shim.js'));
fs.writeFileSync(path.join(saida, '.nojekyll'), '');

// Páginas: o shim entra antes dos scripts do app; sem service worker e sem avisos push
const CSS = '<style>#faixa-demo .demo-acoes{display:inline-flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 6px;max-width:100%}#faixa-demo .demo-acoes button{font:700 13px/1 inherit;font-family:inherit;margin:2px 2px;padding:5px 10px;border-radius:999px;border:2px solid #1d1a12;background:#fff8e6;color:#1d1a12;cursor:pointer}#faixa-demo .demo-acoes button:hover{background:#fff}#faixa-demo .demo-acoes button:focus-visible{outline:3px solid #23409A;outline-offset:2px}</style>';
for (const pagina of ['index.html', 'sala.html']) {
  const arq = path.join(saida, pagina); let h = fs.readFileSync(arq, 'utf8');
  const i = h.indexOf('<script src="js/'); if (i < 0) throw new Error('scripts não encontrados em ' + pagina);
  h = h.slice(0, i) + '<script src="demo-shim.js"></script>\n' + h.slice(i);
  h = h.replace('</head>', CSS + '\n</head>');
  fs.writeFileSync(arq, h);
}
const troca = (rel, de, para) => { const arq = path.join(saida, rel); const s = fs.readFileSync(arq, 'utf8'); if (!s.includes(de)) throw new Error('trecho não encontrado em ' + rel + ': ' + de); fs.writeFileSync(arq, s.replace(de, para)); };
troca('js/acoes.js', "navigator.serviceWorker.register('sw.js')", "Promise.reject()");
troca('js/base.js', "const pushSuportado = () => 'serviceWorker' in navigator", "const pushSuportado = () => !window.__DEMO_ESTATICA && 'serviceWorker' in navigator");
console.log('Demonstração estática gerada em', saida);
