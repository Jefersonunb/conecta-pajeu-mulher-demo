// Testes da API: node --test "test/*.test.mjs"
// Sobe o app num diretório vazio, um PEC de teste e um repositório FHIR falso. Todos os cadastros
// são criados pelos próprios testes, pela API, como a coordenação faria.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { lerArquivo } from '../lib/ledi.js';
import { cnsTeste, cpfTeste, cnpjTeste } from './util.mjs';
import https from 'node:https';
import { execFileSync } from 'node:child_process';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORTA = 18000 + Math.floor(Math.random() * 1000);
const PORTA_FHIR = PORTA + 1, PORTA_PEC = PORTA + 2;
const BASE = `http://127.0.0.1:${PORTA}`;
const SENHA_ADMIN = 'admin-inicial-123';
let proc, pec, fhirFalso, recebido = null, dir;
const IDS = {};
const rndsRecebidos = [];

const esperar = async url => { for (let i = 0; i < 80; i++) { try { const r = await fetch(url); if (r.ok) return; } catch {} await new Promise(r => setTimeout(r, 100)); } throw new Error('Não subiu: ' + url); };

class Cliente {
  constructor() { this.cookie = ''; }
  async req(metodo, caminho, corpo, { semCabecalho = false, bruto = false, tipo, dados } = {}) {
    const h = {}; if (!semCabecalho) h['X-Cliente'] = 'teste'; if (corpo) h['Content-Type'] = 'application/json'; if (tipo) h['Content-Type'] = tipo; if (this.cookie) h.Cookie = this.cookie;
    const r = await fetch(BASE + caminho, { method: metodo, headers: h, body: dados || (corpo ? JSON.stringify(corpo) : undefined) });
    const sc = r.headers.get('set-cookie'); if (sc) { const v = sc.split(';')[0]; this.cookie = v.endsWith('=') ? '' : v; }
    if (bruto) return { status: r.status, buf: Buffer.from(await r.arrayBuffer()), headers: r.headers };
    return { status: r.status, corpo: await r.json().catch(() => null) };
  }
  async entrar(login, senha) { const r = await this.req('POST', '/api/entrar', { login, senha }); assert.equal(r.status, 200, `login ${login}: ${JSON.stringify(r.corpo)}`); return this; }
}
const SENHAS = {};
const como = login => new Cliente().entrar(login, SENHAS[login]);
const ok = (r, st = 200) => { assert.equal(r.status, st, JSON.stringify(r.corpo)); return r.corpo; };

