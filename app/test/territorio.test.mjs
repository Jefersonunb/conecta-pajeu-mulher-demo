// Território como dado (v1.18): leitura de planilhas do CNES, importação pela Gestão e ferramenta de linha de comando
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerPlanilhaCnes, MUNICIPIOS, ESTABELECIMENTOS, formatarTelefone, dividirLinha } from '../lib/estabelecimentos.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Trecho no formato do tbEstabelecimento do CNES (Latin-1 no arquivo real; aqui, texto)
const CNES = [
  '"CO_UNIDADE";"CO_CNES";"NO_RAZAO_SOCIAL";"NO_FANTASIA";"NO_LOGRADOURO";"NU_ENDERECO";"NO_COMPLEMENTO";"NO_BAIRRO";"CO_CEP";"NU_TELEFONE";"TP_UNIDADE";"CO_MUNICIPIO_GESTOR";"CO_NATUREZA_JUR";"NU_LATITUDE";"NU_LONGITUDE"',
  '"2610702000001";"9990001";"PREFEITURA MUNICIPAL";"USF SITIO NOVO";"SITIO NOVO";"S/N";"";"ZONA RURAL";"56750000";"8738381234";"02";"260010";"1244";"-7,7";"-37,9"',
  '"2610702000002";"9990002";"CLINICA PRIVADA LTDA";"CLINICA BOA SAUDE";"RUA A";"10";"";"CENTRO";"56750000";"";"36";"260010";"2062";"";""',
  '"2611602000003";"9990003";"PREFEITURA";"UBS FORA";"RUA B";"1";"";"CENTRO";"50000000";"";"02";"261160";"1244";"";""',
  '"2610702000004";"9990004";"PREFEITURA MUNICIPAL";"CAPS I VIVER";"RUA DA SAUDE";"45";"";"CENTRO";"56750000";"(87) 3838-1000";"70";"260010";"1244";"";""',
  '"2614602000005";"2635631";"PREFEITURA";"ESF CENTRO 01";"RUA JOJO CORDEIRO";"S/N";"";"CENTRO";"56780000";"";"02";"261460";"1244";"";""'
].join('\n');
const ibgeAfogados = Object.keys(MUNICIPIOS).find(k => k.startsWith("260010"));

test('lê o arquivo do CNES: só públicos do Pajeú, com tipo, endereço e telefone', () => {
  assert.deepEqual(dividirLinha('"a;b";c;"d""e"', ';'), ['a;b', 'c', 'd"e']);
  assert.equal(formatarTelefone('8738381234'), '(87) 3838-1234');
  assert.ok(ibgeAfogados, 'Afogados da Ingazeira faz parte do Pajeú');
  const r = lerPlanilhaCnes(CNES);
  assert.deepEqual(r.estabelecimentos.map(e => e.cnes), ['9990001', '9990004', '2635631']);
  assert.deepEqual(r.ignorados, { privado: 1, foraDoTerritorio: 1 });
  const usf = r.estabelecimentos[0];
  assert.equal(usf.tipo, 'ubs'); assert.equal(usf.ibge, ibgeAfogados); assert.equal(usf.nome, 'USF Sitio Novo'); assert.equal(r.estabelecimentos[1].nome, 'CAPS I Viver');
  assert.equal(usf.endereco, 'Sitio Novo, S/N'); assert.equal(usf.cep, '56750-000'); assert.deepEqual(usf.telefones, ['(87) 3838-1234']); assert.deepEqual(usf.coords, [-7.7, -37.9]);
  assert.equal(r.estabelecimentos[1].tipo, 'caps');
  assert.throws(() => lerPlanilhaCnes('nome;telefone\nX;1'), /colunas do CNES/);
});

test('importação pela Gestão amplia o cadastro sem apagar o que foi conferido', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-terr-'));
  const porta = 19000 + Math.floor(Math.random() * 900); const base = `http://127.0.0.1:${porta}`;
  const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: raiz, stdio: 'pipe', env: { ...process.env, MODO_INTEGRADO: '0', PORT: String(porta), DATA_DIR: d, ADMIN_SENHA: 'admin-territorio-1', BACKUP_ATRASO_MS: '999999', CONTAS_TESTE: '0' } });
  try {
    for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/saude'); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
    const login = await fetch(base + '/api/entrar', { method: 'POST', headers: { 'X-Cliente': 't', 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'admin', senha: 'admin-territorio-1' }) });
    assert.equal(login.status, 200); const cookie = login.headers.get('set-cookie').split(';')[0];
    const h = { 'X-Cliente': 't', Cookie: cookie };
    const antes = await (await fetch(base + '/api/unidades/territorio', { headers: h })).json();
    assert.equal(antes.municipios.length, 17); assert.equal(antes.total, ESTABELECIMENTOS.length);
    assert.equal(antes.municipios.find(m => m.ibge === ibgeAfogados).estabelecimentos, 0);
    const modelo = await fetch(base + '/api/unidades/modelo.csv', { headers: h }); assert.equal(modelo.status, 200); assert.match(await modelo.text(), /^\uFEFF?cnes;nome;tipo;ibge/);
    const r = await fetch(base + '/api/unidades/importar-cnes', { method: 'POST', headers: { ...h, 'Content-Type': 'text/csv' }, body: Buffer.from(CNES, 'latin1') });
    const j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j));
    assert.equal(j.importados, 3); assert.equal(j.unidadesNovas, 2, 'a ESF Centro 01 já estava no cadastro');
    assert.equal(j.resumo.municipios.find(m => m.ibge === ibgeAfogados).estabelecimentos, 2);
    const pub = await (await fetch(base + '/api/publico')).json();
    const centro = pub.unidades.find(u => u.cnes === '2635631');
    assert.ok(centro.horario && centro.servicos.length, 'horário e serviços conferidos continuam'); assert.deepEqual(centro.telefones, ['(87) 3847-1287']);
    assert.ok(pub.unidades.find(u => u.cnes === '9990001' && u.municipio !== 'Tabira'));
    assert.match(pub.fonteUnidades, /importação do CNES/);
    // só a administração importa
    const semLogin = await fetch(base + '/api/unidades/importar-cnes', { method: 'POST', headers: { 'X-Cliente': 't', 'Content-Type': 'text/csv' }, body: CNES });
    assert.ok([401, 403].includes(semLogin.status));
  } finally { p.kill(); fs.rmSync(d, { recursive: true, force: true }); }
});

test('ferramenta de linha de comando filtra o arquivo nacional', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-cnes-'));
  try {
    const ent = path.join(d, 'tb.csv'), sai = path.join(d, 'saida.csv');
    fs.writeFileSync(ent, Buffer.from(CNES.replace('SITIO NOVO";"S/N', 'SÍTIO NOVO";"S/N'), 'latin1'));
    const out = execFileSync(process.execPath, ['tools/importar-cnes.mjs', ent, sai], { cwd: raiz, encoding: 'utf8' });
    assert.match(out, /Estabelecimentos públicos do Pajeú: 3/);
    const r = lerPlanilhaCnes(fs.readFileSync(sai, 'utf8'));
    assert.equal(r.estabelecimentos.length, 3); assert.equal(r.estabelecimentos[0].endereco, 'Sítio Novo, S/N', 'acentos do Latin-1 preservados');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
