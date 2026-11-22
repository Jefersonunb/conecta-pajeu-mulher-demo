// PEC de teste: imita a API de recebimento de fichas do e-SUS APS PEC. Usado só pelos testes automatizados.
// NÃO é o PEC. Ele faz o login com credencial de integração, recebe o arquivo .esus,
// decodifica o Thrift com os esquemas oficiais e aplica as regras do dicionário que o app conhece.
// Responde 201 quando a ficha passa e 400 com a lista de problemas quando não passa.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { lerArquivo, validar } from '../lib/ledi.js';

function multipart(req, corpo) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(req.headers['content-type'] || '');
  if (!m) return {};
  const limite = Buffer.from('--' + (m[1] || m[2]));
  const partes = {}; let i = corpo.indexOf(limite);
  while (i >= 0) {
    const ini = i + limite.length; if (corpo.slice(ini, ini + 2).toString() === '--') break;
    const fimCab = corpo.indexOf('\r\n\r\n', ini); if (fimCab < 0) break;
    const cab = corpo.slice(ini, fimCab).toString('utf8');
    const prox = corpo.indexOf(limite, fimCab); if (prox < 0) break;
    const dados = corpo.slice(fimCab + 4, prox - 2);
    const nome = /name="([^"]+)"/.exec(cab); const arq = /filename="([^"]*)"/.exec(cab);
    if (nome) partes[nome[1]] = arq ? { arquivo: arq[1], dados } : dados.toString('utf8');
    i = prox;
  }
  return partes;
}
const ler = req => new Promise((ok, falha) => { const p = []; let n = 0; req.on('data', c => { n += c.length; if (n > 5e6) { req.destroy(); falha(new Error('grande')); } else p.push(c); }); req.on('end', () => ok(Buffer.concat(p))); req.on('error', falha); });
const resp = (res, st, txt, extra = {}) => { res.writeHead(st, { 'Content-Type': 'text/plain; charset=utf-8', ...extra }); res.end(txt); };

/** Cria o tratador do PEC simulado. `caminho` é a rota sem o prefixo (ex.: "/api/recebimento/login"). */
export function criarPecSimulado({ usuario = 'integracao', senha = 'integracao', dir } = {}) {
  if (dir) fs.mkdirSync(dir, { recursive: true });
  const sessoes = new Set();
  const recebidas = [];
  return async function tratar(req, res, caminho) {
    try {
      if (req.method === 'GET' && (caminho === '/' || caminho === '' || caminho === '/recebidas')) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(JSON.stringify({ servico: 'PEC simulado (validador LEDI) — não é o e-SUS APS PEC', recebidas: recebidas.slice(-50) }, null, 2));
      }
      if (req.method === 'POST' && caminho === '/api/recebimento/login') {
        const p = multipart(req, await ler(req));
        if (p.usuario !== usuario || p.senha !== senha) return resp(res, 400, 'Credencial inválida');
        const id = crypto.randomBytes(16).toString('hex'); sessoes.add(id);
        return resp(res, 200, 'OK', { 'Set-Cookie': `JSESSIONID=${id}; Path=/; HttpOnly` });
      }
      if (req.method === 'POST' && caminho === '/api/v1/recebimento/ficha') {
        const sid = /JSESSIONID=([a-f0-9]+)/.exec(req.headers.cookie || '');
        if (!sid || !sessoes.has(sid[1])) return resp(res, 401, 'Sessão inválida: faça o login antes');
        const p = multipart(req, await ler(req));
        const f = p.ficha;
        if (!f || !f.dados) return resp(res, 400, 'Campo "ficha" ausente');
        let lido;
        try { lido = lerArquivo(f.dados); } catch (e) { return resp(res, 500, 'Erro ao desserializar a ficha: ' + e.message); }
        const erros = validar(lido.transporte, lido.master);
        if (f.arquivo !== lido.transporte.uuidDadoSerializado + '.esus') erros.push('O nome do arquivo deve ser <uuidDadoSerializado>.esus');
        recebidas.push({ at: new Date().toISOString(), arquivo: f.arquivo, uuid: lido.transporte.uuidDadoSerializado, cnes: lido.transporte.cnesDadoSerializado, ibge: lido.transporte.codIbge, aceita: !erros.length, erros });
        if (erros.length) return resp(res, 400, 'Ficha recusada:\n- ' + erros.join('\n- '));
        if (dir) fs.writeFileSync(path.join(dir, path.basename(f.arquivo)), f.dados);
        return resp(res, 201, 'Ficha recebida');
      }
      resp(res, 404, 'Não encontrado');
    } catch (e) { resp(res, 500, 'Erro interno: ' + e.message); }
  };
}

// Execução direta: node tools/pec-simulado.js (PORT, PEC_SIM_USUARIO, PEC_SIM_SENHA, DATA_DIR)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const PORT = Number(process.env.PORT || 8080);
  const usuario = process.env.PEC_SIM_USUARIO || 'integracao';
  const tratar = criarPecSimulado({ usuario, senha: process.env.PEC_SIM_SENHA || 'integracao', dir: process.env.DATA_DIR || path.join(process.cwd(), 'dados-pec') });
  http.createServer((req, res) => tratar(req, res, new URL(req.url, 'http://x').pathname))
    .listen(PORT, () => console.log(`PEC simulado (validador LEDI) em http://localhost:${PORT} · usuário "${usuario}"`));
}