before(async () => {
  fhirFalso = http.createServer((req, res) => {
    let b = ''; req.on('data', c => b += c); req.on('end', () => {
      // RNDS falsa: autenticação e recepção de documentos
      if (req.url === '/rnds/token') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ access_token: 'tk-rnds', expires_in: 1800 })); }
      if (req.url === '/rnds/ehr/fhir/r4/Bundle') { rndsRecebidos.push({ h: req.headers, b: JSON.parse(b) }); res.writeHead(201, { Location: 'Bundle/rnds-' + rndsRecebidos.length }); return res.end(); }
      if (req.url.startsWith('/fhir/metadata')) { res.writeHead(200, { 'Content-Type': 'application/fhir+json' }); return res.end(JSON.stringify({ resourceType: 'CapabilityStatement', fhirVersion: '4.0.1' })); }
      recebido = JSON.parse(b);
      res.writeHead(200, { 'Content-Type': 'application/fhir+json' });
      res.end(JSON.stringify({ resourceType: 'Bundle', type: 'transaction-response', entry: recebido.entry.map((e, i) => ({ response: { status: '201 Created', location: `${e.resource.resourceType}/${100 + i}/_history/1` } })) }));
    });
  }).listen(PORTA_FHIR);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-'));
  const op = ['--disable-warning=ExperimentalWarning'];
  pec = spawn(process.execPath, [...op, 'test/pec-teste.js'], { cwd: raiz, env: { ...process.env, MODO_INTEGRADO: '0', PORT: String(PORTA_PEC), DATA_DIR: path.join(dir, 'pec') }, stdio: 'pipe' });
  proc = spawn(process.execPath, [...op, 'server.js'], { cwd: raiz, stdio: 'pipe', env: { ...process.env, MODO_INTEGRADO: '0', PORT: String(PORTA), DATA_DIR: dir, ADMIN_SENHA: SENHA_ADMIN, FHIR_URL: `http://127.0.0.1:${PORTA_FHIR}/fhir`, LEMBRETES_INTERVALO_MS: '400', BACKUP_ATRASO_MS: '300', SINCRONIZAR_UNIDADES: '0', NODE_TLS_REJECT_UNAUTHORIZED: '0', RNDS_TESTE_SEM_CERTIFICADO: '1', RNDS_SOLICITANTE: '1234-teste', RNDS_AUTH_URL: `http://127.0.0.1:${PORTA_FHIR}/rnds/token`, RNDS_EHR_URL: `http://127.0.0.1:${PORTA_FHIR}/rnds/ehr` } });
  await esperar(BASE + '/api/saude'); await esperar(`http://127.0.0.1:${PORTA_PEC}/`);
  SENHAS.admin = SENHA_ADMIN;
});
after(() => { proc && proc.kill(); pec && pec.kill(); fhirFalso && fhirFalso.close(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });

async function criarProfissional(admin, dados) {
  const prov = 'provisoria-' + dados.login;
  const u = ok(await admin.req('POST', '/api/usuarios', { ...dados, senha: prov }), 201);
  assert.equal(u.trocarSenha, true);
  const c = await new Cliente().entrar(dados.login, prov);
  assert.equal((await c.req('GET', '/api/estado')).status, 403, 'primeiro acesso exige troca de senha');
  SENHAS[dados.login] = 'senha-final-' + dados.login;
  ok(await c.req('POST', '/api/eu/senha', { atual: prov, nova: SENHAS[dados.login] }));
  return u;
}

test('sem login não há dados; escrita exige o cabeçalho X-Cliente', async () => {
  const c = new Cliente();
  const s = ok(await c.req('GET', '/api/saude')); assert.equal(s.versao, '1.20.0'); assert.equal(s.demo, undefined); assert.equal(s.versaoDemo, true);
  assert.equal((await c.req('GET', '/api/estado')).status, 401);
  assert.equal((await c.req('POST', '/api/entrar', { login: 'admin', senha: SENHA_ADMIN }, { semCabecalho: true })).status, 400);
  assert.equal((await c.req('POST', '/api/entrar', { login: 'admin', senha: 'errada' })).status, 401);
});

test('coordenação cadastra unidades, integrações e profissionais', async () => {
  const admin = await como('admin');
  assert.equal((await admin.req('POST', '/api/unidades', { nome: 'USF Centro', municipio: 'Solidão', ibge: '261440', cnes: '2345678' })).status, 400, 'IBGE com 6 dígitos');
  IDS.solidao = ok(await admin.req('POST', '/api/unidades', { nome: 'USF Centro', municipio: 'Solidão', ibge: '2614402', cnes: '2345678', ine: '0001234567', telefone: '(87) 3800-0000' }), 201).id;
  IDS.tabira = ok(await admin.req('POST', '/api/unidades', { nome: 'USF Bairro Novo', municipio: 'Tabira', ibge: '2614600', cnes: '3456789', ine: '0007654321' }), 201).id;
  assert.equal((await admin.req('PUT', '/api/integracoes/ledi', { cnpj: '11111111111111', razaoSocial: 'X' })).status, 400);
  ok(await admin.req('PUT', '/api/integracoes/ledi', { cnpj: cnpjTeste(), razaoSocial: 'Consórcio Intermunicipal de Saúde do Pajeú', servico: 'Conecta Pajeú Mulher' }));
  ok(await admin.req('PUT', '/api/integracoes/pec/2614402', { url: `http://127.0.0.1:${PORTA_PEC}`, usuario: 'integracao', senha: 'integracao' }));
  const integ = ok(await admin.req('GET', '/api/integracoes'));
  assert.equal(integ.pec.find(x => x.ibge === '2614402').configurado, true);
  assert.equal(integ.pec.find(x => x.ibge === '2614600').configurado, false);
  assert.ok(!JSON.stringify(integ).includes('"senha"'), 'a senha do PEC nunca volta');
  assert.equal(ok(await admin.req('POST', '/api/integracoes/pec/2614402/testar')).ok, true);

  assert.equal((await admin.req('POST', '/api/usuarios', { login: 'semcns', nome: 'Enf. Sem CNS', perfil: 'enfermeira', unidade: IDS.solidao, cbo: '223505', senha: 'provisoria1' })).status, 400);
  assert.equal((await admin.req('POST', '/api/usuarios', { login: 'cnsruim', nome: 'Enf. CNS Ruim', perfil: 'enfermeira', unidade: IDS.solidao, cns: '123456789012345', cbo: '223505', senha: 'provisoria1' })).status, 400);
  IDS.ana = (await criarProfissional(admin, { login: 'ana', nome: 'Ana Lúcia Ferreira', perfil: 'enfermeira', unidade: IDS.solidao, cns: cnsTeste(201), cbo: '223505' })).id;
  await criarProfissional(admin, { login: 'julia', nome: 'Júlia Moraes', perfil: 'enfermeira', unidade: IDS.tabira, cns: cnsTeste(202), cbo: '223505' });
  await criarProfissional(admin, { login: 'marta', nome: 'Marta Lima', perfil: 'regulacao' });
  IDS.renata = (await criarProfissional(admin, { login: 'renata', nome: 'Renata Almeida', perfil: 'especialista', cns: cnsTeste(101), cbo: '225250', area: 'Obstetrícia', vinculo: 'UPE', linhas: ['pn'] })).id;
  IDS.carlos = (await criarProfissional(admin, { login: 'carlos', nome: 'Carlos Menezes', perfil: 'especialista', cns: cnsTeste(102), cbo: '225250', area: 'Ginecologia', linhas: ['colo', 'gin'] })).id;
  await criarProfissional(admin, { login: 'coord', nome: 'Coordenação do Consórcio', perfil: 'gestao' });
  const cfg = ok(await (await como('ana')).req('GET', '/api/config'));
  assert.equal(cfg.unidades[IDS.solidao].cnes, '2345678'); assert.equal(cfg.profissionais[IDS.renata].area, 'Obstetrícia');
  assert.equal(cfg.ledi.remetenteOk, true); assert.equal(cfg.ledi.municipios['2614402'].configurado, true);
  assert.equal((await (await como('ana')).req('GET', '/api/usuarios')).status, 403);
});

const paciente = (n, un, extra = {}) => ({ nome: 'Paciente Teste ' + n + ' Silva', nasc: '1994-05-10', cns: cnsTeste(n), un, tel: '(87) 99999-00' + String(n).padStart(2, '0'), ...extra });

test('cadastro de mulheres com validação de CNS, CPF, duplicidade e unidade', async () => {
  const ana = await como('ana');
  assert.equal((await ana.req('PUT', '/api/doc/pacientes/px', paciente(1, IDS.solidao, { cns: '123456789012345' }))).status, 400);
  assert.equal((await ana.req('PUT', '/api/doc/pacientes/px', paciente(1, IDS.solidao, { nome: 'Maria' }))).status, 400);
  assert.equal((await ana.req('PUT', '/api/doc/pacientes/px', paciente(1, IDS.solidao, { cns: '', cpf: '' }))).status, 400);
  assert.equal((await ana.req('PUT', '/api/doc/pacientes/px', paciente(1, IDS.tabira))).status, 403, 'outra unidade');
  const r = ok(await ana.req('PUT', '/api/doc/pacientes/p1', paciente(11, IDS.solidao, { cpf: cpfTeste(3), gestante: { dum: Date.now() - 26 * 7 * 864e5, risco: 'alto', motivo: 'Hipertensão' } })));
  assert.equal(r.doc.tel, '87999990011'); assert.equal(r.doc.criadoPor, 'Ana Lúcia Ferreira');
  assert.equal((await ana.req('PUT', '/api/doc/pacientes/p9', paciente(11, IDS.solidao))).status, 409, 'CNS duplicado');
  ok(await ana.req('PUT', '/api/doc/pacientes/p2', paciente(12, IDS.solidao)));
  ok(await (await como('julia')).req('PUT', '/api/doc/pacientes/p3', paciente(13, IDS.tabira)));
});

test('minimização (LGPD): cada perfil recebe só o que precisa', async () => {
  assert.deepEqual(Object.keys(ok(await (await como('ana')).req('GET', '/api/estado')).pacientes).sort(), ['p1', 'p2']);
  assert.deepEqual(Object.keys(ok(await (await como('julia')).req('GET', '/api/estado')).pacientes), ['p3']);
  assert.deepEqual(Object.keys(ok(await (await como('renata')).req('GET', '/api/estado')).pacientes), [], 'especialista sem pedido não vê ninguém');
  assert.equal(Object.keys(ok(await (await como('marta')).req('GET', '/api/estado')).pacientes).length, 3);
  assert.equal((await (await como('ana')).req('GET', '/api/doc/pacientes/p3')).status, 404);
});

test('pedido: UBS cria, regulação agenda, especialista assina', async () => {
  const ana = await como('ana'), marta = await como('marta'), renata = await como('renata');
  const r = ok(await ana.req('PUT', '/api/doc/pedidos/r1', { pac: 'p1', linha: 'pn', motivo: '26 semanas, PA 150/96.', risco: 'alto', vuln: [], consent: true, status: 'agendado', esp: IDS.renata }));
  assert.equal(r.doc.status, 'fila', 'a UBS não agenda'); assert.equal(r.doc.criadoPorId, IDS.ana); assert.equal(r.doc.esp, undefined);
  assert.equal((await marta.req('PUT', '/api/doc/pedidos/r1', { ...r.doc, status: 'agendado', esp: 'naoexiste', quando: Date.now() + 864e5 })).status, 400);
  const ag = ok(await marta.req('PUT', '/api/doc/pedidos/r1', { ...r.doc, status: 'agendado', esp: IDS.renata, quando: Date.now() - 60e3 }));
  assert.equal(ag.doc.agendadoPor, 'Marta Lima');
  assert.deepEqual(Object.keys(ok(await renata.req('GET', '/api/estado')).pacientes), ['p1'], 'agora a especialista vê a paciente');
  assert.equal((await ana.req('PUT', '/api/doc/pedidos/r1', { ...ag.doc, status: 'concluido' })).status, 403);
  assert.equal((await (await como('carlos')).req('PUT', '/api/doc/pedidos/r1', { ...ag.doc, status: 'concluido' })).status, 403);
  const fhir = JSON.parse(fs.readFileSync(path.join(raiz, 'test/rac-exemplo.json'), 'utf8'));
  IDS.ficha = crypto.randomUUID();
  const fim = ok(await renata.req('PUT', '/api/doc/pedidos/r1', { ...ag.doc, status: 'concluido', registro: { s: 'Cefaleia leve', o: 'PA 150/96', cid: 'O13', p: 'Encaminhar à maternidade de referência se PA ≥ 160/110.', ids: { ficha: IDS.ficha } }, interop: { fhir } }));
  assert.equal(fim.doc.assinadoPor, 'Renata Almeida'); assert.ok(fim.doc.concluidoEm);
  assert.equal((await renata.req('PUT', '/api/doc/pedidos/r1', { ...fim.doc, registro: { ...fim.doc.registro, p: 'mudou' } })).status, 409, 'assinado não muda');
  // Atendimento assinado entra na fila da RNDS (RATI) e é enviado com o token e o CNS do profissional
  for (let i = 0; i < 60 && !rndsRecebidos.length; i++) await new Promise(r => setTimeout(r, 100));
  assert.equal(rndsRecebidos.length, 1, 'enviado à RNDS');
  assert.equal(rndsRecebidos[0].h['x-authorization-server'], 'Bearer tk-rnds');
  assert.equal(rndsRecebidos[0].b.identifier.system, 'http://www.saude.gov.br/fhir/r4/NamingSystem/BRRNDS-1234-teste');
  const comp = rndsRecebidos[0].b.entry.find(e => e.resource.resourceType === 'Composition');
  assert.equal(comp.resource.type.coding[0].code, 'RATI');
  const adm = await como('admin');
  for (let i = 0; i < 30; i++) { const st = ok(await adm.req('GET', '/api/rnds')); if (st.fila[0] && st.fila[0].status === 'enviado') break; await new Promise(r => setTimeout(r, 100)); }
  const st = ok(await adm.req('GET', '/api/rnds'));
  assert.equal(st.configurado, true); assert.equal(st.fila[0].tipo, 'RATI'); assert.equal(st.fila[0].status, 'enviado'); assert.equal(st.fila[0].resposta, 'Bundle/rnds-1');
  assert.equal((await renata.req('GET', '/api/rnds')).status, 403, 'só a administração vê a RNDS');
});

test('LEDI: ficha Thrift, arquivo .esus e envio ao PEC do município', async () => {
  const renata = await como('renata');
  const pv = ok(await renata.req('GET', '/api/ledi/previa/r1'));
  assert.deepEqual(pv.erros, []); assert.equal(pv.nomeArquivo, '2345678-' + IDS.ficha + '.esus');
  assert.equal(pv.ficha.headerTransport.lotacaoFormPrincipal.profissionalCNS, cnsTeste(201), 'enfermeira que pediu é a responsável');
  assert.equal(pv.transporte.remetente.cpfOuCnpj, cnpjTeste());
  const arq = await renata.req('GET', '/api/ledi/arquivo/r1', null, { bruto: true });
  assert.equal(lerArquivo(arq.buf).transporte.tipoDadoSerializado, 4);
  assert.equal((await (await como('julia')).req('GET', '/api/ledi/previa/r1')).status, 403);
  const env = ok(await renata.req('POST', '/api/ledi/enviar/r1'));
  assert.equal(env.status, 'enviado'); assert.equal(env.http, 201);
  const recebidas = await (await fetch(`http://127.0.0.1:${PORTA_PEC}/`)).json();
  assert.ok(recebidas.recebidas.some(x => x.aceita && x.uuid === '2345678-' + IDS.ficha));
});

test('FHIR: atendimento assinado vai ao repositório como transação', async () => {
  assert.equal((await (await como('carlos')).req('POST', '/api/fhir/enviar/r1')).status, 403);
  const r = ok(await (await como('renata')).req('POST', '/api/fhir/enviar/r1'));
  assert.equal(recebido.type, 'transaction'); assert.ok(r.recursos.length > 3);
});

test('contato pela ferramenta: mensagem, registro de ligação/WhatsApp e videochamada', async () => {
  const ana = await como('ana');
  ok(await ana.req('POST', '/api/contato/p1/mensagem', { txt: 'Bom dia, Paciente. Como está a pressão hoje?' }));
  const k = ok(await ana.req('POST', '/api/contato/p1/registro', { canal: 'whatsapp', desfecho: 'Orientada, segue em casa' }));
  assert.equal(k.por, 'Ana Lúcia Ferreira');
  assert.equal((await ana.req('POST', '/api/contato/p1/registro', { canal: 'pombo', desfecho: 'x' })).status, 400);
  const v = ok(await ana.req('POST', '/api/contato/p1/video', {}));
  assert.match(v.link, /^\/sala\.html#s[0-9a-f]{16}$/); assert.match(v.linkConvite, /\/sala\.html#s[0-9a-f]{16}\.[A-Za-z0-9_-]{24}$/, 'link de convite com token');
  assert.equal((await (await como('julia')).req('POST', '/api/contato/p1/mensagem', { txt: 'oi' })).status, 403);
  const e = ok(await ana.req('GET', '/api/estado'));
  assert.equal(e.conversas.p1.msgs.filter(m => m.de === 'equipe').length, 2);
  assert.equal(Object.values(e.contatos).filter(c => c.pac === 'p1').length, 3);
});

test('Portal da Mulher: convite, ativação, mensagens, pressão com alerta e confirmação', async () => {
  const ana = await como('ana');
  const cv = ok(await ana.req('POST', '/api/pacientes/p1/convite', {}));
  assert.match(cv.codigo, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal((await (await como('marta')).req('POST', '/api/pacientes/p1/convite', {})).status, 403);
  const m = new Cliente();
  assert.equal((await m.req('POST', '/api/portal/ativar', { documento: cnsTeste(11), nascimento: '1990-01-01', codigo: cv.codigo, senha: 'minhasenha' })).status, 400, 'nascimento errado');
  ok(await m.req('POST', '/api/portal/ativar', { documento: cnsTeste(11), nascimento: '1994-05-10', codigo: cv.codigo.toLowerCase(), senha: 'minhasenha' }));
  assert.equal((await new Cliente().req('POST', '/api/portal/ativar', { documento: cnsTeste(11), nascimento: '1994-05-10', codigo: cv.codigo, senha: 'outra-senha' })).status, 400, 'código só vale uma vez');
  const eu = ok(await m.req('GET', '/api/eu')); assert.equal(eu.usuario.perfil, 'cidada');
  assert.equal((await m.req('GET', '/api/estado')).status, 404, 'cidadã não acessa a API da equipe');
  assert.equal((await m.req('GET', '/api/doc/pacientes/p2')).status, 404);
  let pt = ok(await m.req('GET', '/api/portal'));
  assert.equal(pt.nome, 'Paciente Teste 11 Silva'); assert.equal(pt.unidade.nome, 'USF Centro'); assert.equal(pt.monitorarPressao, true);
  assert.ok(pt.mensagens.some(x => x.de === 'equipe' && x.sala), 'recebe o convite da sala'); assert.ok(pt.salas.length >= 1 && pt.salas[0].aberta, 'vê a sala aberta no Início');
  assert.equal(pt.consultas[0].status, 'concluido'); assert.equal(pt.consultas[0].especialidade, 'Obstetrícia');
  assert.equal(JSON.stringify(pt).includes('Cefaleia'), false, 'notas clínicas internas não vão ao portal');
  assert.match(ok(await m.req('POST', '/api/portal/mensagem', { txt: 'Estou com dor de cabeça desde ontem.' }), 403).erro, /Pedir atendimento/, 'a cidadã não envia mensagens: pede atendimento');
  assert.equal((await m.req('POST', '/api/portal/pressao', { s: 90, d: 120 })).status, 400);
  const pa = ok(await m.req('POST', '/api/portal/pressao', { s: 165, d: 100, sintomas: ['Dor de cabeça forte'] }));
  assert.equal(pa.nivel, 'urgente'); assert.match(pa.orientacao, /192/);
  const e = ok(await ana.req('GET', '/api/estado'));
  assert.ok(e.conversas.p1.msgs.filter(x => x.de === 'equipe').every(x => x.lidaEm), 'equipe vê que a mensagem foi lida');
  assert.ok(Object.values(e.alertas).some(a => a.pac === 'p1' && a.nivel === 'urgente' && a.status === 'aberto'));
  assert.equal(e.pacientes.p1.portal.status, 'ativo');
  // nova consulta agendada e confirmada pelo portal
  const ped = ok(await ana.req('PUT', '/api/doc/pedidos/r2', { pac: 'p1', linha: 'pn', motivo: 'Retorno após alerta de pressão.', risco: 'alto', vuln: [], consent: true })).doc;
  ok(await (await como('marta')).req('PUT', '/api/doc/pedidos/r2', { ...ped, status: 'agendado', esp: IDS.renata, quando: Date.now() + 2 * 864e5 }));
  pt = ok(await m.req('GET', '/api/portal'));
  assert.equal(pt.consultas.find(x => x.id === 'r2').status, 'agendado');
  ok(await m.req('POST', '/api/portal/confirmar/r2', {}));
  assert.equal(ok(await ana.req('GET', '/api/doc/pedidos/r2')).confirmado, true);
  assert.equal((await m.req('POST', '/api/portal/confirmar/r1', {})).status, 404);
  // login de volta pelo CPF
  const m2 = new Cliente();
  assert.equal((await m2.req('POST', '/api/portal/entrar', { documento: cpfTeste(3), senha: 'errada' })).status, 401);
  ok(await m2.req('POST', '/api/portal/entrar', { documento: cpfTeste(3), senha: 'minhasenha' }));
  assert.equal((await new Cliente().req('POST', '/api/entrar', { login: eu.usuario.login, senha: 'minhasenha' })).status, 401, 'cidadã não entra pela porta da equipe');
  // bloquear acesso encerra a sessão
  ok(await ana.req('POST', '/api/pacientes/p1/portal', {}));
  assert.equal((await m2.req('GET', '/api/portal')).status, 401);
});

test('anexos: foto ou PDF guardado no servidor, com acesso controlado', async () => {
  const ana = await como('ana');
  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
  assert.equal((await ana.req('POST', '/api/anexos?pac=p1&nome=x.exe', null, { tipo: 'application/x-msdownload', dados: png })).status, 415);
  const a = ok(await ana.req('POST', '/api/anexos?pac=p1&nome=cartao-gestante.png', null, { tipo: 'image/png', dados: png }), 201);
  const lido = await ana.req('GET', '/api/anexos/' + a.id, null, { bruto: true });
  assert.ok(lido.buf.equals(png)); assert.equal(lido.headers.get('content-type'), 'image/png');
  assert.equal((await (await como('julia')).req('GET', '/api/anexos/' + a.id, null, { bruto: true })).status, 404);
  assert.equal((await (await como('renata')).req('GET', '/api/anexos/' + a.id, null, { bruto: true })).status, 200, 'especialista da paciente vê');
  assert.equal((await (await como('julia')).req('POST', '/api/anexos?pac=p1&nome=a.png', null, { tipo: 'image/png', dados: png })).status, 403);
});

test('área pública: pedido de atendimento, pedido de ajuda sigiloso e limites', async () => {
  const pub = new Cliente();
  const info = ok(await pub.req('GET', '/api/publico'));
  assert.equal(info.unidades.length, 2); assert.ok(info.assuntos.violencia);
  // CNES, endereço e telefone da unidade são dados públicos; credenciais e cadastros internos não aparecem
  assert.ok(!/senha|usuario|criado|integracao/.test(JSON.stringify(info)), 'área pública não expõe dados internos');
  assert.equal((await pub.req('POST', '/api/publico/solicitacao', { un: IDS.solidao, nome: 'Rosa', tel: '87999998888', assunto: 'preventivo' })).status, 400, 'sem LGPD');
  assert.equal((await pub.req('POST', '/api/publico/solicitacao', { un: IDS.solidao, nome: 'Rosa', tel: '123', assunto: 'preventivo', lgpd: true })).status, 400, 'telefone');
  ok(await pub.req('POST', '/api/publico/solicitacao', { un: IDS.solidao, nome: 'Rosa Maria', tel: '(87) 99999-8888', nasc: '1980-02-02', assunto: 'preventivo', obs: 'Nunca fiz o preventivo.', lgpd: true }), 201);
  ok(await pub.req('POST', '/api/publico/solicitacao', { un: IDS.solidao, nome: 'Flor', tel: '87988887777', assunto: 'violencia', horario: 'de manhã', lgpd: true }), 201);
  ok(await pub.req('POST', '/api/publico/solicitacao', { un: IDS.solidao, nome: 'Robô', tel: '87988887777', assunto: 'outro', lgpd: true, site: 'http://spam' }));
  const e = ok(await (await como('ana')).req('GET', '/api/estado'));
  const sols = Object.entries(e.solicitacoes);
  assert.equal(sols.length, 2, 'a armadilha não grava');
  assert.ok(sols.some(([, x]) => x.sigiloso && x.assunto === 'violencia'));
  assert.deepEqual(ok(await (await como('marta')).req('GET', '/api/estado')).solicitacoes, {}, 'regulação não vê pedidos das mulheres');
  const [sid, sol] = sols.find(([, x]) => x.assunto === 'preventivo');
  const at = ok(await (await como('ana')).req('PUT', '/api/doc/solicitacoes/' + sid, { ...sol, status: 'resolvida', desfecho: 'Cadastrada e agendada', nome: 'mudou' })).doc;
  assert.equal(at.porNome, 'Ana Lúcia Ferreira'); assert.equal(at.nome, 'Rosa Maria', 'a equipe não altera o pedido da mulher');
  assert.equal((await (await como('ana')).req('PUT', '/api/doc/solicitacoes/novo1', { un: IDS.solidao })).status, 400);
  for (let i = 0; i < 4; i++) await pub.req('POST', '/api/publico/solicitacao', { un: IDS.solidao, nome: 'X' + i, tel: '87988887777', assunto: 'outro', lgpd: true });
  assert.equal((await pub.req('POST', '/api/publico/solicitacao', { un: IDS.solidao, nome: 'Y', tel: '87988887777', assunto: 'outro', lgpd: true })).status, 429, 'limite por aparelho');
});

test('Meus cuidados: exames liberados, rastreamento e unidade móvel no Portal', async () => {
  const ana = await como('ana'), coord = await como('coord');
  const cv = ok(await ana.req('POST', '/api/pacientes/p2/convite', {}));
  const m = new Cliente();
  ok(await m.req('POST', '/api/portal/ativar', { documento: cnsTeste(12), nascimento: '1994-05-10', codigo: cv.codigo, senha: 'senha-p2' }));
  let pt = ok(await m.req('GET', '/api/portal'));
  assert.equal(pt.cuidados.itens.find(i => i.id === 'colo').status, 'pendente');
  // exame aguardando resultado não pode ser liberado
  assert.equal((await ana.req('PUT', '/api/doc/exames/e0', { pac: 'p2', tipo: 'dnahpv', data: '2026-10-01', conclusao: 'aguardando', liberado: true })).status, 400);
  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
  const anx = ok(await ana.req('POST', '/api/anexos?pac=p2&nome=laudo-hpv.png', null, { tipo: 'image/png', dados: png }), 201);
  ok(await ana.req('PUT', '/api/doc/exames/e1', { pac: 'p2', tipo: 'dnahpv', data: '2026-10-01', conclusao: 'normal', resultado: 'DNA-HPV oncogênico não detectado.', orientacao: 'Repetir em 5 anos.', anexo: { id: anx.id }, liberado: false }));
  pt = ok(await m.req('GET', '/api/portal'));
  assert.equal(pt.exames.length, 0, 'não liberado não aparece');
  assert.equal(pt.cuidados.itens.find(i => i.id === 'colo').status, 'em_dia', 'mas conta para o rastreamento');
  ok(await ana.req('PUT', '/api/doc/exames/e1', { pac: 'p2', tipo: 'dnahpv', data: '2026-10-01', conclusao: 'normal', resultado: 'DNA-HPV oncogênico não detectado.', orientacao: 'Repetir em 5 anos.', anexo: { id: anx.id }, liberado: true }));
  pt = ok(await m.req('GET', '/api/portal'));
  assert.equal(pt.exames[0].tipo, 'Teste de DNA-HPV'); assert.ok(pt.mensagens.some(x => /resultado do seu exame/.test(x.txt)));
  const arq = await m.req('GET', '/api/portal/anexo/' + anx.id, null, { bruto: true }); assert.equal(arq.status, 200); assert.ok(arq.buf.equals(png));
  const anx2 = ok(await ana.req('POST', '/api/anexos?pac=p1&nome=outro.png', null, { tipo: 'image/png', dados: png }), 201);
  assert.equal((await m.req('GET', '/api/portal/anexo/' + anx2.id, null, { bruto: true })).status, 404, 'só os próprios exames liberados');
  assert.equal((await m.req('GET', '/api/anexos/' + anx.id, null, { bruto: true })).status, 404, 'a rota da equipe continua fechada');
  // unidade móvel
  const amanha = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  assert.equal((await ana.req('PUT', '/api/doc/acoes/ac1', { data: amanha })).status, 403, 'só a coordenação agenda a unidade móvel');
  ok(await coord.req('PUT', '/api/doc/acoes/ac1', { data: amanha, hora: '08:00', ibge: '2614402', local: 'Escola do Sítio Caldeirão', servicos: ['mamografia', 'preventivo'], vagas: 2 }));
  ok(await coord.req('PUT', '/api/doc/acoes/ac2', { data: amanha, hora: '08:00', ibge: '2614600', local: 'Praça de Tabira', servicos: ['mamografia'] }));
  pt = ok(await m.req('GET', '/api/portal'));
  assert.deepEqual(pt.acoes.map(a => a.id), ['ac1'], 'só as ações do município dela');
  ok(await m.req('POST', '/api/portal/acao/ac1/inscrever', {}));
  assert.equal(ok(await m.req('GET', '/api/portal')).acoes[0].inscrita, true);
  const pub = new Cliente();
  assert.equal(ok(await pub.req('GET', '/api/publico')).acoes.length, 2);
  ok(await pub.req('POST', '/api/publico/acao/ac1/inscrever', { nome: 'Joana Pereira', tel: '87977776666', lgpd: true }), 201);
  assert.equal((await pub.req('POST', '/api/publico/acao/ac1/inscrever', { nome: 'Outra Pessoa', tel: '87966665555', lgpd: true })).status, 409, 'vagas esgotadas');
  const ac = ok(await coord.req('GET', '/api/doc/acoes/ac1'));
  assert.equal(ac.inscritas.length, 2);
  ok(await coord.req('PUT', '/api/doc/acoes/ac1', { ...ac, vagas: 5, inscritas: [] }));
  assert.equal(ok(await coord.req('GET', '/api/doc/acoes/ac1')).inscritas.length, 2, 'inscrições não são apagadas pela edição');
  // lembrete automático da consulta marcada para as próximas 24 horas
  const ped = ok(await ana.req('PUT', '/api/doc/pedidos/r3', { pac: 'p2', linha: 'colo', motivo: 'Orientação após resultado do exame.', risco: 'baixo', vuln: [], consent: true })).doc;
  ok(await (await como('marta')).req('PUT', '/api/doc/pedidos/r3', { ...ped, status: 'agendado', esp: IDS.carlos, quando: Date.now() + 20 * 3600e3 }));
  await new Promise(r => setTimeout(r, 1200));
  pt = ok(await m.req('GET', '/api/portal'));
  assert.equal(pt.mensagens.filter(x => /^Lembrete: sua consulta/.test(x.txt)).length, 1, 'um lembrete, uma vez só');
  assert.ok(pt.mensagens.some(x => /^Lembrete: a unidade móvel/.test(x.txt)) === false, 'ação daqui a 3 dias ainda não tem lembrete');
  // pedido de ajuda sigiloso pelo Portal não vai para a conversa
  ok(await m.req('POST', '/api/portal/solicitacao', { assunto: 'violencia', telSeguro: '87955554444', horario: 'à tarde' }), 201);
  pt = ok(await m.req('GET', '/api/portal'));
  assert.ok(!JSON.stringify(pt).includes('violencia') || !pt.solicitacoes.length, 'o pedido sigiloso não aparece no Portal');
  assert.ok(!pt.mensagens.some(x => /viol/i.test(x.txt)));
  const e = ok(await ana.req('GET', '/api/estado'));
  assert.ok(Object.values(e.solicitacoes).some(x => x.pac === 'p2' && x.sigiloso && x.tel === '87955554444'));
});

test('notificações no celular: assinatura, envio cifrado (RFC 8291) e VAPID', async () => {
  // Serviço de push falso em HTTPS: recebe, confere os cabeçalhos e decifra como o navegador faria
  const certDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-tls-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-keyout', path.join(certDir, 'k.pem'), '-out', path.join(certDir, 'c.pem'), '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore' });
  const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const authSec = crypto.randomBytes(16);
  const recebidos = [];
  const srv = https.createServer({ key: fs.readFileSync(path.join(certDir, 'k.pem')), cert: fs.readFileSync(path.join(certDir, 'c.pem')) }, (req, res) => {
    const partes = []; req.on('data', c => partes.push(c)); req.on('end', () => {
      const b = Buffer.concat(partes); const sal = b.subarray(0, 16), idlen = b[20], asPub = b.subarray(21, 21 + idlen), ct = b.subarray(21 + idlen);
      const ikm = Buffer.from(crypto.hkdfSync('sha256', ua.computeSecret(asPub), authSec, Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), asPub]), 32));
      const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, sal, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
      const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, sal, Buffer.from('Content-Encoding: nonce\0'), 12));
      const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(ct.subarray(ct.length - 16));
      const plano = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
      recebidos.push({ url: req.url, auth: req.headers.authorization, enc: req.headers['content-encoding'], urg: req.headers.urgency, msg: JSON.parse(plano.subarray(0, plano.lastIndexOf(2)).toString()) });
      res.writeHead(req.url === '/expirada' ? 410 : 201); res.end();
    });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const porta = srv.address().port;
  try {
    const ana = await como('ana');
    const ch = ok(await ana.req('GET', '/api/push/chave'));
    assert.equal(Buffer.from(ch.chave, 'base64url').length, 65); assert.equal(ch.ativo, false);
    assert.equal((await ana.req('POST', '/api/push/assinar', { endpoint: 'http://inseguro', keys: {} })).status, 400);
    ok(await ana.req('POST', '/api/push/assinar', { endpoint: `https://127.0.0.1:${porta}/ana`, keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: authSec.toString('base64url') } }));
    assert.equal(ok(await ana.req('GET', '/api/push/chave')).ativo, true);
    // a cidadã também assina (p2 tem acesso ao Portal) e uma assinatura já expirada
    const m = new Cliente(); ok(await m.req('POST', '/api/portal/entrar', { documento: cnsTeste(12), senha: 'senha-p2' }));
    ok(await m.req('POST', '/api/push/assinar', { endpoint: `https://127.0.0.1:${porta}/maria`, keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: authSec.toString('base64url') } }));
    ok(await m.req('POST', '/api/push/assinar', { endpoint: `https://127.0.0.1:${porta}/expirada`, keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: authSec.toString('base64url') } }));
    ok(await m.req('POST', '/api/portal/pressao', { s: 170, d: 112 }));
    ok(await ana.req('POST', '/api/contato/p2/mensagem', { txt: 'Oi, vimos sua pressão. Vamos ligar agora.' }));
    await new Promise(r => setTimeout(r, 800));
    const paraAna = recebidos.filter(x => x.url === '/ana'), paraMaria = recebidos.filter(x => x.url === '/maria');
    assert.ok(paraAna.some(x => /URGENTE/.test(x.msg.corpo) && x.urg === 'high'), 'a enfermeira recebe o alerta urgente');
    assert.ok(paraMaria.some(x => /nova mensagem/.test(x.msg.corpo)), 'a mulher recebe o aviso da mensagem');
    assert.ok(recebidos.every(x => x.enc === 'aes128gcm' && /^vapid t=.+, k=/.test(x.auth)));
    assert.ok(!JSON.stringify(recebidos.map(x => x.msg)).includes('170'), 'o aviso não leva dado clínico para a tela bloqueada');
    const antes = recebidos.filter(x => x.url === '/expirada').length; assert.ok(antes >= 1);
    ok(await ana.req('POST', '/api/contato/p2/mensagem', { txt: 'Outra mensagem.' }));
    await new Promise(r => setTimeout(r, 600));
    assert.equal(recebidos.filter(x => x.url === '/expirada').length, antes, 'assinatura expirada (410) é apagada');
  } finally { srv.close(); fs.rmSync(certDir, { recursive: true, force: true }); }
});

