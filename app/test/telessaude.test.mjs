// Testes da telessaúde (v1.6): salas, sinalização, convite por link, cofres, gravações cifradas com
// retenção, e os canais externos contra servidores falsos (SMS Gateway, API do WhatsApp e AMI do Asterisk).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cnsTeste } from './util.mjs';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORTA = 21000 + Math.floor(Math.random() * 1000);
const P_SMS = PORTA + 1, P_WA = PORTA + 2, P_AMI = PORTA + 3;
const BASE = `http://127.0.0.1:${PORTA}`;
let proc, dir, smsSrv, waSrv, amiSrv;
const SMS = [], WA = [], AMI = [];
const ID = {};
const SEGREDO_APP = 'segredo-do-app-meta';

const esperar = async url => { for (let i = 0; i < 80; i++) { try { const r = await fetch(url); if (r.ok) return; } catch {} await new Promise(r => setTimeout(r, 100)); } throw new Error('Não subiu: ' + url); };
class Cliente {
  constructor() { this.cookie = ''; }
  async req(metodo, caminho, corpo, { semCabecalho = false, bruto = false, tipo, dados, cab = {} } = {}) {
    const h = { ...cab }; if (!semCabecalho) h['X-Cliente'] = 'teste'; if (corpo) h['Content-Type'] = 'application/json'; if (tipo) h['Content-Type'] = tipo; if (this.cookie) h.Cookie = this.cookie;
    const r = await fetch(BASE + caminho, { method: metodo, headers: h, body: dados || (corpo ? JSON.stringify(corpo) : undefined) });
    const sc = r.headers.get('set-cookie'); if (sc) { const v = sc.split(';')[0]; this.cookie = v.endsWith('=') ? '' : v; }
    if (bruto) return { status: r.status, buf: Buffer.from(await r.arrayBuffer()), texto: null };
    const t = await r.text(); let c; try { c = JSON.parse(t); } catch { c = t; }
    return { status: r.status, corpo: c };
  }
}
const SENHAS = { admin: 'admin-inicial-123' };
const como = async login => { const c = new Cliente(); const r = await c.req('POST', '/api/entrar', { login, senha: SENHAS[login] }); assert.equal(r.status, 200, login); return c; };
const ok = (r, st = 200) => { assert.equal(r.status, st, JSON.stringify(r.corpo)); return r.corpo; };
// Leitor de Server-Sent Events
function sse(url, cookie) {
  const ctrl = new AbortController(); const fila = [];
  (async () => {
    try {
      const r = await fetch(url, { headers: cookie ? { Cookie: cookie } : {}, signal: ctrl.signal });
      const rd = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
      for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const b = buf.slice(0, i); buf = buf.slice(i + 2); const l = b.split('\n').find(x => x.startsWith('data: ')); if (l) fila.push(JSON.parse(l.slice(6))); } }
    } catch {}
  })();
  return {
    async proxima(pred, ms = 4000) { const t0 = Date.now(); for (;;) { const k = fila.findIndex(pred); if (k >= 0) return fila.splice(k, 1)[0]; if (Date.now() - t0 > ms) throw new Error('evento não chegou'); await new Promise(r => setTimeout(r, 40)); } },
    fechar() { ctrl.abort(); }
  };
}
const corpoJson = req => new Promise(ok2 => { let b = ''; req.on('data', c => b += c); req.on('end', () => { try { ok2(JSON.parse(b || '{}')); } catch { ok2({}); } }); });
function assinar(corpo) { return 'sha256=' + crypto.createHmac('sha256', SEGREDO_APP).update(corpo).digest('hex'); }
function cofreFalso() {
  const { publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = publicKey.export({ format: 'jwk' });
  return { publica: JSON.stringify({ kty: 'RSA', n: jwk.n, e: jwk.e }), privada: crypto.randomBytes(1800).toString('base64'), sal: crypto.randomBytes(16).toString('base64'), iter: 600000 };
}
const chaveEmbrulhada = () => crypto.randomBytes(384).toString('base64');

before(async () => {
  smsSrv = http.createServer(async (req, res) => { SMS.push({ url: req.url, auth: req.headers.authorization, corpo: await corpoJson(req) }); res.writeHead(202, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ id: 'sms' + SMS.length, state: 'Pending' })); }).listen(P_SMS);
  waSrv = http.createServer(async (req, res) => {
    const corpo = req.method === 'POST' ? await corpoJson(req) : null;
    WA.push({ metodo: req.method, url: req.url, auth: req.headers.authorization, corpo });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (req.url.includes('/call_permissions')) return res.end(JSON.stringify({ messaging_product: 'whatsapp', permission: { status: 'no_permission' } }));
    if (req.url.endsWith('/calls')) return res.end(JSON.stringify(corpo.action === 'connect' ? { messaging_product: 'whatsapp', calls: [{ id: 'wacid.TESTE1' }] } : { messaging_product: 'whatsapp', success: true }));
    res.end(JSON.stringify({ messaging_product: 'whatsapp', messages: [{ id: 'wamid.' + WA.length }] }));
  }).listen(P_WA);
  amiSrv = net.createServer(s => {
    s.write('Asterisk Call Manager/7.0.3\r\n'); let buf = '';
    s.on('data', d => {
      buf += d.toString(); let i;
      while ((i = buf.indexOf('\r\n\r\n')) >= 0) {
        const bloco = buf.slice(0, i); buf = buf.slice(i + 4);
        const c = Object.fromEntries(bloco.split('\r\n').map(l => [l.slice(0, l.indexOf(':')).toLowerCase(), l.slice(l.indexOf(':') + 1).trim()]));
        AMI.push(c);
        if (c.action === 'Login') s.write(`Response: ${c.secret === 'segredo-ami' ? 'Success' : 'Error'}\r\nActionID: ${c.actionid}\r\nMessage: Authentication ${c.secret === 'segredo-ami' ? 'accepted' : 'failed'}\r\n\r\n`);
        if (c.action === 'Originate') s.write(`Response: Success\r\nActionID: ${c.actionid}\r\nMessage: Originate successfully queued\r\n\r\n`);
      }
    });
    s.on('error', () => {});
  }).listen(P_AMI);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-tele-'));
  proc = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: raiz, stdio: 'pipe', env: { ...process.env, MODO_INTEGRADO: '0', PORT: String(PORTA), DATA_DIR: dir, ADMIN_SENHA: SENHAS.admin, SINCRONIZAR_UNIDADES: '0', WA_BASE: `http://127.0.0.1:${P_WA}`, RETENCAO_GRAVACAO_DIAS: '0.0001', GRAVACOES_INTERVALO_MS: '300', BACKUP_ATRASO_MS: '600000' } });
  await esperar(BASE + '/api/saude');
  // cadastros mínimos
  const admin = await como('admin');
  ID.un = ok(await admin.req('POST', '/api/unidades', { nome: 'USF Centro', municipio: 'Solidão', ibge: '2614402', cnes: '2345678' }), 201).id;
  ID.un2 = ok(await admin.req('POST', '/api/unidades', { nome: 'USF Bairro Novo', municipio: 'Tabira', ibge: '2614600', cnes: '3456789' }), 201).id;
  const criar = async (login, dados) => {
    const u = ok(await admin.req('POST', '/api/usuarios', { login, senha: 'provisoria-' + login, ...dados }), 201);
    const c = new Cliente(); await c.req('POST', '/api/entrar', { login, senha: 'provisoria-' + login });
    SENHAS[login] = 'senha-final-' + login; ok(await c.req('POST', '/api/eu/senha', { atual: 'provisoria-' + login, nova: SENHAS[login] }));
    return u.id;
  };
  ID.ana = await criar('ana', { nome: 'Ana Lúcia Ferreira', perfil: 'enfermeira', unidade: ID.un, cns: cnsTeste(201), cbo: '223505' });
  ID.julia = await criar('julia', { nome: 'Júlia Moraes', perfil: 'enfermeira', unidade: ID.un2, cns: cnsTeste(202), cbo: '223505' });
  ID.renata = await criar('renata', { nome: 'Renata Almeida', perfil: 'especialista', cns: cnsTeste(101), cbo: '225250', area: 'Obstetrícia', linhas: ['pn'] });
  ID.coord = await criar('coord', { nome: 'Coordenação do Consórcio', perfil: 'gestao' });
  ok(await admin.req('PUT', '/api/usuarios/' + ID.ana, { dados: { telefone: '(87) 98888-1111' } }));
  ok(await (await como('ana')).req('PUT', '/api/doc/pacientes/p1', { nome: 'Maria das Dores Silva', nasc: '1990-03-15', cns: cnsTeste(11), un: ID.un, tel: '(87) 99999-0001' }));
});
after(() => { proc && proc.kill(); smsSrv && smsSrv.close(); waSrv && waSrv.close(); amiSrv && amiSrv.close(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });

test('salas: agendar, convite por link com data de nascimento, acesso e limites', async () => {
  const ana = await como('ana');
  assert.equal((await ana.req('POST', '/api/salas', { tipo: 'teleconsulta', agora: true })).status, 400, 'teleconsulta exige a mulher');
  assert.equal((await (await como('julia')).req('POST', '/api/salas', { tipo: 'teleconsulta', pac: 'p1', agora: true })).status, 403, 'outra unidade');
  const r = ok(await ana.req('POST', '/api/salas', { tipo: 'teleconsulta', pac: 'p1', agora: true, duracao: 30, participantes: [ID.renata], avisar: { sms: true, whatsapp: true } }), 201);
  ID.sala = r.sala.id;
  assert.match(ID.sala, /^s[0-9a-f]{16}$/);
  assert.equal(r.avisos.portal.ok, true); assert.equal(r.avisos.sms.ok, false, 'SMS ainda não configurado'); assert.match(r.avisos.whatsapp.erro, /não configurado/);
  const token = r.linkConvite.split('#')[1].split('.')[1]; ID.token = token;
  // lista visível para quem participa; não para outra unidade
  assert.ok(ok(await ana.req('GET', '/api/salas')).some(s => s.id === ID.sala));
  assert.ok(ok(await (await como('renata')).req('GET', '/api/salas')).some(s => s.id === ID.sala));
  assert.ok(!ok(await (await como('julia')).req('GET', '/api/salas')).some(s => s.id === ID.sala));
  // convidada pelo link
  const anon = new Cliente();
  assert.equal((await anon.req('GET', `/api/salas/${ID.sala}/info`)).status, 401);
  assert.equal((await anon.req('GET', `/api/salas/${ID.sala}/info?k=errado`)).status, 401);
  const info = ok(await anon.req('GET', `/api/salas/${ID.sala}/info?k=${token}`));
  assert.equal(info.convidado, true); assert.equal(info.pedeNascimento, true); assert.equal(info.aberta, true);
  assert.ok(!JSON.stringify(info).includes('Maria'), 'o link não revela o nome da paciente');
  assert.equal((await anon.req('POST', `/api/salas/${ID.sala}/entrar`, { k: token, nasc: '1990-01-01' })).status, 403);
  const g = ok(await anon.req('POST', `/api/salas/${ID.sala}/entrar`, { k: token, nasc: '1990-03-15' }));
  assert.equal(g.papel, 'paciente'); assert.equal(g.nome, 'Maria'); assert.equal(g.podeGravar, false);
  assert.ok(g.ice.some(s => String(s.urls).includes('stun:')));
  ID.guest = g;
  assert.equal((await (await como('julia')).req('POST', `/api/salas/${ID.sala}/entrar`, {})).status, 403);
});

test('sinalização: repasse entre os aparelhos, segredo e tipos permitidos', async () => {
  const ana = await como('ana');
  const a = ok(await ana.req('POST', `/api/salas/${ID.sala}/entrar`, {}));
  assert.equal(a.papel, 'equipe'); assert.equal(a.podeGravar, true);
  ID.anaSala = a; ID.anaCli = ana;
  const sa = sse(`${BASE}/api/salas/${ID.sala}/sinal?pid=${a.pid}&s=${a.segredo}`);
  await sa.proxima(m => m.tipo === 'ola');
  const sg = sse(`${BASE}/api/salas/${ID.sala}/sinal?pid=${ID.guest.pid}&s=${ID.guest.segredo}`);
  const ola = await sg.proxima(m => m.tipo === 'ola');
  assert.ok(ola.presentes.some(p => p.pid === a.pid && p.papel === 'equipe'));
  const ent = await sa.proxima(m => m.tipo === 'entrou'); assert.equal(ent.pid, ID.guest.pid); assert.equal(ent.nome, 'Maria');
  const anon = new Cliente();
  ok(await anon.req('POST', `/api/salas/${ID.sala}/sinal`, { pid: ID.guest.pid, s: ID.guest.segredo, tipo: 'oferta', para: a.pid, dados: { type: 'offer', sdp: 'v=0\r\n' } }));
  const of = await sa.proxima(m => m.tipo === 'oferta'); assert.equal(of.de, ID.guest.pid); assert.equal(of.dados.type, 'offer');
  assert.equal((await anon.req('POST', `/api/salas/${ID.sala}/sinal`, { pid: ID.guest.pid, s: 'errado', tipo: 'oferta', para: a.pid })).status, 403);
  assert.equal((await anon.req('POST', `/api/salas/${ID.sala}/sinal`, { pid: ID.guest.pid, s: ID.guest.segredo, tipo: 'executar' })).status, 400);
  assert.equal((await anon.req('GET', `/api/salas/${ID.sala}/sinal?pid=${a.pid}&s=errado`)).status, 403);
  ID.sseAna = sa; ID.sseGuest = sg;
  // limite de 4 pessoas
  ok(await (await como('renata')).req('POST', `/api/salas/${ID.sala}/entrar`, {}));
  ok(await (await como('coord')).req('POST', `/api/salas/${ID.sala}/entrar`, {}));
  assert.equal((await (await como('admin')).req('POST', `/api/salas/${ID.sala}/entrar`, {})).status, 409, 'sala cheia');
});

test('cofres e gravação cifrada: consentimento, partes em ordem, acesso e exclusão', async () => {
  const ana = ID.anaCli, coord = await como('coord');
  const base = { sala: ID.sala, mime: 'video/webm;codecs=vp8,opus', chaves: [{ dono: 'u:' + ID.ana, chave: chaveEmbrulhada() }, { dono: 'custodia', chave: chaveEmbrulhada() }] };
  assert.match(ok(await ana.req('POST', '/api/gravacoes', base), 409).erro, /cofre/);
  const cf = cofreFalso();
  ok(await ana.req('PUT', '/api/cofre', cf));
  assert.equal((await ana.req('PUT', '/api/cofre', cf)).status, 409, 'não substitui sem confirmar');
  assert.equal((await ana.req('PUT', '/api/cofre', { ...cf, publica: JSON.stringify({ kty: 'RSA', n: 'x', e: 'AQAB', d: 'privada!' }) , substituir: true })).status, 400, 'recusa chave privada no lugar da pública');
  assert.match(ok(await ana.req('POST', '/api/gravacoes', base), 409).erro, /custódia/);
  assert.equal((await ana.req('PUT', '/api/cofre/custodia', cofreFalso())).status, 403);
  ok(await coord.req('PUT', '/api/cofre/custodia', cofreFalso()));
  const meu = ok(await ana.req('GET', '/api/cofre'));
  assert.ok(meu.meu && meu.custodia && !meu.custodia.privada, 'a enfermeira não recebe o cofre de custódia');
  assert.ok(ok(await coord.req('GET', '/api/cofre')).custodia.privada, 'a coordenação recebe o cofre de custódia (cifrado)');
  // consentimento da paciente presente
  assert.match(ok(await ana.req('POST', '/api/gravacoes', base), 409).erro, /consentimento de: Maria/);
  ok(await new Cliente().req('POST', `/api/salas/${ID.sala}/sinal`, { pid: ID.guest.pid, s: ID.guest.segredo, tipo: 'gravacao-resposta', para: ID.anaSala.pid, dados: { aceitou: true } }));
  await ID.sseAna.proxima(m => m.tipo === 'gravacao-resposta' && m.dados.aceitou);
  assert.equal((await ana.req('POST', '/api/gravacoes', { ...base, chaves: base.chaves.slice(0, 1) })).status, 400, 'precisa das duas chaves');
  const g = ok(await ana.req('POST', '/api/gravacoes', base), 201);
  const parte = n => Buffer.concat([crypto.randomBytes(12), crypto.randomBytes(200 + n)]);
  const p0 = parte(0), p1 = parte(1);
  ok(await ana.req('POST', `/api/gravacoes/${g.id}/parte?n=0`, null, { tipo: 'application/octet-stream', dados: p0 }));
  assert.equal((await ana.req('POST', `/api/gravacoes/${g.id}/parte?n=0`, null, { tipo: 'application/octet-stream', dados: p0 })).status, 409, 'fora de ordem');
  ok(await ana.req('POST', `/api/gravacoes/${g.id}/parte?n=1`, null, { tipo: 'application/octet-stream', dados: p1 }));
  assert.equal((await (await como('renata')).req('POST', `/api/gravacoes/${g.id}/parte?n=2`, null, { tipo: 'application/octet-stream', dados: p1 })).status, 404);
  const fim = ok(await ana.req('POST', `/api/gravacoes/${g.id}/concluir`, { duracao: 12 }));
  assert.equal(fim.estado, 'disponivel'); assert.equal(fim.partes, 2);
  assert.deepEqual(fim.consentimento.find(c => c.nome === 'Maria').aceitou, true, 'consentimento registrado pelo servidor');
  // o arquivo do servidor tem só os quadros cifrados, com tamanho
  const arq = await ana.req('GET', `/api/gravacoes/${g.id}/arquivo`, null, { bruto: true });
  assert.equal(arq.status, 200);
  assert.equal(arq.buf.readUInt32BE(0), p0.length); assert.ok(arq.buf.subarray(4, 4 + p0.length).equals(p0));
  assert.equal(arq.buf.readUInt32BE(4 + p0.length), p1.length);
  assert.equal((await (await como('renata')).req('GET', `/api/gravacoes/${g.id}/arquivo`)).status, 404, 'outra profissional não acessa');
  assert.ok(ok(await coord.req('GET', '/api/gravacoes')).gravacoes.some(x => x.id === g.id), 'coordenação vê todas');
  assert.ok(!ok(await (await como('renata')).req('GET', '/api/gravacoes')).gravacoes.length);
  // só apaga do servidor depois de guardar a cópia
  assert.equal((await ana.req('DELETE', `/api/gravacoes/${g.id}`)).status, 409);
  ok(await ana.req('POST', `/api/gravacoes/${g.id}/baixada`, {}));
  ok(await ana.req('DELETE', `/api/gravacoes/${g.id}`));
  assert.equal((await ana.req('GET', `/api/gravacoes/${g.id}/arquivo`)).status, 410);
  assert.ok(!fs.existsSync(path.join(dir, 'gravacoes', g.id + '.cpm')), 'arquivo removido do disco');
  const aud = ok(await coord.req('GET', '/api/auditoria?limite=500'));
  for (const a of ['Começou a gravar a sala', 'Concordou com a gravação', 'Confirmou que guardou a cópia', 'Apagou do servidor a gravação']) assert.ok(aud.some(x => x.acao.startsWith(a)), a);
});

test('retenção: depois do prazo só baixa, e quem tem gravação vencida não grava de novo', async () => {
  const ana = ID.anaCli;
  const base = { sala: ID.sala, mime: 'video/webm', chaves: [{ dono: 'u:' + ID.ana, chave: chaveEmbrulhada() }, { dono: 'custodia', chave: chaveEmbrulhada() }] };
  ok(await new Cliente().req('POST', `/api/salas/${ID.sala}/sinal`, { pid: ID.guest.pid, s: ID.guest.segredo, tipo: 'gravacao-resposta', para: ID.anaSala.pid, dados: { aceitou: true } }));
  const g = ok(await ana.req('POST', '/api/gravacoes', base), 201);
  ok(await ana.req('POST', `/api/gravacoes/${g.id}/parte?n=0`, null, { tipo: 'application/octet-stream', dados: crypto.randomBytes(300) }));
  ok(await ana.req('POST', `/api/gravacoes/${g.id}/concluir`, { duracao: 3 }));
  await new Promise(r => setTimeout(r, 9500)); // retenção de teste: 0,0001 dia (8,6 s)
  const l = ok(await ana.req('GET', '/api/gravacoes'));
  assert.equal(l.gravacoes.find(x => x.id === g.id).estado, 'expirada'); assert.equal(l.vencidas, 1);
  assert.equal((await ana.req('GET', `/api/gravacoes/${g.id}/arquivo?modo=ver`)).status, 409, 'não assiste mais pelo servidor');
  ok(await new Cliente().req('POST', `/api/salas/${ID.sala}/sinal`, { pid: ID.guest.pid, s: ID.guest.segredo, tipo: 'gravacao-resposta', para: ID.anaSala.pid, dados: { aceitou: true } }));
  assert.match(ok(await ana.req('POST', '/api/gravacoes', base), 409).erro, /Baixe a cópia/);
  assert.equal((await ana.req('GET', `/api/gravacoes/${g.id}/arquivo?modo=baixar`, null, { bruto: true })).status, 200);
  ok(await ana.req('POST', `/api/gravacoes/${g.id}/baixada`, {}));
  ok(await ana.req('DELETE', `/api/gravacoes/${g.id}`));
  assert.equal(ok(await ana.req('GET', '/api/gravacoes')).vencidas, 0);
});

test('canais: configuração sem expor segredos, SMS, WhatsApp oficial (modelo, janela, webhook, ligação) e Asterisk', async () => {
  const coord = await como('admin'), ana = ID.anaCli;
  assert.equal((await ana.req('PUT', '/api/integracoes/canais', { sms: { url: 'http://x' } })).status, 403);
  assert.equal((await (await como('coord')).req('PUT', '/api/integracoes/canais', { sms: { url: 'http://x' } })).status, 403, 'só a administração configura canais');
  const c = ok(await coord.req('PUT', '/api/integracoes/canais', {
    sms: { url: `http://127.0.0.1:${P_SMS}/message`, usuario: 'gw', senha: 'senha-gw' },
    whatsapp: { numeroId: '1234567890', token: 'token-meta', segredo: SEGREDO_APP, verificacao: 'verifica-123', modelo: 'aviso_conecta', idioma: 'pt_BR' },
    telefonia: { host: '127.0.0.1', porta: String(P_AMI), usuario: 'conecta', senha: 'segredo-ami', tronco: 'operadora', contexto: 'conecta-saida', bina: '8738001234' }
  }));
  assert.equal(c.sms.configurado, true); assert.equal(c.whatsapp.configurado, true); assert.equal(c.telefonia.configurado, true);
  const txt = JSON.stringify(ok(await coord.req('GET', '/api/integracoes/canais')));
  for (const s of ['senha-gw', 'token-meta', SEGREDO_APP, 'verifica-123', 'segredo-ami']) assert.ok(!txt.includes(s), 'segredo não volta: ' + s);
  assert.deepEqual(ok(await ana.req('GET', '/api/canais')), { sms: true, whatsapp: true, telefonia: true, custodia: true, retencaoDias: 0.0001 });

  // convite reenviado por SMS e WhatsApp (fora da janela de 24 h: modelo aprovado)
  const cv = ok(await ana.req('POST', `/api/salas/${ID.sala}/convite`, { sms: true, whatsapp: true }));
  assert.equal(cv.avisos.sms.ok, true); assert.equal(cv.avisos.whatsapp.ok, true);
  ID.token = cv.linkConvite.split('#')[1].split('.')[1];
  const sms = SMS.at(-1);
  assert.equal(sms.url, '/message'); assert.equal(sms.auth, 'Basic ' + Buffer.from('gw:senha-gw').toString('base64'));
  assert.deepEqual(sms.corpo.phoneNumbers, ['+5587999990001']); assert.match(sms.corpo.textMessage.text, new RegExp('/sala\\.html#' + ID.sala + '\\.'));
  const wm = WA.at(-1);
  assert.equal(wm.url, '/v23.0/1234567890/messages'); assert.equal(wm.auth, 'Bearer token-meta');
  assert.equal(wm.corpo.type, 'template'); assert.equal(wm.corpo.template.name, 'aviso_conecta'); assert.equal(wm.corpo.to, '5587999990001');
  assert.match(wm.corpo.template.components[0].parameters[0].text, /sala\.html#/);

  // webhook: verificação, assinatura e mensagem recebida
  const anon = new Cliente();
  assert.equal(ok(await anon.req('GET', '/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=verifica-123&hub.challenge=4242')), 4242);
  assert.equal((await anon.req('GET', '/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=errado&hub.challenge=1')).status, 403);
  const evento = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'w', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', messages: [{ from: '5587999990001', id: 'wamid.in1', timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: 'Recebi o convite, obrigada' } }] } }] }] });
  assert.equal((await anon.req('POST', '/api/whatsapp/webhook', null, { semCabecalho: true, tipo: 'application/json', dados: evento })).status, 401, 'sem assinatura');
  ok(await anon.req('POST', '/api/whatsapp/webhook', null, { semCabecalho: true, tipo: 'application/json', dados: evento, cab: { 'X-Hub-Signature-256': assinar(evento) } }));
  const est = ok(await ana.req('GET', '/api/estado'));
  assert.ok(Object.values(est.solicitacoes).some(x => x.pac === 'p1' && x.origem === 'whatsapp' && /obrigada/.test(x.obs) && x.status === 'nova'), 'o que a cidadã escreve no WhatsApp vira pedido direto, não conversa');
  // dentro da janela: mensagem livre
  ok(await ana.req('POST', '/api/contato/p1/whatsapp', { txt: 'Que bom, Maria. Até já.' }));
  assert.equal(WA.at(-1).corpo.type, 'text');
  ok(await ana.req('POST', '/api/contato/p1/sms', { txt: 'Lembrete da sua unidade.' }));
  assert.deepEqual(SMS.at(-1).corpo.textMessage.text, 'Lembrete da sua unidade.');
  assert.ok(Object.values(est.contatos || {}).length >= 0);

  // ligação pelo WhatsApp: permissão, oferta SDP e resposta pelo webhook chegando ao navegador da profissional
  const perm = ok(await ana.req('POST', '/api/contato/p1/wa-permissao', {}));
  assert.equal(perm.status, 'pedida'); assert.equal(WA.at(-1).corpo.interactive.type, 'call_permission_request');
  const eventos = sse(`${BASE}/api/eventos`, ana.cookie);
  await new Promise(r => setTimeout(r, 300));
  assert.equal((await ana.req('POST', '/api/contato/p1/wa-ligar', { sdp: 'nada' })).status, 400);
  const lig = ok(await ana.req('POST', '/api/contato/p1/wa-ligar', { sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n' }));
  const chamada = WA.at(-1).corpo; assert.equal(chamada.action, 'connect'); assert.equal(chamada.session.sdp_type, 'offer'); assert.equal(chamada.biz_opaque_callback_data, lig.ligacao);
  const conecta = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'w', changes: [{ field: 'calls', value: { messaging_product: 'whatsapp', calls: [{ id: 'wacid.TESTE1', event: 'connect', direction: 'BUSINESS_INITIATED', session: { sdp_type: 'answer', sdp: 'v=0\r\nresposta\r\n' } }] } }] }] });
  ok(await anon.req('POST', '/api/whatsapp/webhook', null, { semCabecalho: true, tipo: 'application/json', dados: conecta, cab: { 'X-Hub-Signature-256': assinar(conecta) } }));
  const resp = await eventos.proxima(m => m.tipo === 'wa-ligacao' && m.evento === 'resposta');
  assert.equal(resp.ligacao, lig.ligacao); assert.match(resp.sdp, /resposta/);
  const termina = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'w', changes: [{ field: 'calls', value: { messaging_product: 'whatsapp', calls: [{ id: 'wacid.TESTE1', event: 'terminate', direction: 'BUSINESS_INITIATED', status: 'COMPLETED', duration: 95 }] } }] }] });
  ok(await anon.req('POST', '/api/whatsapp/webhook', null, { semCabecalho: true, tipo: 'application/json', dados: termina, cab: { 'X-Hub-Signature-256': assinar(termina) } }));
  assert.equal((await eventos.proxima(m => m.tipo === 'wa-ligacao' && m.evento === 'fim')).duracao, 95);
  eventos.fechar();

  // Asterisk: a central liga para a profissional e depois para a paciente
  const tel = ok(await ana.req('POST', '/api/contato/p1/ligar', {}));
  assert.match(tel.aviso, /seu celular/);
  const orig = AMI.find(x => x.action === 'Originate');
  assert.equal(orig.channel, 'PJSIP/087988881111@operadora'); assert.equal(orig.exten, '087999990001'); assert.equal(orig.context, 'conecta-saida'); assert.match(orig.callerid, /<8738001234>/);
  ok(await coord.req('PUT', '/api/integracoes/canais', { telefonia: { senha: 'errada' } }));
  assert.match(ok(await ana.req('POST', '/api/contato/p1/ligar', {}), 502).erro, /recusou/);
});

test('cancelar a sala avisa a mulher e derruba quem está nela', async () => {
  assert.equal((await (await como('renata')).req('POST', `/api/salas/${ID.sala}/cancelar`, {})).status, 403);
  ok(await ID.anaCli.req('POST', `/api/salas/${ID.sala}/cancelar`, {}));
  await ID.sseGuest.proxima(m => m.tipo === 'encerrada');
  assert.equal((await new Cliente().req('POST', `/api/salas/${ID.sala}/entrar`, { k: ID.token, nasc: '1990-03-15' })).status, 409);
  const est = ok(await ID.anaCli.req('GET', '/api/estado'));
  assert.ok(est.conversas.p1.msgs.some(m => /foi cancelada/.test(m.txt)));
  ID.sseAna.fechar(); ID.sseGuest.fechar();
});
