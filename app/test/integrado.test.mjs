// Modo integrado (padrão desde a v1.9): o Conecta não concorre com o Meu SUS Digital, o Colo de Mãe e o e-SUS APS.
// Portal com login, agenda da APS, inscrição pública, registro clínico, notificação de violência e mensagens à cidadã
// ficam desligados e respondem com os canais oficiais. Continuam: pedido de contato sigiloso, teleinterconsulta,
// importação da busca ativa do Colo de Mãe e a área da equipe.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cpfTeste } from './util.mjs';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORTA = 27000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORTA}`;
let proc, dir;
const esperar = async url => { for (let i = 0; i < 100; i++) { try { const r = await fetch(url); if (r.ok) return; } catch {} await new Promise(r => setTimeout(r, 100)); } throw new Error('Não subiu'); };
class Cliente {
  constructor() { this.cookie = ''; }
  async req(metodo, caminho, corpo) {
    const h = { 'X-Cliente': 'teste' }; if (corpo) h['Content-Type'] = 'application/json'; if (this.cookie) h.Cookie = this.cookie;
    const r = await fetch(BASE + caminho, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) { const v = sc.split(';')[0]; this.cookie = v.endsWith('=') ? '' : v; }
    return { status: r.status, corpo: await r.json().catch(() => null) };
  }
}
const ok = (r, st = 200) => { assert.equal(r.status, st, JSON.stringify(r.corpo)); return r.corpo; };

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-int-'));
  const env = { ...process.env, PORT: String(PORTA), DATA_DIR: dir, ADMIN_SENHA: 'admin-int-123', BACKUP_ATRASO_MS: '999999', CONTAS_TESTE: '1', CONTAS_TESTE_EMAIL: 'teste@exemplo.org', CONTAS_TESTE_SENHA_SERVICO: 'servico-teste-1', CONTAS_TESTE_SENHA_CIDADA: 'cidada-teste-1' };
  env.MODO_INTEGRADO = '1'; // modo enxuto (o padrão desde a v1.14 é o modo completo)
  proc = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: raiz, stdio: 'pipe', env });
  await esperar(BASE + '/api/saude');
});
after(() => { proc && proc.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });

test('área pública informa o modo integrado e os canais oficiais', async () => {
  const p = ok(await new Cliente().req('GET', '/api/publico'));
  assert.equal(p.integrado, true);
  assert.equal(p.canais.meuSus.url, 'https://meususdigital.saude.gov.br');
  assert.equal(p.canais.coloDeMae.telefone, '155');
});

test('Portal com login, pedido comum e inscrição pública respondem com o canal oficial', async () => {
  const c = new Cliente();
  const un = ok(await c.req('GET', '/api/publico')).unidades[0].id;
  for (const [m, u, b] of [['POST', '/api/portal/entrar', { documento: 'teste@exemplo.org', senha: 'cidada-teste-1' }], ['POST', '/api/portal/ativar', { documento: '1' }],
    ['POST', '/api/publico/solicitacao', { un, nome: 'Maria', tel: '87999990000', assunto: 'prenatal', lgpd: true }]]) {
    const r = await c.req(m, u, b); assert.equal(r.status, 410, u); assert.match(r.corpo.erro, /Meu SUS Digital/);
  }
  // o pedido de contato sigiloso continua: não há canal oficial equivalente para a unidade procurar a mulher com cuidado
  ok(await c.req('POST', '/api/publico/solicitacao', { un, nome: 'Flor', tel: '87999990001', assunto: 'violencia', sigiloso: true, lgpd: true }), 201);
});

test('equipe: agenda da APS, registro clínico e notificação desligados; Colo de Mãe e área da equipe seguem', async () => {
  const adm = new Cliente(); ok(await adm.req('POST', '/api/entrar', { login: 'admin', senha: 'admin-int-123' }));
  const eu = ok(await adm.req('GET', '/api/eu')); assert.equal(eu.integrado, true);
  assert.equal((await adm.req('GET', '/api/agenda?un=x')).status, 410, 'agenda da APS fica no PEC e no Meu SUS Digital');
  const cfg = ok(await adm.req('GET', '/api/config')); const un = Object.keys(cfg.unidades)[0];
  const cpf = cpfTeste(77);
  ok(await adm.req('PUT', '/api/doc/pacientes/p-int-1', { nome: 'Ana Integrada', nasc: '1994-02-02', un, cpf, gestante: { dum: Date.now() - 10 * 7 * 864e5 } }));
  const r = await adm.req('PUT', '/api/doc/cuidados/c-int-1', { pac: 'p-int-1', tipo: 'consulta_prenatal', data: '2026-11-01', valor: { pa: '110/70' } });
  assert.equal(r.status, 410); assert.match(r.corpo.erro, /PEC/);
  const est = ok(await adm.req('GET', '/api/estado'));
  const [sid] = Object.entries(est.solicitacoes).find(([, s]) => s.sigiloso);
  const n = await adm.req('POST', '/api/solicitacoes/' + sid + '/notificacao', { tipos: ['fisica'] });
  assert.equal(n.status, 410); assert.match(n.corpo.erro, /Sinan/);
  const integ = ok(await adm.req('GET', '/api/integracoes'));
  assert.equal(integ.integrado, true); assert.equal(integ.cuidado.gravacaoPermitida, false, 'gravação desligada por padrão');
  // a busca ativa do Colo de Mãe continua chegando à unidade
  const res = await fetch(BASE + '/api/colodemae/importar?un=' + un, { method: 'POST', headers: { 'X-Cliente': 'teste', Cookie: adm.cookie, 'Content-Type': 'text/csv' }, body: 'nome;cpf\nAna Integrada;' + cpf + '\n' });
  assert.equal(res.status, 200); assert.equal((await res.json()).comCadastro, 1);
});

test('conta de teste: só a do serviço; a cidadã de teste não é criada no modo integrado', async () => {
  ok(await new Cliente().req('POST', '/api/entrar', { login: 'teste@exemplo.org', senha: 'servico-teste-1' }));
  const est = ok(await (async () => { const a = new Cliente(); ok(await a.req('POST', '/api/entrar', { login: 'admin', senha: 'admin-int-123' })); return a.req('GET', '/api/estado'); })());
  assert.equal(est.pacientes['p-teste-cidada'], undefined);
});