test('endereço público detectado atrás de HTTPS e cookie seguro', async () => {
  const r = await fetch(BASE + '/api/entrar', { method: 'POST', headers: { 'X-Cliente': 't', 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https', 'X-Forwarded-Host': 'exemplo-teste.trycloudflare.com' }, body: JSON.stringify({ login: 'ana', senha: SENHAS.ana }) });
  assert.equal(r.status, 200); assert.match(r.headers.get('set-cookie'), /; Secure/);
  const cfg = ok(await (await como('ana')).req('GET', '/api/config'));
  assert.equal(cfg.enderecoPublico, 'https://exemplo-teste.trycloudflare.com');
  const local = await fetch(BASE + '/api/entrar', { method: 'POST', headers: { 'X-Cliente': 't', 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'ana', senha: SENHAS.ana }) });
  assert.doesNotMatch(local.headers.get('set-cookie'), /Secure/, 'na rede local (http) o cookie continua funcionando');
});

test('conteúdos educativos: revisão e edição pela coordenação', async () => {
  const pub = ok(await new Cliente().req('GET', '/api/publico'));
  assert.equal(pub.conteudos.length, 31, '20 folhetos até a v1.17 e 11 novos na v1.18'); assert.equal(pub.conteudos.find(c => c.id === 'mama').revisadoPor, undefined);
  assert.ok(pub.temasConteudo && pub.temasConteudo.gravidez, 'temas do Saiba mais');
  assert.ok(pub.conteudos.every(c => c.tema && pub.temasConteudo[c.tema]), 'todo folheto padrão tem tema');
  const novos = ['vacinas-gestacao', 'sifilis-hiv-gestacao', 'pressao-gravidez', 'diabetes-gestacional', 'suplementos-gestacao', 'dengue-gestacao', 'direitos-gestante', 'amamentacao', 'hpv-vacina', 'pep', 'climaterio'];
  for (const id of novos) { const c = pub.conteudos.find(x => x.id === id); assert.ok(c, id); assert.ok(c.fontes.length && c.fontes.every(f => /^https:\/\//.test(f.url)), 'fontes oficiais em ' + id); }
  assert.equal((await (await como('ana')).req('PUT', '/api/conteudos/mama', { titulo: 'X', corpo: ['y'] })).status, 403);
  const coord = await como('coord');
  const mama = ok(await coord.req('GET', '/api/conteudos')).find(c => c.id === 'mama');
  ok(await coord.req('PUT', '/api/conteudos/mama', { ...mama, corpo: mama.corpo.concat('Em Solidão, a unidade móvel passa a cada 3 meses.'), revisado: true }));
  ok(await coord.req('PUT', '/api/conteudos/sifilis-gestacao', { titulo: 'Sífilis na gravidez', resumo: 'Teste e tratamento no pré-natal.', corpo: ['Faça o teste rápido no pré-natal.', ['Teste no 1º e no 3º trimestre', 'Parceiro também']], revisado: true }));
  ok(await coord.req('PUT', '/api/conteudos/planejamento', { titulo: 'Planejar ou evitar a gravidez', corpo: ['x'], ativo: false }));
  const pep = ok(await coord.req('GET', '/api/conteudos')).find(c => c.id === 'pep');
  ok(await coord.req('PUT', '/api/conteudos/pep', { titulo: pep.titulo, resumo: pep.resumo, corpo: pep.corpo, revisado: true }));
  ok(await coord.req('PUT', '/api/conteudos/sifilis-gestacao', { titulo: 'Sífilis na gravidez', corpo: ['x'], tema: 'gravidez', fontes: [{ titulo: 'MS', url: 'https://www.gov.br/aids' }, { titulo: 'ruim', url: 'javascript:alert(1)' }], revisado: true }));
  const depois = ok(await new Cliente().req('GET', '/api/publico')).conteudos;
  assert.equal(depois.find(c => c.id === 'pep').fontes.length, 2, 'edição sem fontes mantém as fontes do padrão');
  const sif = depois.find(c => c.id === 'sifilis-gestacao'); assert.equal(sif.tema, 'gravidez'); assert.deepEqual(sif.fontes, [{ titulo: 'MS', url: 'https://www.gov.br/aids' }], 'só links https');
  assert.equal(depois.find(c => c.id === 'mama').revisadoPor, 'Coordenação do Consórcio');
  assert.ok(depois.find(c => c.id === 'mama').corpo.some(x => /Solidão/.test(x)));
  assert.ok(depois.some(c => c.id === 'sifilis-gestacao')); assert.ok(!depois.some(c => c.id === 'planejamento'), 'desativado some do Portal');
});

test('cópia de segurança diária do banco', async () => {
  const arqs = fs.readdirSync(path.join(dir, 'backups'));
  assert.ok(arqs.some(f => /^conecta-\d{4}-\d{2}-\d{2}\.db$/.test(f)));
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(path.join(dir, 'backups', arqs[0]), { readOnly: true });
  assert.ok(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='docs'").get().n === 1); db.close();
});

test('mensagens de voz: só a equipe envia; a mulher ouve, quem não pode não ouve', async () => {
  const audio = Buffer.concat([Buffer.from('1A45DFA3', 'hex'), crypto.randomBytes(800)]);
  const m = new Cliente(); ok(await m.req('POST', '/api/portal/entrar', { documento: cnsTeste(12), senha: 'senha-p2' }));
  assert.equal((await m.req('POST', '/api/portal/audio?dur=7', null, { tipo: 'audio/webm;codecs=opus', dados: audio })).status, 403, 'a cidadã não envia mensagem de voz');
  const ana = await como('ana');
  assert.equal((await ana.req('POST', '/api/contato/p2/audio?dur=12', null, { tipo: 'text/plain', dados: audio })).status, 415);
  ok(await ana.req('POST', '/api/contato/p2/audio?dur=12', null, { tipo: 'audio/mp4', dados: audio }));
  const P = ok(await m.req('GET', '/api/portal'));
  const daEquipe = P.mensagens.filter(x => x.audio && x.de === 'equipe').slice(-1)[0];
  assert.ok(daEquipe && daEquipe.audio.dur === 12);
  const r1 = await m.req('GET', '/api/portal/anexo/' + daEquipe.audio.id, null, { bruto: true });
  assert.equal(r1.status, 200); assert.ok(r1.buf.equals(audio));
  // a regulação não grava para a mulher; sem login não ouve
  assert.equal((await (await como('marta')).req('POST', '/api/contato/p2/audio?dur=3', null, { tipo: 'audio/webm', dados: audio })).status, 403);
  assert.equal((await new Cliente().req('GET', '/api/portal/anexo/' + daEquipe.audio.id, null, { bruto: true })).status, 401, 'sem login não ouve');
});

test('folhetos: estrofes, autoria e áudio declamado', async () => {
  const coord = await como('coord');
  const prev = ok(await coord.req('GET', '/api/conteudos')).find(c => c.id === 'prenatal');
  ok(await coord.req('PUT', '/api/conteudos/prenatal', { titulo: prev.titulo, resumo: prev.resumo, corpo: prev.corpo.concat({ estrofe: ['Verso um', 'Verso dois', ''] }), autoria: 'Versos de teste, Tabira', revisado: true }));
  const audio = crypto.randomBytes(3000);
  assert.equal((await (await como('ana')).req('POST', '/api/conteudos/prenatal/audio', null, { tipo: 'audio/mpeg', dados: audio })).status, 403);
  const c1 = ok(await coord.req('POST', '/api/conteudos/prenatal/audio', null, { tipo: 'audio/mpeg', dados: audio }));
  assert.equal(c1.audio.tipo, 'audio/mpeg'); assert.ok(c1.revisadoEm, 'enviar o áudio não desfaz a revisão');
  const pub = ok(await new Cliente().req('GET', '/api/publico')).conteudos.find(c => c.id === 'prenatal');
  assert.deepEqual(pub.corpo.slice(-1)[0], { estrofe: ['Verso um', 'Verso dois'] });
  assert.equal(pub.autoria, 'Versos de teste, Tabira');
  const r = await new Cliente().req('GET', '/api/publico/audio/prenatal', null, { bruto: true });
  assert.equal(r.status, 200); assert.ok(r.buf.equals(audio));
  // editar o texto mantém o áudio; remover o áudio tira o arquivo do ar
  ok(await coord.req('PUT', '/api/conteudos/prenatal', { titulo: prev.titulo, resumo: prev.resumo, corpo: prev.corpo, autoria: '' }));
  assert.ok(ok(await new Cliente().req('GET', '/api/publico')).conteudos.find(c => c.id === 'prenatal').audio);
  ok(await coord.req('DELETE', '/api/conteudos/prenatal/audio'));
  assert.equal((await new Cliente().req('GET', '/api/publico/audio/prenatal', null, { bruto: true })).status, 404);
});

test('unidades de saúde de Tabira e Solidão (CNES)', async () => {
  const { ESTABELECIMENTOS, MUNICIPIOS } = await import('../lib/estabelecimentos.js');
  assert.ok(ESTABELECIMENTOS.length >= 30);
  const cnes = ESTABELECIMENTOS.map(e => e.cnes);
  assert.equal(new Set(cnes).size, cnes.length, 'CNES sem repetição');
  for (const e of ESTABELECIMENTOS) {
    assert.match(e.cnes, /^\d{7}$/); assert.ok(MUNICIPIOS[e.ibge], e.nome);
    for (const t of e.telefones) assert.match(t, /^\(\d{2}\) \d{4,5}-\d{4}$/, e.nome);
    for (const q of e.equipes) assert.match(q.ine, /^\d{10}$/, e.nome);
  }
  assert.equal(ESTABELECIMENTOS.filter(e => e.tipo === 'ubs' && e.ibge === '2614600').length, 14);
  assert.equal(ESTABELECIMENTOS.filter(e => e.tipo === 'ubs' && e.ibge === '2614402').length, 3);
  // servidor novo com a sincronização ligada: todas entram no cadastro e aparecem no Portal com os contatos
  const d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-un-'));
  const porta = 18000 + Math.floor(Math.random() * 1000);
  const p2 = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), stdio: 'pipe', env: { ...process.env, MODO_INTEGRADO: '0', PORT: String(porta), DATA_DIR: d2, ADMIN_SENHA: 'admin-unidades-1', BACKUP_ATRASO_MS: '999999' } });
  try {
    let pub;
    for (let i = 0; i < 50 && !pub; i++) { try { pub = await (await fetch(`http://127.0.0.1:${porta}/api/publico`)).json(); } catch { await new Promise(r => setTimeout(r, 100)); } }
    assert.equal(pub.unidades.length, ESTABELECIMENTOS.length);
    const centro = pub.unidades.find(u => u.cnes === '2635631');
    assert.equal(centro.municipio, 'Tabira'); assert.deepEqual(centro.telefones, ['(87) 3847-1287']); assert.ok(centro.horario && centro.endereco && centro.servicos.length);
    assert.equal(pub.unidades[0].municipio, 'Solidão'); assert.equal(pub.unidades[0].tipo, 'ubs', 'Saúde da Família primeiro');
    assert.ok(pub.contatosMunicipais.find(m => m.municipio === 'Solidão').contatos[0].telefones.length);
    // uma mulher pede atendimento a uma unidade do catálogo
    const r = await fetch(`http://127.0.0.1:${porta}/api/publico/solicitacao`, { method: 'POST', headers: { 'X-Cliente': 't', 'Content-Type': 'application/json' }, body: JSON.stringify({ un: centro.id, nome: 'Rosa Lima', tel: '87999998888', nasc: '1980-02-02', assunto: 'preventivo', lgpd: true }) });
    assert.equal(r.status, 201);
  } finally { p2.kill(); fs.rmSync(d2, { recursive: true, force: true }); }
});

test('registro de acessos e gestão de usuários', async () => {
  const coord = await como('coord');
  const aud = ok(await coord.req('GET', '/api/auditoria?limite=1000'));
  for (const a of ['Entrou no sistema', 'Ativou o acesso ao Portal da Mulher', 'Enviou mensagem à paciente pelo Portal', 'Abriu teleconsulta com a paciente', 'Gerou código de acesso ao Portal']) assert.ok(aud.some(x => x.acao === a || x.acao.startsWith(a)), a);
  assert.ok(aud.some(x => /Gravação negada/.test(x.acao)));
  assert.equal((await (await como('ana')).req('GET', '/api/auditoria')).status, 403);
  // só a administração mexe em funções, usuários e códigos
  assert.equal((await coord.req('GET', '/api/usuarios')).status, 403, 'a coordenação não gerencia usuários');
  const admin = await como('admin');
  const lista = ok(await admin.req('GET', '/api/usuarios'));
  assert.ok(lista.every(u => u.perfil !== 'cidada'), 'cidadãs não aparecem entre os profissionais');
  const jul = lista.find(u => u.login === 'julia');
  assert.equal((await coord.req('PUT', '/api/usuarios/' + jul.id, { dados: { telefone: '87 98888-7777' } })).status, 403);
  ok(await admin.req('PUT', '/api/usuarios/' + jul.id, { dados: { telefone: '87 98888-7777' } }));
  ok(await admin.req('PUT', '/api/usuarios/' + jul.id, { ativo: false }));
  assert.equal((await new Cliente().req('POST', '/api/entrar', { login: 'julia', senha: SENHAS.julia })).status, 401);
  assert.equal((await coord.req('PUT', '/api/usuarios/' + lista.find(u => u.login === 'admin').id, { ativo: false })).status, 403);
});

test('arquivos estáticos e cabeçalhos de segurança', async () => {
  const r = await fetch(BASE + '/');
  assert.equal(r.status, 200); const html = await r.text();
  assert.match(html, /Conecta Pajeú/); assert.doesNotMatch(html, /simulad|fictíci|demonstraç/i, 'sem termos de teste no app');
  assert.ok(r.headers.get('x-content-type-options'));
  const st = await new Promise(ok2 => http.get({ host: '127.0.0.1', port: PORTA, path: '/..%2fserver.js' }, rr => { rr.resume(); ok2(rr.statusCode); }));
  assert.equal(st, 403);
});
