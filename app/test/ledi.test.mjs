// Testes da ficha LEDI (Thrift) sem servidor
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { serializar, desserializar } from '../lib/thrift.js';
import { esquemas, montarFAI, lerArquivo, validar, instalacao } from '../lib/ledi.js';
import { cnsValido, cpfValido, cnpjValido } from '../lib/dominio.js';
import { cnsTeste, cpfTeste, cnpjTeste } from './util.mjs';

const inst = instalacao({ cnpj: cnpjTeste(), razaoSocial: 'Consórcio Intermunicipal de Saúde', uuidInstalacao: crypto.randomUUID(), versao: '1.0.0' });
const unidade = { cnes: '2345678', ine: '0001234567', ibge: '2614402', enfCns: cnsTeste(201), enfCbo: '223505' };
const paciente = { nome: 'Maria José da Silva', nasc: '1995-03-14', cns: cnsTeste(11), gestante: { dum: Date.now() - 26 * 7 * 864e5 } };
const base = (extra = {}) => ({
  pedido: { linha: 'pn', status: 'concluido', quando: Date.now() - 30 * 60e3, concluidoEm: Date.now() - 60e3, registro: { cid: 'O13', p: 'Seguir na UBS.', ids: { ficha: crypto.randomUUID() } }, ...extra },
  paciente, unidade, medida: { s: 150, d: 96 }, inst
});

test('geradores de teste e validadores de documento', () => {
  for (let i = 1; i < 300; i++) assert.ok(cnsValido(cnsTeste(i)), 'cns n=' + i);
  for (let i = 1; i < 50; i++) assert.ok(cpfValido(cpfTeste(i)), 'cpf n=' + i);
  assert.ok(cnpjValido(cnpjTeste()));
  assert.ok(!cnsValido('898000000000000')); assert.ok(!cpfValido('11111111111')); assert.ok(!cnpjValido('00000000000000'));
});

test('Thrift: serializar e ler devolve o mesmo objeto, byte a byte', () => {
  const f = montarFAI(base());
  const lido = lerArquivo(f.bytes);
  assert.deepEqual(lido.master, f.master);
  assert.equal(lido.transporte.uuidDadoSerializado, f.master.uuidFicha);
  assert.ok(Buffer.from(serializar('FichaAtendimentoIndividualMasterThrift', lido.master, esquemas)).equals(Buffer.from(f.transporte.dadoSerializado)));
  assert.deepEqual(desserializar('FichaAtendimentoIndividualMasterThrift', f.transporte.dadoSerializado, esquemas), f.master);
});

test('Thrift: campo obrigatório ausente é recusado', () => {
  assert.throws(() => serializar('FichaAtendimentoIndividualMasterThrift', { tpCdsOrigem: 3 }, esquemas));
});

test('Ficha completa passa nas regras do dicionário', () => {
  const f = montarFAI(base());
  assert.deepEqual(f.erros, []);
  const a = f.master.atendimentosIndividuais[0];
  assert.equal(a.problemasCondicoes[0].cid10, 'O13'); assert.deepEqual(a.condutas, [1]);
  assert.deepEqual(a.medicoes, { pressaoArterialSistolica: 150, pressaoArterialDiastolica: 96 });
  assert.equal(f.master.headerTransport.lotacaoFormPrincipal.cboCodigo_2002, '223505');
  assert.match(f.master.uuidFicha, /^2345678-[0-9a-f-]{36}$/);
  assert.equal(f.transporte.remetente.cpfOuCnpj, cnpjTeste());
});

test('Sem CNPJ do consórcio ou sem CNS da enfermeira, a ficha não passa', () => {
  const sem = montarFAI({ ...base(), inst: instalacao({ uuidInstalacao: crypto.randomUUID() }) });
  assert.ok(sem.erros.some(e => /CNPJ/.test(e)));
  const semCns = montarFAI({ ...base(), unidade: { ...unidade, enfCns: null } });
  assert.ok(semCns.erros.some(e => /CNS da enfermeira/.test(e)));
});

test('uuidFicha estável quando o registro não traz UUID canônico', () => {
  const r = { registro: { cid: 'O13', p: 'x', ids: { ficha: 'id123abc' } } };
  assert.equal(montarFAI(base(r)).master.uuidFicha, montarFAI(base(r)).master.uuidFicha);
});

test('Regras do dicionário pegam erros comuns', () => {
  const f = montarFAI(base());
  const m = structuredClone(f.master), t = { ...f.transporte };
  m.headerTransport.lotacaoFormPrincipal.cboCodigo_2002 = '999999';
  m.headerTransport.dataAtendimento = Date.now() + 864e5;
  t.codIbge = '2611606';
  const erros = validar(t, m);
  assert.ok(erros.some(e => /CBO/.test(e)));
  assert.ok(erros.some(e => /futura/.test(e)));
  assert.ok(erros.some(e => /codigoIbgeMunicipio/.test(e)));
});

test('Atendimento não assinado não gera ficha', () => {
  assert.throws(() => montarFAI({ ...base(), pedido: { linha: 'pn' } }), /assinado/);
});
