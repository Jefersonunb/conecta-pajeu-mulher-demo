// Testes da v1.7: perfis da UBS, agenda (pedido, confirmação, indeferimento, reagendamento, remarcação e
// cancelamento com 24 h), pedido direto ao ACS da microárea, avisos à cidadã, prazo de resposta com bloqueio
// e contas de teste por e-mail.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cnsTeste } from './util.mjs';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORTA = 23000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORTA}`;
const PRAZO_H = 0.0035; // 12,6 s no teste (no uso real: 48 h)
let proc, dir;
const ID = {};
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
const SENHAS = {};
const equipe = async (login, senha) => { const c = new Cliente(); ok(await c.req('POST', '/api/entrar', { login, senha: senha || SENHAS[login] })); return c; };
const portal = async () => { const c = new Cliente(); ok(await c.req('POST', '/api/portal/entrar', { documento: 'demo@conecta-pajeu.exemplo', senha: 'demo-cidada' })); return c; };
const ultimaMsg = async cid => ok(await cid.req('GET', '/api/portal')).mensagens.slice(-1)[0].txt;

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-ag-'));
  proc = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: raiz, stdio: 'pipe', env: { ...process.env, MODO_INTEGRADO: '0', PORT: String(PORTA), DATA_DIR: dir, ADMIN_SENHA: 'admin-ag-123', CONTAS_TESTE: '1', PRAZO_RESPOSTA_HORAS: String(PRAZO_H), BACKUP_ATRASO_MS: '600000' } });
  await esperar(BASE + '/api/saude');
});
after(() => { proc && proc.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });

test('contas de teste: serviço (administração, acesso total) e cidadã, as duas pelo e-mail', async () => {
  const sv = new Cliente();
  const r = ok(await sv.req('POST', '/api/entrar', { login: 'demo@conecta-pajeu.exemplo', senha: 'demo-servico' }));
  assert.equal(r.usuario.perfil, 'admin'); assert.equal(r.usuario.trocarSenha, false);
  assert.equal((await new Cliente().req('POST', '/api/entrar', { login: 'demo@conecta-pajeu.exemplo', senha: 'demo-cidada' })).status, 401);
  const cid = await portal();
  const P = ok(await cid.req('GET', '/api/portal'));
  assert.equal(P.nome, 'Cidadã de Teste'); ID.un = P.unidade.id;
  assert.equal((await new Cliente().req('POST', '/api/portal/entrar', { documento: 'demo@conecta-pajeu.exemplo', senha: 'demo-servico' })).status, 401);
  const cfg = ok(await sv.req('GET', '/api/config')); assert.equal(cfg.contasTeste, true);
  ok(await sv.req('GET', '/api/integracoes')); ok(await sv.req('GET', '/api/usuarios'));
  const v = ok(await cid.req('GET', '/api/portal/vagas'));
  assert.ok(v.vagas.length > 10, 'a agenda de exemplo foi publicada'); assert.ok(v.vagas.every(x => x.prof === undefined));
  ID.sv = sv;
});

