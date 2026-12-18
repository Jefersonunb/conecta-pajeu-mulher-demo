// v1.19: Guia de navegação e dicas ao passar o cursor.
// Confere que cada área, aba e subseção da aplicação tem um descritivo no guia (js/guia.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const pub = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const ler = f => fs.readFileSync(path.join(pub, f), 'utf8');

// Ambiente mínimo de navegador para carregar o script
const corpo = { dataset: {} };
const ctx = { console, localStorage: { getItem: () => null, setItem() {} } };
ctx.window = ctx;
ctx.document = { body: corpo, addEventListener() {}, getElementById: () => null, querySelectorAll: () => [] };
ctx.addEventListener = () => {};
vm.createContext(ctx);
vm.runInContext(ler('js/guia.js'), ctx);
const G = ctx.GUIA_CONECTA;

const el = (rotulo, act, v) => ({
  dataset: { ...(act ? { act } : {}), ...(v ? { v } : {}) }, innerText: rotulo, textContent: rotulo,
  matches: () => false, getAttribute: () => null, closest: () => null, querySelector: () => null
});
const dica = (escopo, rotulo, act, v) => { corpo.dataset.escopo = escopo; return G.descrever(el(rotulo, act, v)); };
const pares = (txt, nome) => { const m = txt.match(new RegExp('const ' + nome + ' = (\\[[\\s\\S]*?\\]\\]);')); assert.ok(m, nome); return [...m[1].matchAll(/\['([\w-]+)', '([^']+)'/g)].map(x => [x[1], x[2]]); };

test('o guia tem todas as áreas, com seções e itens descritos', () => {
  const ids = G.GUIA.map(a => a.id);
  for (const id of ['publico', 'portal', 'login', 'unidade', 'ficha', 'regulacao', 'especialista', 'teleconsultas', 'gestao', 'conta', 'rede', 'coop', 'sala']) assert.ok(ids.includes(id), id);
  for (const a of G.GUIA) {
    assert.ok(a.titulo && a.quem && a.intro && a.secoes.length, a.id);
    for (const s of a.secoes) { assert.ok(s.t && s.d, a.id + ':' + s.t); for (const [r, d] of s.itens) assert.ok(r && d && d.length > 15, a.id + ':' + r); }
  }
});

test('cada tela da equipe (todas as áreas) tem dica', () => {
  const base = ler('js/base.js'), bloco = base.slice(base.indexOf('const ROLES = {'), base.indexOf('};', base.indexOf('const ROLES = {')));
  const views = [...bloco.matchAll(/\['(\w+)', '([^']+)'\]/g)];
  assert.ok(views.length > 20);
  const faltam = views.filter(([, v, l]) => !dica('equipe', l, 'view', v)).map(x => x[2]);
  assert.deepEqual(faltam, []);
  for (const l of ['Unidade de saúde', 'Regulação', 'Especialista', 'Gestão', 'Rede de proteção']) assert.ok(dica('equipe', l), l);
});

test('cada aba do Portal da Mulher tem dica', () => {
  const p = ler('js/portal.js'), m = p.match(/const abas = (\[[^;]*\]);/);
  const abas = [...m[1].matchAll(/\['(\w+)', '([^']+)'/g)];
  assert.ok(abas.length >= 6);
  const faltam = abas.filter(([, v, l]) => !dica('portal', l, 'portal-aba', v)).map(x => x[2]);
  assert.deepEqual(faltam, []);
});

test('cada aba e subseção da Sala de Cooperação tem dica', () => {
  const c = ler('js/cooperacao.js');
  const abas = [...c.match(/const ABAS = ([^\n]*);/)[1].matchAll(/\['(\w+)', '([^']+)'\]/g)].map(x => [x[1], x[2]]);
  const todos = [...abas.map(x => ['aba', ...x]), ...pares(c, 'SUBS').map(x => ['sub', ...x]), ...pares(c, 'SUBS_M').map(x => ['subm', ...x])];
  assert.ok(todos.length > 20);
  const faltam = todos.filter(([act, v, l]) => !dica('coop', l, act, v)).map(x => x[2]);
  assert.deepEqual(faltam, []);
});

test('botões de nome genérico usam a ação para explicar', () => {
  const d = dica('equipe', 'Editar', 'editar-un', 'x');
  assert.ok(d && d.texto === G.ACOES['editar-un'], JSON.stringify(d));
  assert.match(dica('equipe', 'Cancelar').texto, /sem salvar/);
  assert.equal(dica('equipe', 'xyz qualquer coisa sem dica'), null);
  // data-dica explícito tem prioridade
  const e = el('?'); e.dataset.dica = 'Texto próprio'; corpo.dataset.escopo = 'equipe';
  assert.equal(G.descrever(e).texto, 'Texto próprio');
});

test('normalização ignora acentos, números e parênteses', () => {
  assert.equal(G.norm('Comunicações (Lei 13.931)'), 'comunicacoes');
  assert.equal(G.norm('Pedidos 5'), 'pedidos');
});

test('páginas carregam o guia, e a página do guia existe', () => {
  assert.match(ler('index.html'), /<script src="js\/guia\.js"><\/script>\s*<script src="js\/acoes\.js">/);
  assert.match(ler('cooperacao.html'), /<body data-escopo="coop">[\s\S]*js\/guia\.js/);
  assert.match(ler('sala.html'), /<body data-escopo="sala">[\s\S]*js\/guia\.js/);
  const g = ler('guia.html');
  assert.match(g, /<body data-escopo="guia">/);
  for (const id of ['guia', 'busca-guia', 'busca-info', 'imprimir-guia', 'conta-guia']) assert.match(g, new RegExp('id="' + id + '"'));
  assert.doesNotMatch(g, /<script>(?!<\/)/, 'sem script em linha (CSP)');
  const sw = ler('sw.js');
  assert.match(sw, /'js\/guia\.js'/); assert.match(sw, /'guia\.html'/);
  assert.match(G.botaoDicas(), /data-act="dicas"/);
});
