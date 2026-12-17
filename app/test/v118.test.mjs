// v1.18: protocolos versionados, encaminhamento à especializada, cifra por campo, trilha de auditoria encadeada,
// motivo de acesso e cadastro com nome social e raça/cor.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { cnsTeste } from './util.mjs';
import '../public/js/regras-cuidado.js';
const RC = globalThis.REGRAS_CUIDADO;

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-v118-'));
const porta = 19900 + Math.floor(Math.random() * 90), base = `http://127.0.0.1:${porta}`;
let proc, cookie = '';
const req = async (metodo, caminho, corpo) => {
  const r = await fetch(base + caminho, { method: metodo, headers: { 'X-Cliente': 't', ...(corpo ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
  return { status: r.status, corpo: await r.json().catch(() => null) };
};
const ok = (r, st = 200) => { assert.equal(r.status, st, JSON.stringify(r.corpo)); return r.corpo; };

before(async () => {
  proc = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: raiz, stdio: 'pipe', env: { ...process.env, MODO_INTEGRADO: '0', PORT: String(porta), DATA_DIR: dir, ADMIN_SENHA: 'admin-v118-senha', BACKUP_ATRASO_MS: '999999', CONTAS_TESTE: '0', CHAVE_DADOS: 'chave-dos-dados-sensiveis-teste' } });
  for (let i = 0; i < 80; i++) { try { await fetch(base + '/api/saude'); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
  const r = await fetch(base + '/api/entrar', { method: 'POST', headers: { 'X-Cliente': 't', 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'admin', senha: 'admin-v118-senha' }) });
  assert.equal(r.status, 200); cookie = r.headers.get('set-cookie').split(';')[0];
});
after(() => { proc.kill(); fs.rmSync(dir, { recursive: true, force: true }); });

test('regras leem os parâmetros do protocolo e guardam a versão', () => {
  assert.equal(RC.classificarPA(140, 80, false), 'atencao'); assert.equal(RC.classificarPA(160, 80, false), 'urgente'); assert.equal(RC.classificarPA(130, 85, true), 'atencao');
  assert.equal(RC.classificarPA(145, 85, true), 'urgente'); assert.equal(RC.classificarPA(120, 80, false), 'ok');
  assert.equal(RC.versaoProtocolo('pa-gestacao'), 'pa-gestacao@1.0');
  for (const [id, p] of Object.entries(RC.PROTOCOLOS)) { assert.match(p.versao, /^\d+\.\d+$/, id); assert.ok(p.fontes.length && p.resumo && p.parametros, id); }
  // encaminhamento: suspeita de câncer tem prazo de 30 dias para o diagnóstico
  const hoje = Date.parse('2026-12-17T12:00:00Z');
  const s1 = RC.situacaoEspecializada({ data: '2026-11-01', valor: { motivo: 'mama', etapa: 'agendado' } }, hoje);
  assert.equal(s1.aberto, true); assert.equal(s1.atrasado, true); assert.equal(s1.prazo, 30);
  const s2 = RC.situacaoEspecializada({ data: '2026-11-01', valor: { motivo: 'endometriose', etapa: 'encaminhado' } }, hoje);
  assert.equal(s2.atrasado, false); assert.equal(s2.prazo, null);
  const s3 = RC.situacaoEspecializada({ data: '2026-11-01', valor: { motivo: 'colo', etapa: 'diagnostico', diagnosticoEm: '2026-11-20' } }, hoje);
  assert.equal(s3.aberto, false); assert.equal(s3.dias, 19); assert.equal(s3.noPrazo, true);
});

test('protocolos: a coordenação valida cada versão com nome e registro', async () => {
  const lista = ok(await req('GET', '/api/protocolos'));
  assert.ok(lista.length >= 7); assert.ok(lista.every(p => p.validacao === null), 'começam sem validação');
  assert.equal((await req('POST', '/api/protocolos/pa-gestacao/validar', { responsavel: 'Ana', registro: '' })).status, 400);
  const v = ok(await req('POST', '/api/protocolos/pa-gestacao/validar', { responsavel: 'Dra. Maria de Lourdes Silva', registro: 'CRM-PE 12345' }));
  assert.equal(v.validacao.registro, 'CRM-PE 12345');
  assert.equal((await req('POST', '/api/protocolos/inexistente/validar', { responsavel: 'Dra. Maria de Lourdes Silva', registro: 'CRM-PE 12345' })).status, 404);
});

test('cadastro com nome social e raça/cor; encaminhamento à especializada; motivo de acesso', async () => {
  const pub = ok(await req('GET', '/api/publico')); const un = pub.unidades.find(u => u.municipio === 'Tabira' && u.tipo === 'ubs').id;
  const pac = { nome: 'Joana Teste da Silva', nomeSocial: 'Jo', racaCor: 'parda', comunidade: 'quilombola', deficiencia: true, nasc: '1980-05-05', cns: cnsTeste(118), un, lgpd: true };
  const salvo = ok(await req('PUT', '/api/doc/pacientes/p118', pac)).doc;
  assert.equal(salvo.nomeSocial, 'Jo'); assert.equal(salvo.racaCor, 'parda'); assert.equal(salvo.comunidade, 'quilombola'); assert.equal(salvo.deficiencia, true);
  assert.equal(ok(await req('PUT', '/api/doc/pacientes/p118', { ...pac, racaCor: 'inventada' })).doc.racaCor, null, 'só categorias do IBGE');
  const enc = ok(await req('PUT', '/api/doc/cuidados/cd118', { pac: 'p118', tipo: 'encaminhamento_esp', data: '2026-12-01', valor: { motivo: 'mama', etapa: 'agendado', agendadoPara: '2026-12-20', local: 'Carreta da Mulher' } })).doc;
  assert.equal(enc.valor.etapa, 'agendado'); assert.equal(enc.valor.protocolo, 'especializada-prazos@1.0');
  assert.equal((await req('PUT', '/api/doc/cuidados/cd119', { pac: 'p118', tipo: 'encaminhamento_esp', data: '2026-12-01', valor: { motivo: 'qualquer' } })).status, 400);
  const diag = ok(await req('PUT', '/api/doc/cuidados/cd118', { pac: 'p118', tipo: 'encaminhamento_esp', data: '2026-12-01', valor: { motivo: 'mama', etapa: 'diagnostico', diagnosticoEm: '2026-12-15' } })).doc;
  assert.equal(diag.valor.diagnosticoEm, '2026-12-15');
  ok(await req('POST', '/api/auditoria', { acao: 'Abriu a ficha', pac: 'p118', motivo: 'qualidade' }));
  const aud = ok(await req('GET', '/api/auditoria?limite=50'));
  assert.ok(aud.some(a => a.acao === 'Abriu a ficha (motivo: auditoria ou qualidade do cuidado)'));
});

test('cifra por campo: pedido sigiloso fica ilegível no arquivo do banco', async () => {
  const pub = ok(await req('GET', '/api/publico')); const un = pub.unidades[0].id;
  const r = await fetch(base + '/api/publico/solicitacao', { method: 'POST', headers: { 'X-Cliente': 't', 'Content-Type': 'application/json' }, body: JSON.stringify({ un, nome: 'Flor', tel: '87999990000', sigiloso: true, assunto: 'violencia', obs: 'segredo-que-nao-pode-vazar', horario: 'de manhã', lgpd: true }) });
  assert.equal(r.status, 201);
  const db = new DatabaseSync(path.join(dir, 'conecta.db'));
  try {
    const linhas = db.prepare("SELECT body FROM docs WHERE col = 'solicitacoes'").all();
    assert.ok(linhas.length >= 1);
    assert.ok(linhas.every(x => !x.body.includes('segredo-que-nao-pode-vazar')), 'texto do pedido não aparece no banco');
    assert.ok(linhas.some(x => /^enc/.test(x.body) || !x.body.startsWith('{')), 'corpo cifrado');
  } finally { db.close(); }
  // quem tem acesso continua lendo normalmente
  const est = ok(await req('GET', '/api/estado'));
  assert.ok(Object.values(est.solicitacoes).some(s => s.obs === 'segredo-que-nao-pode-vazar'));
});

test('trilha de auditoria: só acréscimo e qualquer alteração por fora é detectada', async () => {
  const v1 = ok(await req('GET', '/api/auditoria/verificar')); if (!v1.integra) console.log('TRILHA', JSON.stringify(v1));
  assert.equal(v1.integra, true); assert.ok(v1.total > 3);
  const db = new DatabaseSync(path.join(dir, 'conecta.db'));
  try {
    assert.throws(() => db.prepare("UPDATE auditoria_trilha SET acao = 'apagado' WHERE seq = 2").run(), /só acréscimo/);
    assert.throws(() => db.prepare('DELETE FROM auditoria_trilha WHERE seq = 2').run(), /só acréscimo/);
    // alguém com acesso ao arquivo derruba o gatilho e altera uma linha: a corrente quebra
    db.exec('DROP TRIGGER trilha_sem_update'); db.prepare("UPDATE auditoria_trilha SET acao = 'adulterado' WHERE seq = 2").run();
  } finally { db.close(); }
  const v2 = ok(await req('GET', '/api/auditoria/verificar'));
  assert.equal(v2.integra, false); assert.equal(v2.quebraEm, 2);
});