test('perfis da UBS: só a administração cria e altera funções e códigos', async () => {
  const sv = ID.sv;
  const criar = async (login, dados, st = 201) => { const r = await sv.req('POST', '/api/usuarios', { login, senha: 'provisoria-' + login, ...dados }); assert.equal(r.status, st, JSON.stringify(r.corpo)); if (st !== 201) return r.corpo; const c = new Cliente(); ok(await c.req('POST', '/api/entrar', { login, senha: 'provisoria-' + login })); SENHAS[login] = 'senha-final-' + login; ok(await c.req('POST', '/api/eu/senha', { atual: 'provisoria-' + login, nova: SENHAS[login] })); return r.corpo; };
  assert.match((await criar('acs.sem', { nome: 'ACS Sem Área', perfil: 'acs', unidade: ID.un }, 400)).erro, /microárea/);
  ID.acs = (await criar('rosa.acs', { nome: 'Rosa Agente', perfil: 'acs', unidade: ID.un, microarea: '1' })).id;
  ID.enf = (await criar('ana', { nome: 'Ana Lúcia Ferreira', perfil: 'enfermeira', unidade: ID.un, cns: cnsTeste(201), cbo: '223505' })).id;
  assert.match((await criar('medico.sem', { nome: 'Médico Sem CNS', perfil: 'medico', unidade: ID.un }, 400)).erro, /CNS/);
  await criar('tec', { nome: 'Técnica Joana', perfil: 'tecenf', unidade: ID.un });
  await criar('recep', { nome: 'Recepção Lia', perfil: 'recepcao', unidade: ID.un });
  await criar('ace', { nome: 'Agente de Endemias Zé', perfil: 'ace', unidade: ID.un });
  await criar('sec', { nome: 'Secretária de Tabira', perfil: 'secretario', municipio: '2614600' });
  await criar('coord', { nome: 'Coordenação', perfil: 'gestao' });
  const coord = await equipe('coord');
  assert.equal((await coord.req('POST', '/api/usuarios', { login: 'x1', nome: 'Xis Um', perfil: 'tecenf', unidade: ID.un, senha: 'provisoria-x1' })).status, 403);
  assert.equal((await coord.req('POST', '/api/unidades', { nome: 'X', municipio: 'Tabira', ibge: '2614600', cnes: '1234567' })).status, 403);
  assert.equal((await (await equipe('ana')).req('PUT', '/api/usuarios/' + ID.acs, { dados: { microarea: '05' } })).status, 403);
  const cfg = ok(await coord.req('GET', '/api/config'));
  for (const k of ['acs', 'ace', 'tecenf', 'saudebucal', 'dentista', 'enfermeira', 'medico', 'emulti', 'recepcao', 'supervisor', 'secretario', 'admin']) assert.ok(cfg.perfis[k], k);
  // cadastro de uma pessoa da microárea 02 (sem ACS) pela enfermeira; o ACS só vê a própria microárea
  const ana = await equipe('ana');
  ok(await ana.req('PUT', '/api/doc/pacientes/p2', { nome: 'Maria Sem Agente Silva', nasc: '1985-02-02', cns: cnsTeste(12), un: ID.un, microarea: '02' }));
  const acs = await equipe('rosa.acs');
  const est = ok(await acs.req('GET', '/api/estado'));
  assert.ok(est.pacientes['p-teste-cidada'] && !est.pacientes.p2, 'ACS vê só a microárea dele');
  const sec = ok(await (await equipe('sec')).req('GET', '/api/estado'));
  assert.ok(sec.pacientes['p-teste-cidada'] && sec.pacientes.p2, 'secretaria vê o município');
  // a enfermeira pode excluir um registro que ela incluiu
  ok(await ana.req('PUT', '/api/doc/pacientes/p3', { nome: 'Registro Errado Silva', nasc: '1980-01-01', cns: cnsTeste(13), un: ID.un }));
  ok(await ana.req('DELETE', '/api/doc/pacientes/p3'));
  assert.equal((await acs.req('DELETE', '/api/doc/pacientes/p2')).status, 403, 'fora da microárea do ACS');
});

