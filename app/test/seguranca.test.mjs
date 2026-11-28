// Testes das correções do diagnóstico de 24/11/2026: limite de login por IP e por conta (sem confiar em
// X-Forwarded-For forjado), canal ao vivo fechado para conta desativada, segundo fator (TOTP), cifra dos
// segredos e das cópias de segurança, cabeçalhos de proteção, compressão, sincronização incremental,
// transação e feriados na agenda.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { codigoTotp, decifrarArquivo, criarConfiancaProxy, conferirTotp, novoSegredoTotp } from '../lib/seguranca.js';
import { feriadosNacionais } from '../lib/feriados.js';
import { cpfTeste } from './util.mjs';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORTA = 25000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORTA}`;
const CHAVE_SEGREDOS = 'chave-de-teste-dos-segredos-123', CHAVE_BACKUP = 'chave-de-teste-do-backup-456';
let proc, dir;
const esperar = async url => { for (let i = 0; i < 100; i++) { try { const r = await fetch(url); if (r.ok) return; } catch {} await new Promise(r => setTimeout(r, 100)); } throw new Error('Não subiu'); };
class Cliente {
  constructor(ip) { this.cookie = ''; this.ip = ip; }
  async req(metodo, caminho, corpo, extra = {}) {
    const h = { 'X-Cliente': 'teste', ...extra }; if (corpo) h['Content-Type'] = 'application/json'; if (this.cookie) h.Cookie = this.cookie; if (this.ip) h['X-Forwarded-For'] = this.ip;
    const r = await fetch(BASE + caminho, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) { const v = sc.split(';')[0]; this.cookie = v.endsWith('=') ? '' : v; }
    return { status: r.status, corpo: await r.json().catch(() => null), headers: r.headers };
  }
}
const ok = (r, st = 200) => { assert.equal(r.status, st, JSON.stringify(r.corpo)); return r.corpo; };
const admin = async () => { const c = new Cliente(); ok(await c.req('POST', '/api/entrar', { login: 'admin', senha: 'admin-seg-123' })); return c; };

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-seg-'));
  // PROXIES_CONFIAVEIS vazio de propósito: a conexão local do teste NÃO é um proxy confiável
  proc = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: raiz, stdio: 'pipe', env: { ...process.env, MODO_INTEGRADO: '0', PORT: String(PORTA), DATA_DIR: dir, ADMIN_SENHA: 'admin-seg-123', PROXIES_CONFIAVEIS: '10.99.99.99', CHAVE_SEGREDOS, CHAVE_BACKUP, BACKUP_ATRASO_MS: '300', BACKUP_EXTERNO: path.join(dir, 'externo') } });
  await esperar(BASE + '/api/saude');
});
after(() => { proc && proc.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });

test('IP real: cabeçalho X-Forwarded-For só vale vindo de proxy confiável', () => {
  const { ipDe } = criarConfiancaProxy('127.0.0.1,172.16.0.0/12');
  const req = (remoto, h = {}) => ({ socket: { remoteAddress: remoto }, headers: h });
  assert.equal(ipDe(req('203.0.113.9', { 'x-forwarded-for': '1.2.3.4' })), '203.0.113.9', 'visitante direto não escolhe o próprio IP');
  assert.equal(ipDe(req('172.18.0.5', { 'x-forwarded-for': '1.2.3.4, 198.51.100.7' })), '198.51.100.7', 'atrás do túnel vale o último IP antes do proxy');
  assert.equal(ipDe(req('::ffff:172.18.0.5', { 'cf-connecting-ip': '198.51.100.8', 'x-forwarded-for': '9.9.9.9' })), '198.51.100.8');
});

test('limite de login: trocar o X-Forwarded-For não burla o bloqueio; a conta também é protegida', async () => {
  let bloqueios = 0;
  for (let i = 0; i < 12; i++) { const r = await new Cliente('10.0.0.' + i).req('POST', '/api/entrar', { login: 'admin', senha: 'errada' + i }); if (r.status === 429) bloqueios++; }
  assert.ok(bloqueios >= 3, 'com o cabeçalho forjado, o servidor ainda vê o mesmo IP e bloqueia: ' + bloqueios);
  const r = await new Cliente().req('POST', '/api/entrar', { login: 'admin', senha: 'admin-seg-123' });
  assert.equal(r.status, 429, 'IP e conta bloqueados por 15 minutos');
});

test('segundo fator (TOTP): códigos do RFC 6238 e login em duas etapas', async () => {
  // Vetor do RFC 6238 (SHA-1, segredo "12345678901234567890", T = 59 s): 94287082 → 6 dígitos: 287082
  assert.equal(codigoTotp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 59000), '287082');
  const seg = novoSegredoTotp(); const t = Date.now();
  assert.notEqual(conferirTotp(seg, codigoTotp(seg, t), -1, t), null);
  const ctr = conferirTotp(seg, codigoTotp(seg, t), -1, t);
  assert.equal(conferirTotp(seg, codigoTotp(seg, t), ctr, t), null, 'o mesmo código não serve duas vezes');
});

test('segundo fator na API, canal ao vivo fechado ao desativar a conta', async () => {
  // o teste anterior bloqueou o admin (IP e conta) por 15 minutos; reinicia o servidor para zerar os limites
  proc.kill(); await new Promise(r => setTimeout(r, 300));
  proc = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: raiz, stdio: 'pipe', env: { ...process.env, MODO_INTEGRADO: '0', PORT: String(PORTA), DATA_DIR: dir, ADMIN_SENHA: 'admin-seg-123', PROXIES_CONFIAVEIS: '10.99.99.99', CHAVE_SEGREDOS, CHAVE_BACKUP, BACKUP_ATRASO_MS: '300', BACKUP_EXTERNO: path.join(dir, 'externo') } });
  await esperar(BASE + '/api/saude');
  const adm = await admin();
  const cfg = ok(await adm.req('GET', '/api/config')); const un = Object.keys(cfg.unidades)[0];
  ok(await adm.req('POST', '/api/usuarios', { nome: 'Enfermeira Segura', login: 'enf.segura', senha: 'senha-inicial-1', perfil: 'enfermeira', unidade: un, cns: '700000000000005', cbo: '223505', cpf: cpfTeste(91) }), 201);
  const enf = new Cliente();
  ok(await enf.req('POST', '/api/entrar', { login: 'enf.segura', senha: 'senha-inicial-1' }));
  ok(await enf.req('POST', '/api/eu/senha', { atual: 'senha-inicial-1', nova: 'senha-nova-123' }));
  // ativa o segundo fator
  const prep = ok(await enf.req('POST', '/api/eu/2fa/preparar', {})); const seg = prep.segredo.replace(/\s/g, '');
  ok(await enf.req('POST', '/api/eu/2fa/ativar', { codigo: '000000' }), 400);
  ok(await enf.req('POST', '/api/eu/2fa/ativar', { codigo: codigoTotp(seg) }));
  const sem = await new Cliente().req('POST', '/api/entrar', { login: 'enf.segura', senha: 'senha-nova-123' });
  assert.equal(sem.status, 401); assert.equal(sem.corpo.precisaCodigo, true, 'senha certa sem código: pede o código');
  const enf2 = new Cliente();
  // o código do passo atual já foi usado na ativação; o do próximo passo (tolerância de 30 s) é aceito
  ok(await enf2.req('POST', '/api/entrar', { login: 'enf.segura', senha: 'senha-nova-123', codigo: codigoTotp(seg, Date.now() + 30000) }));
  // canal ao vivo aberto
  const ctrl = new AbortController(); let fechou = false, eventos = 0;
  const pronto = fetch(BASE + '/api/eventos', { headers: { cookie: enf2.cookie }, signal: ctrl.signal }).then(async res => {
    assert.equal(res.status, 200); const rd = res.body.getReader();
    for (;;) { const { value, done } = await rd.read(); if (done) { fechou = true; break; } eventos += (new TextDecoder().decode(value).match(/"col":"pacientes"/g) || []).length; }
  }).catch(() => {});
  await new Promise(r => setTimeout(r, 300));
  const enfId = ok(await adm.req('GET', '/api/usuarios')).find(x => x.login === 'enf.segura').id;
  ok(await adm.req('PUT', '/api/usuarios/' + enfId, { ativo: false }));
  await new Promise(r => setTimeout(r, 300));
  ok(await adm.req('PUT', '/api/doc/pacientes/p-seg-1', { nome: 'Maria Segura Teste', nasc: '1990-01-01', un, cpf: cpfTeste(92) }));
  await new Promise(r => setTimeout(r, 400));
  assert.equal(fechou, true, 'o servidor fechou o canal da conta desativada');
  assert.equal(eventos, 0, 'nenhum dado de paciente chegou depois da desativação');
  ctrl.abort(); await pronto;
  // a administração tira o segundo fator de quem perdeu o celular
  ok(await adm.req('PUT', '/api/usuarios/' + enfId, { ativo: true }));
  ok(await adm.req('DELETE', '/api/usuarios/' + enfId + '/2fa'));
  ok(await new Cliente().req('POST', '/api/entrar', { login: 'enf.segura', senha: 'senha-nova-123' }));
});

test('segredos de integração e senha do PEC ficam cifrados no banco', async () => {
  const adm = await admin();
  ok(await adm.req('PUT', '/api/integracoes/canais', { sms: { url: 'https://sms.exemplo.org/send', usuario: 'u', senha: 'senha-sms-secreta' } }));
  const cfg = ok(await adm.req('GET', '/api/config')); const ibge = Object.values(cfg.unidades)[0].ibge;
  ok(await adm.req('PUT', '/api/integracoes/pec/' + ibge, { url: 'https://pec.exemplo.org', usuario: 'integ', senha: 'senha-pec-secreta' }));
  const db = new DatabaseSync(path.join(dir, 'conecta.db'), { readOnly: true });
  const sms = db.prepare("SELECT valor FROM parametros WHERE chave = 'sms_senha'").get().valor;
  const pec = db.prepare('SELECT senha FROM pec_municipios WHERE ibge = ?').get(ibge).senha;
  db.close();
  assert.match(sms, /^cifra:v1:/); assert.match(pec, /^cifra:v1:/);
  assert.ok(!sms.includes('senha-sms-secreta') && !pec.includes('senha-pec-secreta'));
  const st = ok(await adm.req('GET', '/api/integracoes'));
  assert.equal(st.seguranca.segredosCifrados, true);
});

test('cópia de segurança diária cifrada, também na pasta externa', async () => {
  await new Promise(r => setTimeout(r, 1500));
  const arqs = fs.readdirSync(path.join(dir, 'backups')).filter(f => f.endsWith('.db.cpm'));
  assert.equal(arqs.length, 1, 'uma cópia cifrada'); assert.equal(fs.readdirSync(path.join(dir, 'backups')).filter(f => f.endsWith('.db')).length, 0, 'nenhuma cópia sem cifra');
  assert.ok(fs.existsSync(path.join(dir, 'externo', arqs[0])), 'cópia também na pasta externa');
  const banco = decifrarArquivo(fs.readFileSync(path.join(dir, 'backups', arqs[0])), CHAVE_BACKUP);
  assert.equal(banco.subarray(0, 15).toString(), 'SQLite format 3');
  assert.throws(() => decifrarArquivo(fs.readFileSync(path.join(dir, 'backups', arqs[0])), 'chave-errada-qualquer-123'));
});

test('cabeçalhos de proteção, compressão e /api/saude sem dados internos', async () => {
  const pag = await fetch(BASE + '/');
  assert.match(pag.headers.get('content-security-policy') || '', /script-src 'self'/);
  assert.match(pag.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);
  const s = await (await fetch(BASE + '/api/saude')).json(); assert.equal(s.clientes, undefined);
  const adm = await admin();
  const r = await fetch(BASE + '/api/config', { headers: { cookie: adm.cookie, 'accept-encoding': 'gzip' } });
  assert.equal(r.headers.get('content-encoding'), 'gzip'); assert.ok((await r.json()).unidades, 'o cliente descomprime normalmente');
});

test('sincronização incremental: só o que mudou e o que foi removido', async () => {
  const adm = await admin();
  const cfg = ok(await adm.req('GET', '/api/config')); const un = Object.keys(cfg.unidades)[0];
  const t0 = ok(await adm.req('GET', '/api/estado'));
  assert.equal(t0._parcial, false); assert.ok(t0._sync > 0);
  ok(await adm.req('PUT', '/api/doc/pacientes/p-sync-1', { nome: 'Joana Sincronia Teste', nasc: '1991-02-03', un, cpf: cpfTeste(93) }));
  const t1 = ok(await adm.req('GET', '/api/estado?desde=' + t0._sync));
  assert.equal(t1._parcial, true); assert.deepEqual(Object.keys(t1.pacientes), ['p-sync-1'], 'só a paciente nova');
  ok(await adm.req('DELETE', '/api/doc/pacientes/p-sync-1'));
  const t2 = ok(await adm.req('GET', '/api/estado?desde=' + t1._sync));
  assert.deepEqual(t2._removidos, [['pacientes', 'p-sync-1']]);
  assert.equal(Object.keys(t2.pacientes).length, 0);
});

test('agenda: tudo ou nada (transação) e feriados nacionais pulados', async () => {
  const adm = await admin();
  const cfg = ok(await adm.req('GET', '/api/config')); const un = Object.keys(cfg.unidades)[0];
  const antes = ok(await adm.req('GET', '/api/agenda?un=' + un)).vagas.length;
  const d = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  const r = await adm.req('POST', '/api/agenda/vagas', { un, tipo: 'enfermagem', modalidade: 'presencial', data: d, inicio: '07:00', fim: '18:00', duracao: 10, dias: 30 });
  assert.equal(r.status, 400);
  assert.equal(ok(await adm.req('GET', '/api/agenda?un=' + un)).vagas.length, antes, 'nenhum horário gravado quando o pedido é recusado');
  // feriado: próximo Natal num dia único é recusado
  const ano = new Date().getFullYear() + 1; const natal = `${ano}-12-25`;
  const f = await adm.req('POST', '/api/agenda/vagas', { un, tipo: 'enfermagem', modalidade: 'presencial', data: natal, inicio: '08:00', fim: '09:00', duracao: 30, dias: 1 });
  assert.equal(f.status, 400); assert.match(f.corpo.erro, /feriado/i);
  assert.ok(feriadosNacionais(2026).some(x => x.data === '2026-04-03' && /Santa/.test(x.nome)), 'Sexta-feira Santa de 2026');
  // feriado municipal cadastrado pela gestão
  const ibge = cfg.unidades[un].ibge;
  ok(await adm.req('POST', '/api/feriados', { data: `${ano}-06-15`, nome: 'Emancipação do município (teste)', ibge, anual: true }), 201);
  const lista = ok(await adm.req('GET', '/api/feriados?ano=' + ano));
  assert.ok(lista.cadastrados.some(x => x.data === `${ano}-06-15`));
  const g = await adm.req('POST', '/api/agenda/vagas', { un, tipo: 'enfermagem', modalidade: 'presencial', data: `${ano}-06-15`, inicio: '08:00', fim: '09:00', duracao: 30, dias: 1 });
  assert.equal(g.status, 400);
});

test('Colo de Mãe: lista de busca ativa vira pedidos; devolutiva traz C3 e pendências', async () => {
  const adm = await admin();
  const cfg = ok(await adm.req('GET', '/api/config')); const un = Object.keys(cfg.unidades)[0];
  const cpf = cpfTeste(97);
  ok(await adm.req('PUT', '/api/doc/pacientes/p-colo-1', { nome: 'Rita Colo Teste', nasc: '1995-03-03', un, cpf, gestante: { dum: Date.now() - 20 * 7 * 864e5 } }));
  ok(await adm.req('PUT', '/api/doc/cuidados/c-colo-1', { pac: 'p-colo-1', tipo: 'consulta_prenatal', data: new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10), valor: { pa: '110/70', peso: '62', altura: '160' } }));
  assert.equal((await adm.req('PUT', '/api/doc/cuidados/c-colo-2', { pac: 'p-colo-1', tipo: 'consulta_prenatal', data: '2026-01-01', valor: { pa: '300/10' } })).status, 400, 'pressão impossível recusada');
  const csv = 'Nome;CPF;Telefone;Motivo\nRita Colo Teste;' + cpf + ';87999990001;sem consulta há 30 dias\nJoana Sem Cadastro;' + cpfTeste(98) + ';87999990002;cadastro novo\n;;;\n';
  const r = await fetch(BASE + '/api/colodemae/importar?un=' + un, { method: 'POST', headers: { 'X-Cliente': 'teste', Cookie: adm.cookie, 'Content-Type': 'text/csv' }, body: csv });
  const rel = await r.json(); assert.equal(r.status, 200, JSON.stringify(rel));
  assert.deepEqual([rel.comCadastro, rel.semCadastro, rel.ignoradas], [1, 1, 1]);
  const est = ok(await adm.req('GET', '/api/estado'));
  const sols = Object.values(est.solicitacoes).filter(s => s.origem === 'colo_de_mae');
  assert.equal(sols.length, 2); assert.ok(est.pacientes['p-colo-1'].coloDeMae, 'paciente marcada no programa');
  const ex = await fetch(BASE + '/api/colodemae/exportar?un=' + un, { headers: { 'X-Cliente': 'teste', Cookie: adm.cookie } });
  const txt = await ex.text(); assert.equal(ex.status, 200);
  const linha = txt.split('\r\n').find(l => l.includes('Rita Colo Teste')); assert.ok(linha, txt.slice(0, 300));
  assert.match(linha, /"sim"/); assert.match(linha, /"gestacao"|"gestante"|"20"/);
});

test('pedido sigiloso: rascunho da notificação de violência só pela equipe clínica', async () => {
  const adm = await admin();
  const cfg = ok(await adm.req('GET', '/api/config')); const un = Object.keys(cfg.unidades)[0];
  ok(await new Cliente('192.0.2.50').req('POST', '/api/publico/solicitacao', { un, nome: 'Flor', tel: '87999990003', assunto: 'violencia', sigiloso: true, lgpd: true, obs: 'preciso de ajuda' }), 201);
  const est = ok(await adm.req('GET', '/api/estado'));
  const [id] = Object.entries(est.solicitacoes).find(([, s]) => s.sigiloso && s.nome === 'Flor');
  const n = ok(await adm.req('POST', '/api/solicitacoes/' + id + '/notificacao', { tipos: ['psicologica', 'inventada'], vinculo: 'parceiro', notificado: true }));
  assert.deepEqual(n.tipos, ['psicologica']); assert.ok(n.notificadoEm);
});
