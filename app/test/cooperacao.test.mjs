// Sala de Cooperação Social do Pajeú: página pública, sem login, com os dados do território.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORTA = 28000 + Math.floor(Math.random() * 1000);
const BASE = `http://127.0.0.1:${PORTA}`;
let proc, dir;
const esperar = async url => { for (let i = 0; i < 100; i++) { try { const r = await fetch(url); if (r.ok) return; } catch {} await new Promise(r => setTimeout(r, 100)); } throw new Error('Não subiu'); };
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cpm-sala-'));
  proc = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: raiz, stdio: 'pipe', env: { ...process.env, PORT: String(PORTA), DATA_DIR: dir, ADMIN_SENHA: 'admin-sala-123', BACKUP_ATRASO_MS: '999999' } });
  await esperar(BASE + '/api/saude');
});
after(() => { proc && proc.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });

test('a sala é pública: página, script e dados abrem sem login', async () => {
  const h = await fetch(BASE + '/cooperacao.html');
  assert.equal(h.status, 200);
  const html = await h.text();
  assert.match(html, /Sala de Cooperação Social do Pajeú/);
  assert.match(html, /js\/cooperacao\.js/);
  assert.match(h.headers.get('content-security-policy') || '', /script-src 'self'/);
  assert.equal((await fetch(BASE + '/js/cooperacao.js')).status, 200);
  const d = await fetch(BASE + '/territorio/pajeu.json');
  assert.equal(d.status, 200);
  assert.match(d.headers.get('content-type'), /application\/json/);
  const s = await fetch(BASE + '/territorio/pajeu-setores.json');
  assert.equal(s.status, 200);
});

test('dados: os 17 municípios do Pajeú, com Tabira e Solidão em destaque', () => {
  const d = JSON.parse(fs.readFileSync(path.join(raiz, 'public/territorio/pajeu.json'), 'utf8'));
  assert.equal(d.municipios.length, 17);
  assert.deepEqual(d.municipios.slice(0, 2).map(m => m.nome), ['Tabira', 'Solidão']);
  assert.ok(d.municipios.every(m => String(m.codigo).startsWith('26') && m.geom.length));
  assert.ok(d.indicadores.length >= 60);
  for (const s of d.padrao) assert.ok(d.indicadores.some(i => i.slug === s), s);
  for (const i of d.indicadores) assert.ok(Object.keys(d.valores[i.slug] || {}).length, 'sem valores: ' + i.slug);
  const nomes = d.territorios.map(t => t.nome).sort();
  assert.deepEqual(nomes, ['Solidão', 'Tabira']);
  for (const t of d.territorios) { assert.ok(t.plano.length > 30); assert.ok(t.diagnostico.length > 5); assert.ok(t.plano.every(p => p.eixo >= 1 && p.eixo <= 6)); }
  assert.equal(d.eixos.length, 6);
  assert.ok(d.equipamentos.length > 500);
});

test('conferência: indicadores verificados e números oficiais de Tabira e Solidão', () => {
  const d = JSON.parse(fs.readFileSync(path.join(raiz, 'public/territorio/pajeu.json'), 'utf8'));
  const ind = Object.fromEntries(d.indicadores.map(i => [i.slug, i]));
  for (const i of d.indicadores) assert.ok(i.verificacao && i.verificacao.status && i.verificacao.texto, 'sem verificação: ' + i.slug);
  const v = (s, c) => d.valores[s][String(c)];
  // valores do IBGE conferidos na fonte (Censo 2022, IBGE Cidades)
  assert.equal(v('censo22_domicilios', 2614600), 9976);
  assert.equal(v('censo22_pct_agua_rede', 2614600), 77.5);
  assert.equal(v('censo22_pct_pobreza', 2614402), 60.43);
  assert.equal(v('pib_percapita', 2614600), 12968.28);
  assert.equal(v('pib_percapita', 2614402), 11961.91);
  assert.equal(v('ideb', 2614402), 7.6);
  assert.equal(d.series.sim_taxa_mortalidade_infantil['2614600']['2022'], 13.55);
  assert.equal(ind.pib_percapita.verificacao.status, 'corrigido');
  assert.ok(!ind.censo22_renda_domiciliar && !ind.censo22_populacao, 'indicadores retirados continuam');
  // plano popular completo (linhas iguais em fatores diferentes ficam)
  const n = Object.fromEntries(d.territorios.map(t => [t.nome, t.plano.length]));
  assert.equal(n.Tabira, 105); assert.equal(n['Solidão'], 64);
  assert.ok(d.conferencia.setores_soma_ok);
});