test('agenda: pedido da cidadã, confirmação, remarcação, indeferimento e regra das 24 h, com avisos', async () => {
  const cid = await portal(), ana = await equipe('ana');
  const vagas = ok(await cid.req('GET', '/api/portal/vagas')).vagas.filter(v => v.inicio > Date.now() + 30 * 3600e3);
  const a = ok(await cid.req('POST', '/api/portal/agenda', { vaga: vagas[0].id }), 201);
  assert.equal(a.status, 'solicitado');
  assert.equal((await cid.req('POST', '/api/portal/agenda', { vaga: vagas[0].id })).status, 409, 'horário já pedido');
  const ag = ok(await ana.req('GET', '/api/agenda'));
  assert.ok(ag.agendamentos.some(x => x.id === a.id && x.status === 'solicitado' && x.pacNome));
  assert.equal(ag.vagas.find(v => v.id === vagas[0].id).status, 'reservada');
  assert.equal((await (await equipe('rosa.acs')).req('POST', `/api/agenda/agendamentos/${a.id}/confirmar`, {})).status, 403, 'ACS não confirma agenda');
  ok(await ana.req('POST', `/api/agenda/agendamentos/${a.id}/confirmar`, {}));
  assert.match(await ultimaMsg(cid), /CONFIRMADO/);
  // remarcação pedida pela cidadã, escolhendo outro horário; a unidade aceita
  const r = ok(await cid.req('POST', `/api/portal/agenda/${a.id}/remarcar`, { vaga: vagas[3].id, motivo: 'Vou viajar' }));
  assert.equal(r.pedido.tipo, 'remarcacao'); assert.equal(r.podeAlterar, false);
  assert.equal((await cid.req('POST', `/api/portal/agenda/${a.id}/cancelar`, {})).status, 409, 'um pedido por vez');
  ok(await ana.req('POST', `/api/agenda/agendamentos/${a.id}/pedido`, { aceitar: true }));
  const P = ok(await cid.req('GET', '/api/portal'));
  const agora = P.agenda.find(x => x.id === a.id);
  assert.equal(agora.inicio, vagas[3].inicio); assert.equal(agora.status, 'confirmado'); assert.match(P.mensagens.slice(-1)[0].txt, /REMARCADO/);
  // cancelamento pedido e recusado com motivo
  ok(await cid.req('POST', `/api/portal/agenda/${a.id}/cancelar`, { motivo: 'Não preciso mais' }));
  assert.equal((await ana.req('POST', `/api/agenda/agendamentos/${a.id}/pedido`, { aceitar: false })).status, 400, 'recusa exige motivo');
  ok(await ana.req('POST', `/api/agenda/agendamentos/${a.id}/pedido`, { aceitar: false, motivo: 'É o retorno do preventivo, não deixe de vir.' }));
  assert.match(await ultimaMsg(cid), /não aceitou/);
  // indeferimento com motivo
  const b = ok(await cid.req('POST', '/api/portal/agenda', { vaga: vagas[1].id }), 201);
  assert.equal((await ana.req('POST', `/api/agenda/agendamentos/${b.id}/indeferir`, {})).status, 400);
  ok(await ana.req('POST', `/api/agenda/agendamentos/${b.id}/indeferir`, { motivo: 'A enfermeira estará em capacitação neste dia.' }));
  assert.match(await ultimaMsg(cid), /Motivo: A enfermeira/);
  assert.equal(ok(await ana.req('GET', '/api/agenda')).vagas.find(v => v.id === vagas[1].id).status, 'livre', 'o horário volta a ficar livre');
  // o serviço agenda direto, daqui a 3 horas: a cidadã não consegue cancelar pelo Portal (menos de 24 h)
  const c = ok(await ana.req('POST', '/api/agenda/agendamentos', { pac: 'p-teste-cidada', tipo: 'enfermagem', modalidade: 'presencial', inicio: Date.now() + 3 * 3600e3, duracao: 20 }), 201);
  assert.equal(c.status, 'confirmado'); assert.match(await ultimaMsg(cid), /agendou seu atendimento/);
  assert.match(ok(await cid.req('POST', `/api/portal/agenda/${c.id}/cancelar`, {}), 409).erro, /24 horas/);
  // teleconsulta agendada: a sala nasce na confirmação e aparece para a cidadã
  const tv = vagas.find(v => v.modalidade === 'teleconsulta');
  const t = ok(await cid.req('POST', '/api/portal/agenda', { vaga: tv.id }), 201);
  ok(await ana.req('POST', `/api/agenda/agendamentos/${t.id}/confirmar`, {}));
  const P2 = ok(await cid.req('GET', '/api/portal'));
  assert.ok(P2.agenda.find(x => x.id === t.id).sala, 'sala da teleconsulta criada'); assert.ok(P2.mensagens.slice(-1)[0].sala);
  // a cidadã vê previstos e realizados; o serviço registra o desfecho depois do horário
  assert.ok(P2.agenda.length >= 4);
  assert.equal((await ana.req('POST', `/api/agenda/agendamentos/${c.id}/desfecho`, { status: 'realizado' })).status, 409, 'antes do horário não');
});

