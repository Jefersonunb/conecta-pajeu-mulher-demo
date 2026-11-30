// Rede de proteção, cidadania e participação social (v1.15): catálogo público, encaminhamento com consentimento,
// comunicação da Lei 13.931/2019, relatório agregado e participação com moderação.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cnsTeste } from './util.mjs';
import { semDadosPessoais } from '../lib/rede.js';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORTA = 21000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORTA}`;
let proc, dir; const IDS = {}; const SENHAS = { admin: 'admin-rede-123' };

class Cliente {
  constructor() { this.cookie = ''; }
  async req(metodo, caminho, corpo, { bruto = false } = {}) {
    const h = { 'X-Cliente': 'teste' }; if (corpo) h['Content-Type'] = 'application/json'; if (this.cookie) h.Cookie = this.cookie;
    const r = await fetch(BASE + caminho, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) { const v = sc.split(';')[0]; this.cookie = v.endsWith('=') ? '' : v; }
    if (bruto) return { status: r.status, texto: await r.text(), headers: r.headers };
    return { status: r.status, corpo: await r.json().catch(() => null) };
  }
  async entrar(login, senha) { const r = await this.req('POST', '/api/entrar', { login, senha }); assert.equal(r.status, 200, `login ${login}: ${JSON.stringify(r.corpo)}`); return this; }
}
const ok = (r, st = 200) => { assert.equal(r.status, st, JSON.stringify(r.corpo)); return r.corpo; };
const como = login => new Cliente().entrar(login, SENHAS[login]);
async function criar(admin, dados) {
  const prov = 'provisoria-' + dados.login;
  ok(await admin.req('POST', '/api/usuarios', { ...dados, senha: prov }), 201);
  const c = await new Cliente().entrar(dados.login, prov);
  SENHAS[dados.login] = 'final-' + dados.login;
  ok(await c.req('POST', '/api/eu/senha', { atual: prov, nova: SENHAS[dados.login] }));
}

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-rede-'));
  proc = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: raiz, stdio: ['ignore','ignore','inherit'], env: { ...process.env, PORT: String(PORTA), DATA_DIR: dir, ADMIN_SENHA: SENHAS.admin, BACKUP_ATRASO_MS: '999999' } });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE + '/api/saude')).ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }
  const admin = await como('admin');
  IDS.tabira = ok(await admin.req('POST', '/api/unidades', { nome: 'USF Centro I', municipio: 'Tabira', ibge: '2614600', cnes: '3456789' }), 201).id;
  await criar(admin, { login: 'enf', nome: 'Enfermeira Teste', perfil: 'enfermeira', unidade: IDS.tabira, cns: cnsTeste(301), cbo: '223505' });
  await criar(admin, { login: 'acs1', nome: 'Agente Teste', perfil: 'acs', unidade: IDS.tabira, microarea: '01' });
  assert.equal((await admin.req('POST', '/api/usuarios', { login: 'semsv', nome: 'Sem Serviço', perfil: 'assistencia', senha: 'provisoria1' })).status, 400, 'assistência exige CRAS ou CREAS');
  assert.equal((await admin.req('POST', '/api/usuarios', { login: 'semsv', nome: 'Sem Serviço', perfil: 'assistencia', area: 'deam-afogados', senha: 'provisoria1' })).status, 400, 'delegacia não tem conta');
  await criar(admin, { login: 'creas', nome: 'Técnica do CREAS', perfil: 'assistencia', area: 'creas-2614600-1' });
  await criar(admin, { login: 'cras', nome: 'Técnico do CRAS', perfil: 'assistencia', area: 'cras-2614600-1' });
  await criar(admin, { login: 'sec', nome: 'Secretaria de Solidão', perfil: 'secretario', municipio: '2614402' });
  const enf = await como('enf');
  ok(await enf.req('PUT', '/api/doc/pacientes/p1', { nome: 'Maria Teste da Silva', nasc: '1990-03-02', cns: cnsTeste(31), un: IDS.tabira, microarea: '01', tel: '(87) 99999-1234' }));
  const cv = ok(await enf.req('POST', '/api/pacientes/p1/convite', {}));
  IDS.cid = new Cliente(); ok(await IDS.cid.req('POST', '/api/portal/ativar', { documento: cnsTeste(31), nascimento: '1990-03-02', codigo: cv.codigo, senha: 'senha-da-maria' }));
});
after(() => { proc && proc.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });

test('rede pública: catálogo, portas e serviços de assistência dos 17 municípios', async () => {
  const r = ok(await new Cliente().req('GET', '/api/rede/servicos'));
  const ids = new Set(r.servicos.map(s => s.id));
  for (const k of ['linha-180', 'linha-100', 'linha-121', 'deam-afogados', 'defensoria-afogados', 'mppe-tabira', 'ouvidoria-mppe', 'cras-2614600-1', 'cras-2614600-2', 'creas-2614600-1', 'cras-2614402-1', 'creas-2614402-1']) assert.ok(ids.has(k), k);
  const munis = new Set(r.servicos.filter(s => s.tipo === 'cras').map(s => s.mun)); assert.equal(munis.size, 17);
  assert.equal(r.servicos.find(s => s.id === 'deam-afogados').tel, '(87) 3838-8713 / (87) 3838-8782');
  assert.ok(r.portas.find(p => p.id === 'violencia').tipos.includes('defensoria'));
  assert.ok(!JSON.stringify(r).includes('atualizadoPor'));
});

test('encaminhamento ao CREAS: só com autorização, mínimo de dados, contrarreferência e revogação pela mulher', async () => {
  const enf = await como('enf');
  assert.equal((await enf.req('POST', '/api/rede/encaminhamentos', { pac: 'p1', servico: 'creas-2614600-1', categoria: 'violencia', motivo: 'Precisa de acompanhamento' })).status, 400, 'sem autorização não envia');
  const e = ok(await enf.req('POST', '/api/rede/encaminhamentos', { pac: 'p1', servico: 'creas-2614600-1', categoria: 'violencia', motivo: 'Precisa de acompanhamento', consentimento: true, compartilhar: { nome: true, telefone: true }, horario: 'manhã, antes das 10h', seguranca: 'Não deixar recado' }), 201);
  assert.equal(e.status, 'enviado'); IDS.enc = e.id;
  // orientação a serviço sem conta: nenhum dado sai
  const o = ok(await enf.req('POST', '/api/rede/encaminhamentos', { pac: 'p1', servico: 'defensoria-afogados', categoria: 'violencia', motivo: 'Medida protetiva' }), 201);
  assert.equal(o.status, 'orientado'); assert.equal(o.contato, null);
  // CREAS vê o encaminhamento do seu serviço, sem prontuário; o CRAS não vê
  const creas = await como('creas');
  const lista = ok(await creas.req('GET', '/api/rede/encaminhamentos')).encaminhamentos;
  assert.equal(lista.length, 1); assert.equal(lista[0].contato.nome, 'Maria Teste da Silva'); assert.equal(lista[0].contato.telefone.replace(/\D/g, ''), '87999991234');
  assert.equal(lista[0].pac, undefined); assert.equal(lista[0].origem.unidade, 'USF Centro I');
  assert.equal(ok(await (await como('cras')).req('GET', '/api/rede/encaminhamentos')).encaminhamentos.length, 0);
  const est = ok(await creas.req('GET', '/api/estado'));
  assert.equal(Object.keys(est.pacientes).length, 0, 'assistência não recebe nenhum dado da saúde');
  assert.equal((await creas.req('GET', '/api/doc/pacientes/p1')).status, 404);
  assert.equal((await creas.req('GET', '/api/rede/comunicacoes')).status, 403);
  ok(await creas.req('PUT', '/api/rede/encaminhamentos/' + IDS.enc, { status: 'recebido' }));
  ok(await creas.req('PUT', '/api/rede/encaminhamentos/' + IDS.enc, { status: 'acompanhamento', contrarreferencia: 'Atendida pela psicóloga do CREAS; retorno em 15 dias.' }));
  const daUbs = ok(await enf.req('GET', '/api/rede/encaminhamentos?pac=p1')).encaminhamentos.find(x => x.id === IDS.enc);
  assert.match(daUbs.contrarreferencia, /psicóloga/);
  // a mulher vê no Portal, com nome neutro para violência, e retira a autorização
  const pt = ok(await IDS.cid.req('GET', '/api/portal/rede')).encaminhamentos;
  const meu = pt.find(x => x.id === IDS.enc); assert.equal(meu.categoriaNome, 'Atendimento especializado'); assert.equal(meu.podeRevogar, true); assert.equal(meu.motivo, undefined);
  ok(await IDS.cid.req('POST', '/api/portal/rede/' + IDS.enc + '/revogar', {}));
  const depois = ok(await creas.req('GET', '/api/rede/encaminhamentos')).encaminhamentos[0];
  assert.equal(depois.status, 'revogado'); assert.ok(!depois.contato, 'o contato some do serviço');
  assert.equal((await creas.req('PUT', '/api/rede/encaminhamentos/' + IDS.enc, { status: 'concluido' })).status, 400);
  // ACS pode encaminhar; regulação não
  ok(await (await como('acs1')).req('POST', '/api/rede/encaminhamentos', { pac: 'p1', servico: 'cras-2614600-1', categoria: 'beneficios', motivo: 'Atualizar CadÚnico', consentimento: true, compartilhar: { nome: true } }), 201);
});

test('comunicação à autoridade policial (Lei 13.931/2019): prazo de 24 h, sem identificação por padrão', async () => {
  const enf = await como('enf');
  assert.equal((await enf.req('POST', '/api/rede/comunicacoes', { pac: 'p1', tipos: [] })).status, 400);
  assert.equal((await enf.req('POST', '/api/rede/comunicacoes', { pac: 'p1', tipos: ['fisica'], identificacao: 'excepcional' })).status, 400, 'exceção exige justificativa, autoridade e ciência');
  assert.equal((await (await como('acs1')).req('POST', '/api/rede/comunicacoes', { pac: 'p1', tipos: ['fisica'] })).status, 403);
  const c = ok(await enf.req('POST', '/api/rede/comunicacoes', { pac: 'p1', tipos: ['fisica', 'psicologica'], atendidaEm: Date.now() - 3600e3, sinan: '1234567' }), 201);
  assert.equal(c.status, 'pendente'); assert.equal(c.identificacao, 'sem'); assert.ok(c.prazo - c.atendidaEm === 24 * 3600e3);
  assert.equal(ok(await enf.req('GET', '/api/rede/pendencias')).comunicacoesPendentes, 1);
  assert.equal((await enf.req('PUT', '/api/rede/comunicacoes/' + c.id, {})).status, 400);
  const env = ok(await enf.req('PUT', '/api/rede/comunicacoes/' + c.id, { meio: 'Ofício entregue na delegacia', protocolo: 'OF-12/2026' }));
  assert.equal(env.status, 'enviada');
  assert.equal(ok(await enf.req('GET', '/api/rede/pendencias')).comunicacoesPendentes, 0);
});

test('relatório agregado para o Ministério Público e os conselhos: sem nomes, números pequenos suprimidos', async () => {
  assert.equal((await (await como('enf')).req('GET', '/api/rede/relatorio')).status, 403);
  const admin = await como('admin');
  const r = ok(await admin.req('GET', '/api/rede/relatorio'));
  assert.equal(r.encaminhamentos.total, '<5'); assert.equal(r.comunicacoes.noPrazo, '<5');
  const csv = await admin.req('GET', '/api/rede/relatorio?formato=csv', null, { bruto: true });
  assert.equal(csv.status, 200); assert.match(csv.headers.get('content-type'), /text\/csv/);
  assert.ok(!csv.texto.includes('Maria')); assert.match(csv.texto, /Lei 13\.931/);
});

test('participação social: avaliação, proposta com moderação e devolutiva, consulta pública com um voto por aparelho', async () => {
  const pub = new Cliente();
  assert.equal((await pub.req('POST', '/api/participe/avaliacao', { servico: 'cras-2614600-1', nota: 9 })).status, 400);
  ok(await pub.req('POST', '/api/participe/avaliacao', { servico: 'cras-2614600-1', nota: 5, texto: 'Fui bem atendida. Meu telefone é (87) 99999-8888' }), 201);
  ok(await pub.req('POST', '/api/participe/proposta', { tema: 'saude', municipio: '2614600', municipioNome: 'Tabira', texto: 'Ter atendimento de saúde da mulher à noite uma vez por semana, contato maria@exemplo.com' }), 201);
  let p = ok(await pub.req('GET', '/api/participe'));
  assert.equal(p.propostas.length, 0, 'nada é publicado sem moderação'); assert.equal(p.comentarios.length, 0);
  const admin = await como('admin');
  const g = ok(await admin.req('GET', '/api/participe/gestao'));
  const prop = g.manifestacoes.find(m => m.tipo === 'proposta'); const av = g.manifestacoes.find(m => m.tipo === 'avaliacao');
  assert.ok(!prop.texto.includes('maria@exemplo.com')); assert.ok(!av.texto.includes('99999-8888'));
  ok(await admin.req('PUT', '/api/participe/manifestacoes/' + prop.id, { status: 'publicada', resposta: 'A Secretaria vai testar o horário estendido às quintas a partir de março.' }));
  assert.equal((await (await como('sec')).req('PUT', '/api/participe/manifestacoes/' + av.id, { status: 'publicada' })).status, 403, 'secretaria de outro município');
  p = ok(await pub.req('GET', '/api/participe'));
  assert.equal(p.propostas.length, 1); assert.match(p.propostas[0].resposta, /quintas/);
  // consulta pública
  assert.equal((await (await como('enf')).req('POST', '/api/participe/consultas', { titulo: 'X', pergunta: 'Y', opcoes: 'a\nb' })).status, 403);
  const cs = ok(await admin.req('POST', '/api/participe/consultas', { titulo: 'Horário das unidades', pergunta: 'Qual horário é melhor para você?', opcoes: 'Manhã\nTarde\nNoite', status: 'aberta' }), 201);
  const v1 = ok(await pub.req('POST', '/api/participe/consulta/' + cs.id, { opcao: 2, aparelho: 'aparelho-a' }), 201);
  assert.equal(v1.jaVotou, false); assert.equal(v1.consulta.resultado[2], 1);
  const v2 = ok(await pub.req('POST', '/api/participe/consulta/' + cs.id, { opcao: 0, aparelho: 'aparelho-a' }), 201);
  assert.equal(v2.jaVotou, true); assert.equal(v2.consulta.total, 1, 'um voto por aparelho');
  ok(await admin.req('POST', '/api/participe/agenda', { titulo: 'Conselho Municipal de Saúde de Tabira', local: 'Câmara Municipal', quando: Date.now() + 7 * 864e5 }), 201);
  assert.equal(ok(await pub.req('GET', '/api/participe')).agenda.length, 1);
});

test('gestão completa telefone do serviço; a secretaria só no próprio município', async () => {
  const admin = await como('admin');
  ok(await admin.req('PUT', '/api/rede/servicos/cras-2614600-1', { tel: '(87) 3847-0000', horario: 'Segunda a sexta, das 8h às 14h', conferido: true }));
  const s = ok(await new Cliente().req('GET', '/api/rede/servicos')).servicos.find(x => x.id === 'cras-2614600-1');
  assert.equal(s.tel, '(87) 3847-0000'); assert.equal(s.conferir, false);
  assert.equal((await (await como('sec')).req('PUT', '/api/rede/servicos/cras-2614600-1', { tel: '1' })).status, 403);
  ok(await (await como('sec')).req('PUT', '/api/rede/servicos/cras-2614402-1', { tel: '(87) 3800-1111' }));
});

test('dados pessoais são retirados dos textos da população', () => {
  const t = semDadosPessoais('ligue 87 99999-1234 ou (87) 3847-1163, cpf 123.456.789-09, email a.b@c.com.br');
  assert.ok(!/\d{4}-\d{4}/.test(t)); assert.ok(!t.includes('@')); assert.ok(!t.includes('789-09'));
});