test('dados públicos sem telefone pessoal nem jargão de sistema de origem', () => {
  const bruto = fs.readFileSync(path.join(raiz, 'public/territorio/pajeu.json'), 'utf8');
  const d = JSON.parse(bruto);
  const textoPlano = JSON.stringify(d.territorios);
  assert.doesNotMatch(textoPlano, /\(?\b\d{2}\)?[-\s]?9\d{4}[-\s]?\d{4}\b/, 'celular no plano popular');
  assert.doesNotMatch(bruto, /importador_|README|comando importar/i);
});

test('v1.11: AdaptaBrasil, recorte de gênero e estúdio de mapas', async () => {
  const d = JSON.parse(fs.readFileSync(path.join(raiz, 'public/territorio/pajeu.json'), 'utf8'));
  const ind = Object.fromEntries(d.indicadores.map(i => [i.slug, i]));
  const v = (s, c) => d.valores[s][String(c)];
  // AdaptaBrasil: 12 índices de risco por setor, com projeções
  const ad = d.indicadores.filter(i => i.tema === 'adapta');
  assert.equal(ad.length, 12);
  assert.equal(v('adapta_2', 2614600), 0.73); assert.equal(v('adapta_2', 2614402), 0.69);
  assert.ok(d.projecoes.adapta_2['2050|50']);
  const a = JSON.parse(fs.readFileSync(path.join(raiz, 'public/territorio/pajeu-adapta.json'), 'utf8'));
  assert.ok(Object.keys(a.dados).length > 300);
  assert.ok(a.arvore.some(n => n.id === 2 && n.legenda.length === 5));
  // mulheres: IBGE com recorte de sexo e SDS-PE
  assert.ok(d.indicadores.filter(i => i.tema === 'mulher').length >= 20);
  for (const s of d.padrao_mulher) assert.ok(ind[s], s);
  assert.equal(Math.round(v('mulher_pct_chefia', 2614600) * 10) / 10, 53.8);
  assert.equal(v('mulher_vd_vitimas', 2614600), 147); // vítimas distintas (planilha oficial da SDS-PE)
  assert.ok(d.series.mulher_vd_taxa['2614600']['2012'] > 0 && d.series.mulher_vd_taxa.PE);
  assert.equal(d.mulher.piramide.grupos.length, 21);
  assert.equal(d.mulher.pop['2614600'].M, 14162);
  assert.ok(d.mulher.pares.length >= 8 && d.mulher.violencia.vd_natureza['2614402']);
  // estúdio: Leaflet servido localmente e só os ladrilhos abertos liberados na CSP
  const h = await fetch(BASE + '/vendor/leaflet/leaflet.js');
  assert.equal(h.status, 200);
  const csp = h.headers.get('content-security-policy');
  assert.match(csp, /img-src 'self' data: blob: https:\/\/tile\.openstreetmap\.org/);
  assert.match(csp, /script-src 'self';/);
  assert.equal((await fetch(BASE + '/territorio/pajeu-adapta.json')).status, 200);
});