test('pedido direto vai ao ACS da microárea, que dá seguimento; a cidadã é informada; sigiloso vai à unidade', async () => {
  const cid = await portal(), acs = await equipe('rosa.acs');
  ok(await cid.req('POST', '/api/portal/solicitacao', { assunto: 'preventivo', obs: 'Quero marcar o preventivo, mas trabalho de manhã.' }), 201);
  const est = ok(await acs.req('GET', '/api/estado'));
  const [id, sol] = Object.entries(est.solicitacoes).find(([, x]) => x.pac === 'p-teste-cidada' && x.assunto === 'preventivo');
  assert.equal(sol.acsNome, 'Rosa Agente'); assert.ok(sol.prazo > Date.now());
  ok(await acs.req('PUT', '/api/doc/solicitacoes/' + id, { ...sol, status: 'em_contato' }));
  assert.match(await ultimaMsg(cid), /Rosa, da equipe de saúde, recebeu seu pedido/);
  ok(await acs.req('PUT', '/api/doc/solicitacoes/' + id, { ...sol, status: 'encaminhada', desfecho: 'Prefere à tarde' }));
  assert.match(await ultimaMsg(cid), /encaminhado à equipe/);
  const ana = await equipe('ana');
  ok(await ana.req('PUT', '/api/doc/solicitacoes/' + id, { ...sol, status: 'resolvida', desfecho: 'Preventivo marcado para quinta à tarde' }));
  assert.match(await ultimaMsg(cid), /concluído: Preventivo marcado/);
  const P = ok(await cid.req('GET', '/api/portal'));
  assert.equal(P.meuAcs.nome, 'Rosa Agente'); assert.equal(P.solicitacoes.find(x => x.desfecho).statusNome, 'Resolvida');
  // pedido sigiloso não vai ao ACS (vizinho de rua), vai à unidade
  ok(await cid.req('POST', '/api/portal/solicitacao', { assunto: 'violencia', sigiloso: true, obs: 'Preciso de ajuda' }), 201);
  const s2 = Object.values(ok(await ana.req('GET', '/api/estado')).solicitacoes).find(x => x.sigiloso);
  assert.equal(s2.acs, undefined);
  assert.ok(!Object.values(ok(await acs.req('GET', '/api/estado')).solicitacoes).some(x => x.sigiloso), 'o ACS não vê pedido sigiloso');
  const [sid, sx] = Object.entries(ok(await ana.req('GET', '/api/estado')).solicitacoes).find(([, x]) => x.sigiloso);
  ok(await ana.req('PUT', '/api/doc/solicitacoes/' + sid, { ...sx, status: 'em_contato' }));
});

test(`prazo de resposta: vencido, quem responde fica bloqueado até dar seguimento`, async () => {
  const cid = await portal(), ana = await equipe('ana'), acs = await equipe('rosa.acs'), tec = await equipe('tec'), ace = await equipe('ace');
  const vagas = ok(await cid.req('GET', '/api/portal/vagas')).vagas;
  const a = ok(await cid.req('POST', '/api/portal/agenda', { vaga: vagas[5].id }), 201);
  ok(await cid.req('POST', '/api/portal/solicitacao', { assunto: 'outro', obs: 'Preciso de uma visita' }), 201);
  const pend = ok(await ana.req('GET', '/api/pendencias'));
  assert.equal(pend.bloqueado, false); assert.ok(pend.itens.length >= 2);
  await new Promise(r => setTimeout(r, PRAZO_H * 3600e3 + 1500));
  // enfermagem e técnica: bloqueadas pelo pedido de horário; ACS: pelo pedido direto; ACE e administração: não
  for (const [c, nome] of [[ana, 'enfermeira'], [tec, 'técnica'], [acs, 'ACS']]) {
    const r = await c.req('GET', '/api/salas');
    assert.equal(r.status, 423, nome); assert.equal(r.corpo.bloqueio, true);
    assert.equal(ok(await c.req('GET', '/api/pendencias')).bloqueado, true);
    ok(await c.req('GET', '/api/estado'));
  }
  ok(await ace.req('GET', '/api/salas')); ok(await ID.sv.req('GET', '/api/salas'));
  // a enfermeira responde ao pedido de horário: volta a usar (o pedido direto é do ACS)
  ok(await ana.req('POST', `/api/agenda/agendamentos/${a.id}/confirmar`, {}));
  ok(await ana.req('GET', '/api/salas')); ok(await tec.req('GET', '/api/salas'));
  assert.equal((await acs.req('GET', '/api/salas')).status, 423);
  const est = ok(await acs.req('GET', '/api/estado'));
  const [id, sol] = Object.entries(est.solicitacoes).find(([, x]) => x.status === 'nova' && x.acs);
  ok(await acs.req('PUT', '/api/doc/solicitacoes/' + id, { ...sol, status: 'em_contato' }));
  ok(await acs.req('GET', '/api/salas'));
});