test('a sala é só de exibição: não grava nada e não fala com a API', async () => {
  const js = fs.readFileSync(path.join(raiz, 'public/js/cooperacao.js'), 'utf8');
  // só lê arquivos estáticos do território
  const fetches = [...js.matchAll(/fetch\(([^)]*)\)/g)].map(m => m[1]);
  assert.ok(fetches.length >= 3);
  for (const f of fetches) assert.match(f, /^'territorio\/[a-z-]+\.json'$/, 'fetch inesperado: ' + f);
  assert.doesNotMatch(js, /\/api\/|XMLHttpRequest|sendBeacon|WebSocket|EventSource|indexedDB|method:\s*['"](POST|PUT|PATCH|DELETE)/i);
  // nenhum formulário que envie dados (só o diálogo de escolha de indicadores, que fica no aparelho)
  const forms = [...js.matchAll(/<form[^>]*>/g)].map(m => m[0]);
  for (const f of forms) assert.match(f, /method="dialog"/);
  // no aparelho, só preferências de tela
  const chaves = [...js.matchAll(/(?:lsSet|localStorage\.setItem)\('([^']+)'/g)].map(m => m[1]);
  assert.deepEqual([...new Set(chaves)].sort(), ['cpm-letra', 'cpm-sala-ind']);
  // o servidor recusa escrita na página e nos dados da sala, e a página não envia formulários
  for (const u of ['/cooperacao.html', '/territorio/pajeu.json', '/territorio/pajeu-adapta.json', '/js/cooperacao.js'])
    for (const m of ['POST', 'PUT', 'DELETE', 'PATCH']) assert.equal((await fetch(BASE + u, { method: m, body: m === 'DELETE' ? undefined : '{}' })).status, 405, m + ' ' + u);
  const h = await fetch(BASE + '/cooperacao.html');
  assert.match(h.headers.get('content-security-policy'), /form-action 'none'/);
  assert.match(await h.text(), /só para consulta|cooperacao\.js/);
});

test('logos da PICAPS, Fiocruz e Ágora no rodapé, com link', async () => {
  for (const f of ['picaps_logo.png', 'fiocruz_logo.png', 'agora_logo.png']) {
    const r = await fetch(BASE + '/img/parceiros/' + f); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/png');
  }
  for (const arq of ['public/js/portal.js', 'public/js/cooperacao.js']) {
    const js = fs.readFileSync(path.join(raiz, arq), 'utf8');
    for (const u of ['https://agora.fiocruz.br/picaps', 'https://www.fiocruzbrasilia.fiocruz.br/', 'https://agora.fiocruz.br/']) assert.ok(js.includes('href="' + u + '" target="_blank" rel="noopener"'), arq + ' ' + u);
  }
});

test('modo escuro: tema.js em todas as páginas, antes do conteúdo, e tokens escuros por escolha e pelo aparelho', async () => {
  for (const pg of ['index.html', 'cooperacao.html', 'sala.html']) {
    const h = fs.readFileSync(path.join(raiz, 'public', pg), 'utf8');
    const i = h.indexOf('<script src="js/tema.js"></script>');
    assert.ok(i > 0 && i < h.indexOf('</head>'), pg + ': tema.js no <head>');
    assert.match(h, /:root\[data-theme="dark"\]/, pg);
    assert.match(h, /@media \(prefers-color-scheme: dark\)\{\s*:root:not\(\[data-theme="light"\]\)/, pg);
  }
  const t = fs.readFileSync(path.join(raiz, 'public/js/tema.js'), 'utf8');
  assert.match(t, /'cpm-tema'/); assert.match(t, /data-act="modo-tema"/);
  assert.equal((await fetch(BASE + '/js/tema.js')).status, 200);
});

test('conferência de 30/11/2026: números oficiais do TabNet, IBGE, IDSC e SDS-PE', () => {
  const d = JSON.parse(fs.readFileSync(path.join(raiz, 'public/territorio/pajeu.json'), 'utf8'));
  const ind = Object.fromEntries(d.indicadores.map(i => [i.slug, i]));
  const v = (s, c) => d.valores[s][String(c)];
  // SINAN: município sem caso é 0, e os casos que saíram da base atual não aparecem mais
  for (const s of Object.keys(ind).filter(s => s.startsWith('sinan_'))) assert.equal(Object.keys(d.valores[s]).length, 17, s);
  assert.equal(v('sinan_casos_leptospirose', 2615904), 0);
  assert.equal(v('sinan_casos_coqueluche', 2613909), 0);
  assert.ok(Math.abs(d.referencias.sinan_casos_leptospirose.PE - 6.248) < 0.01);
  // homicídios, % de mulheres, estabelecimentos, entorno, IDSC
  assert.equal(v('taxa_homicidios', 2607109), 0); assert.equal(v('taxa_homicidios', 2612471), 0);
  assert.equal(Math.round(v('censo22_pct_mulheres', 2615706) * 100) / 100, 52.06);
  assert.equal(d.componentes.cnes_estab_por_mil['2614600'].quantidade, 29);
  assert.equal(ind.idsc.ano, 2026); assert.equal(v('idsc', 2614600), 44.37); assert.ok(d.series.idsc['2614600']['2025']);
  assert.ok(Math.abs(d.referencias.entorno22_pct_sem_calcada.PE - 28.546) < 0.01);
  // violência: vítimas distintas da SDS-PE; estupro pela planilha oficial
  assert.equal(v('mulher_estupro', 2600104), 11);
  assert.equal(d.mulher.violencia.pe.vd['2025'], 42933);
  // status de conferência: nenhum indicador sem status conhecido, e os divergentes avisam
  const ok = new Set(['oficial', 'conferido', 'corrigido', 'conferido internamente', 'divergente', 'nao_conferido']);
  for (const i of d.indicadores) assert.ok(ok.has(i.verificacao.status), i.slug);
  assert.equal(ind.cnes_medicos_por_mil.verificacao.status, 'divergente');
  assert.ok(d.indicadores.filter(i => i.verificacao.status === 'nao_conferido').length <= 1);
  // sem celular publicado e sem endereço fora do ar
  assert.ok(!d.equipamentos.some(e => /(^|\D)9\d{3,4}[-\s]?\d{4}/.test(e.tel || '')));
  const urls = JSON.stringify(d.fontes) + JSON.stringify(d.indicadores.map(i => i.url));
  for (const u of ['sim.saude.gov.br', 'sinasc.saude.gov.br', 'atlasviolencia/downloads']) assert.ok(!urls.includes(u), u);
  const js = fs.readFileSync(path.join(raiz, 'public/js/cooperacao.js'), 'utf8');
  assert.match(js, /divergente: \['!', 'Diverge da fonte'/);
});

test('nome da sala: Sala de Cooperação Social do Pajeú, e o endereço antigo leva ao novo', async () => {
  const h = await (await fetch(BASE + '/cooperacao.html')).text();
  assert.match(h, /Sala de Cooperação Social do Pajeú/);
  const velho = await fetch(BASE + '/situacao.html');
  assert.equal(velho.status, 200);
  const t = await velho.text();
  assert.match(t, /js\/ir-cooperacao\.js/); assert.match(t, /url=cooperacao\.html/);
  assert.match(fs.readFileSync(path.join(raiz, 'public/js/ir-cooperacao.js'), 'utf8'), /location\.replace\('cooperacao\.html' \+ location\.hash\)/);
  const tudo = ['public/cooperacao.html', 'public/js/cooperacao.js', 'public/js/portal.js', 'public/js/equipe.js', 'public/js/gestao.js', 'public/territorio/pajeu.json']
    .map(f => fs.readFileSync(path.join(raiz, f), 'utf8')).join('\n');
  assert.ok(!/sala de situa/i.test(tudo));
});

test('modo completo é o padrão: Portal da Cidadã de volta, com o Meu SUS Digital ao lado', async () => {
  const p = await (await fetch(BASE + '/api/publico')).json();
  assert.equal(p.integrado, false);
  assert.match(p.canais.meuSus.url, /^https:\/\/meususdigital\.saude\.gov\.br/);
  assert.equal(p.canais.coloDeMae.telefone, '155');
  const js = fs.readFileSync(path.join(raiz, 'public/js/portal.js'), 'utf8');
  assert.match(js, /function canaisSUS\(logada\)/);
  assert.match(js, /canaisSUS\(false\)/); assert.match(js, /canaisSUS\(true\)/);
  assert.match(js, /Também pelos canais oficiais do SUS/);
  const r = await fetch(BASE + '/api/portal/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Cliente': 't' }, body: JSON.stringify({ documento: '00000000000', senha: 'x' }) });
  assert.notEqual(r.status, 410, 'o login do Portal não pode estar desligado');
});
