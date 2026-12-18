'use strict';
/* Conecta Pajeú Mulher — Sala de Cooperação Social do Pajeú (página pública, SÓ DE EXIBIÇÃO).
   A sala não grava nada: só lê arquivos estáticos (GET em territorio/*.json) e nunca chama a API.
   Os registros entram pelo back end, pelo desenvolvedor (ferramentas/sala-cooperacao/montar.py).
   No aparelho ficam apenas preferências de tela (indicadores escolhidos, letra grande).
   Tudo o que se sabe sobre os 17 municípios do Sertão do Pajeú, em um lugar só:
   indicadores, mapa, diagnóstico, cartografia social e plano popular (Tabira e Solidão).
   Os dados vêm de territorio/pajeu.json (montado por ferramentas/sala-cooperacao/montar.py);
   os setores censitários, mais pesados, só são baixados quando o mapa precisa deles. */
(function () {
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TABIRA = 2614600, SOLIDAO = 2614402;
const MARK = '<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="11" fill="#23409A"/><path d="M9 40V22h4v-5h5v-5h12v5h5v5h4v18z" fill="#fff"/><path d="M19.5 40v-8a4.5 4.5 0 0 1 9 0v8z" fill="#E77F9A"/><rect x="12.5" y="26" width="4" height="5" rx="1" fill="#E9A72B"/><rect x="31.5" y="26" width="4" height="5" rx="1" fill="#4FB39E"/></svg>';
const CORES = ['anil', 'rosa', 'agua', 'ocre'], FORMAS = ['stp', 'arc', 'tri'];
const CAT = { resiliencia: 'Resiliência', ameaca: 'Ameaça', vulnerabilidade: 'Vulnerabilidade', incerteza: 'Incerteza' };
const CATS_EQ = [['saude', 'Saúde'], ['educacao', 'Educação'], ['assistencia', 'Assistência social'], ['cultura', 'Biblioteca'], ['superior', 'Ensino superior']];
const ABAS = [['Situação', [['painel', 'Painel'], ['dados', 'Dados e inteligência'], ['mapa', 'Mapas'], ['tempo', 'Linha do tempo']]], ['Ciclo', [['sinais', 'Sinais'], ['resposta', 'Resposta'], ['ciclo', 'Ciclo']]], ['Recorte de gênero', [['mulher', 'Pajeú Mulher']]]];
const SUBS = [['onde', 'Onde estamos'], ['fatores', 'Fatores (6 eixos)'], ['indicadores', 'Indicadores territoriais'], ['adapta', 'Clima (AdaptaBrasil)'], ['diagnostico', 'Diagnóstico'], ['cartografia', 'Cartografia social'],
  ['primarios', 'Dados primários'], ['plano', 'Plano popular'], ['estudos', 'Estudos e documentos'], ['contexto', 'Contexto regional'], ['fontes', 'Fontes e proveniência'], ['conferencia', 'Conferência dos dados'], ['exportar', 'Exportar']];
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

const ST = { d: null, set: null, setCarregando: false, erro: '', recorte: 'tabira-solidao', aba: 'painel', sub: 'onde', item: '',
  tema: '', busca: '', eixo: 0, catPlano: '', buscaPlano: '', buscaEq: '', subM: 'painel', ad: null, adNo: null, adPer: '',
  camadas: { saude: false, educacao: false, assistencia: false, cultura: false, superior: false }, statusResp: '',
  // estúdio de mapas
  mp: { fonte: 'ind', ind: 'ips', ind2: 'censo22_pct_pobreza', ad: 2, adPer: '', adPer2: '2050|50', setVar: 'rm', tipo: 'coro', classif: 'quantis', n: 5, paleta: 'auto', inv: false,
    rot: 'nomes', fundo: 'osm', opac: 0.78, setores: false, tudo: false } };

/* ---------------------------------------------------------------- dados e recorte */
const IND = {}, MUN = {}, SLUG = {};
function preparar(d) {
  d.indicadores.forEach(i => { IND[i.slug] = i; });
  d.municipios.forEach(m => { MUN[m.codigo] = m; SLUG[m.slug] = m; });
  ST.indKey = lsGet('cpm-sala-ind', null);
  if (!Array.isArray(ST.indKey) || !ST.indKey.length) ST.indKey = d.padrao.slice();
  ST.indKey = ST.indKey.filter(s => IND[s]).slice(0, 8);
}
function codsRecorte(r) {
  r = r || ST.recorte;
  if (r === 'pajeu') return ST.d.municipios.map(m => m.codigo);
  if (r === 'tabira-solidao') return [TABIRA, SOLIDAO];
  return SLUG[r] ? [SLUG[r].codigo] : [TABIRA, SOLIDAO];
}
function nomeRecorte(r) {
  r = r || ST.recorte;
  if (r === 'pajeu') return 'Sertão do Pajeú';
  if (r === 'tabira-solidao') return 'Tabira e Solidão';
  return SLUG[r] ? SLUG[r].nome : 'Tabira e Solidão';
}
const territoriosRecorte = () => { const cs = codsRecorte(); return ST.d.territorios.filter(t => cs.includes(t.codigo)); };

/* agregação: intensivo = média ponderada pela população; extensivo = soma; razão = soma/soma */
function agregar(ind, cods) {
  const V = ST.d.valores[ind.slug] || {};
  const com = cods.filter(c => V[c] != null);
  if (!com.length) return { v: null, n: 0, m: cods.length };
  if (com.length === 1) return { v: V[com[0]], n: 1, m: cods.length };
  if (ind.agregacao === 'extensivo') return { v: com.reduce((a, c) => a + V[c], 0), n: com.length, m: cods.length, soma: true };
  if (ind.agregacao === 'razao' || ind.agregacao === 'razao100') {
    const N = ST.d.valores[ind.num] || {}, D = ST.d.valores[ind.den] || {};
    const ok = com.filter(c => N[c] != null && D[c]);
    const n = ok.reduce((a, c) => a + N[c], 0), dd = ok.reduce((a, c) => a + D[c], 0);
    return { v: dd ? n / dd * (ind.fator || 1) : null, n: ok.length, m: cods.length, razao: true };
  }
  let s = 0, w = 0;
  com.forEach(c => { const p = MUN[c].peso || 1; s += V[c] * p; w += p; });
  return { v: w ? s / w : null, n: com.length, m: cods.length, ponderado: true };
}
function casas(ind, v) {
  const u = (ind.unidade || '').toLowerCase();
  if (ind.origem === 'adapta') return 2;
  if (/0 a 1(?!\d)/.test(u) || ['gini', 'ivs', 'idh'].includes(ind.slug)) return 3;
  if (ind.agregacao === 'extensivo' && !/km/.test(u)) return 0;
  const a = Math.abs(v);
  if (a >= 1000) return 0;
  if (a >= 100) return 1;
  return /%|pontos/.test(u) ? 1 : 2;
}
const NF = {};
const nf = c => NF[c] || (NF[c] = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }));
const fmt = (ind, v) => v == null || isNaN(v) ? '—' : nf(casas(ind, v)).format(v);
const fmtN = (v, c) => v == null ? '—' : nf(c || 0).format(v);
function comparar(ind, v) {
  const r = ST.d.referencias[ind.slug];
  if (!r || v == null) return '';
  const partes = [];
  if (r.PE != null) partes.push('PE ' + fmt(ind, r.PE) + (r.ano_ref ? ' (' + r.ano_ref + ')' : ''));
  if (r.BR != null) partes.push('Brasil ' + fmt(ind, r.BR));
  let selo = '';
  if (ind.sentido && r.PE != null) {
    const dif = (v - r.PE) / (Math.abs(r.PE) || 1);
    if (Math.abs(dif) < 0.02) selo = '<span class="marca-cmp igual">= parecido com PE</span>';
    else if ((dif > 0) === (ind.sentido > 0)) selo = '<span class="marca-cmp melhor">▲ melhor que PE</span>';
    else selo = '<span class="marca-cmp pior">▼ pior que PE</span>';
  }
  return '<div class="cmp">' + esc(partes.join(' · ')) + (selo ? ' ' + selo : '') + '</div>';
}

/* ---------------------------------------------------------------- rota (#/recorte/aba/sub/item) */
function lerRota() {
  const p = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const r = p[0];
  ST.recorte = (r === 'pajeu' || r === 'tabira-solidao' || SLUG[r]) ? r : 'tabira-solidao';
  ST.aba = ABAS.some(g => g[1].some(a => a[0] === p[1])) ? p[1] : 'painel';
  ST.sub = SUBS.some(s => s[0] === p[2]) ? p[2] : 'onde';
  if (ST.aba === 'mulher') ST.subM = SUBS_M.some(s => s[0] === p[2]) ? p[2] : 'painel';
  ST.item = p[3] || '';
}
function ir(parcial, semRolar) {
  const n = Object.assign({ recorte: ST.recorte, aba: ST.aba, sub: ST.sub, subM: ST.subM, item: '' }, parcial);
  let h = '#/' + n.recorte + '/' + n.aba;
  if (n.aba === 'dados') h += '/' + n.sub + (n.item ? '/' + encodeURIComponent(n.item) : '');
  if (n.aba === 'mulher') h += '/' + n.subM;
  ST.rolar = !semRolar;
  if (location.hash === h) { lerRota(); render(); } else location.hash = h;
}

/* ---------------------------------------------------------------- peças de identidade */
function rua(alt, num, classe) {
  const cores = ['#E77F9A', '#23409A', '#E9A72B', '#4FB39E', '#E77F9A', '#23409A', '#4FB39E', '#E9A72B'];
  const alturas = [0.72, 0.96, 0.62, 0.86, 0.68, 0.9, 0.6, 0.8];
  const H = alt, n = num, w = 400 / n;
  const formas = [
    (x, y) => `M${x} ${H}V${y + (H - y) * .38}h${w * .14}v${-(H - y) * .18}h${w * .18}v${-(H - y) * .2}h${w * .36}v${(H - y) * .2}h${w * .18}v${(H - y) * .18}h${w * .14}V${H}z`,
    (x, y) => `M${x} ${H}V${y + (H - y) * .3}h${w * .2}Q${x + w / 2} ${y - (H - y) * .08} ${x + w * .8} ${y + (H - y) * .3}H${x + w}V${H}z`,
    (x, y) => `M${x} ${H}V${y + (H - y) * .35}L${x + w / 2} ${y}L${x + w} ${y + (H - y) * .35}V${H}z`];
  let d = '';
  for (let k = 0; k < n; k++) { const x = k * w, y = H - H * alturas[(k * 5 + Math.floor(k / 8)) % 8]; d += `<path d="${formas[k % 3](x, y)}" fill="${cores[(k + Math.floor(k / 8) * 3) % 8]}"/><path d="M${x + w * .38} ${H}v${-H * .18}a${w * .12} ${w * .12} 0 0 1 ${w * .24} 0V${H}z" fill="rgba(0,0,0,.18)"/>`; }
  return `<svg class="rua ${classe}" viewBox="0 0 400 ${H}" preserveAspectRatio="none" style="height:${H}px" aria-hidden="true">${d}</svg>`;
}
function topo() {
  const grande = document.documentElement.dataset.letra === 'grande';
  return '<div class="util"><div class="util-in"><span><a href="tel:192">SAMU <b>192</b></a><a href="tel:180">Central da Mulher <b>180</b></a><a href="tel:190">Polícia <b>190</b></a></span><span>Página pública, só para consulta</span></div></div>'
    + rua(44, 8, 'rua-m') + rua(52, 18, 'rua-d')
    + '<header class="topo"><div class="topo-in"><a class="brand" href="./" title="Ir para o Conecta Pajeú Mulher">' + MARK + '<div><b>Conecta Pajeú Mulher</b><span>Sala de Cooperação Social do Pajeú</span></div></a>'
    + (window.TEMA ? TEMA.botao('btn sm tema-topo') : '') + '<button class="btn sm letra" data-act="letra" aria-pressed="' + grande + '" aria-label="Letra maior">A+</button><a class="btn sm" href="guia.html#coop" target="_blank" rel="noopener">Guia</a>' + (window.TOUR_CONECTA ? TOUR_CONECTA.botao('btn sm') : '') + (window.GUIA_CONECTA ? GUIA_CONECTA.botaoDicas('btn sm') : '') + '<a class="btn sm" href="./">Voltar ao Conecta</a></div></header>';
}
function filtroCidades() {
  const d = ST.d, r = ST.recorte;
  const atalho = (v, txt, n) => '<button class="chip" data-act="recorte" data-v="' + v + '" aria-pressed="' + (r === v) + '">' + txt + (n ? ' <span class="n">' + n + '</span>' : '') + '</button>';
  let f = '';
  d.municipios.forEach((m, i) => {
    const cor = m.destaque ? (m.codigo === TABIRA ? 'anil' : 'rosa') : CORES[(i + 2) % 4], forma = FORMAS[i % 3];
    const on = r === m.slug || (r === 'tabira-solidao' && m.destaque);
    f += '<button class="fach c-' + cor + (m.destaque ? ' dest' : '') + '" data-act="recorte" data-v="' + m.slug + '" aria-pressed="' + on + '" title="' + esc(m.nome) + '"><span class="tp ' + forma + '"></span><span class="fr"><b>' + esc(m.nome) + '</b><small>' + (m.destaque ? 'Plano popular · ' : '') + fmtN(m.pop2022) + ' hab.</small><span class="porta"></span></span></button>';
  });
  return '<section class="rua-filtro" aria-label="Escolher o território"><div class="cab"><span class="rot">Escolha o território</span><span class="atalhos">' + atalho('tabira-solidao', 'Tabira e Solidão') + atalho('pajeu', 'Pajeú inteiro', '17 cidades') + '</span></div>'
    + '<div class="fachadas" role="group" aria-label="Cidades do Sertão do Pajeú">' + f + '</div></section>';
}
function faixaRecorte() {
  const cs = codsRecorte(), ms = cs.map(c => MUN[c]);
  const pop = ms.reduce((a, m) => a + (m.pop2022 || 0), 0), area = ms.reduce((a, m) => a + (m.area_km2 || 0), 0);
  const est = IND.pop_estimada ? agregar(IND.pop_estimada, cs).v : null;
  const regs = [...new Set(ms.map(m => m.regiao_saude).filter(Boolean))];
  const temPlano = territoriosRecorte().length;
  const sub = ST.recorte === 'pajeu' ? 'Microrregião do Pajeú, Sertão de Pernambuco · 17 municípios' : (cs.length > 1 ? 'Território do plano popular · ' + cs.length + ' municípios' : 'Município do Sertão do Pajeú, Pernambuco');
  return '<section class="faixa" aria-label="Resumo do território"><div><h2>' + esc(nomeRecorte()) + '</h2><p class="sub">' + esc(sub) + '</p>'
    + (temPlano ? '<span class="selo">Com cartografia social e plano popular</span>' : '') + '</div>'
    + '<dl><div><dt>População (Censo 2022)</dt><dd class="num">' + fmtN(pop) + '</dd></div>'
    + (est ? '<div><dt>Estimada para ' + IND.pop_estimada.ano + '</dt><dd class="num">' + fmtN(est) + '</dd></div>' : '')
    + '<div><dt>Área</dt><dd class="num">' + fmtN(area) + ' km²</dd></div>'
    + '<div><dt>Região de saúde</dt><dd style="font-size:16px">' + esc(regs.join(' e ') || '—') + '</dd></div></dl></section>';
}
function abas() {
  return '<nav class="abas" aria-label="Seções da sala">' + ABAS.map(g => '<div class="grupo"><span class="gr">' + g[0] + '</span><div class="lin">'
    + g[1].map(a => '<button class="aba' + (a[0] === 'mulher' ? ' aba-mulher' : '') + '" data-act="aba" data-v="' + a[0] + '"' + (ST.aba === a[0] ? ' aria-current="page"' : '') + '>'
      + (a[0] === 'mulher' ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="9" r="5.5"/><path d="M12 14.5V22M8.5 18.5h7"/></svg>' : '') + a[1] + '</button>').join('') + '</div></div>').join('') + '</nav>';
}

/* ---------------------------------------------------------------- painel */
function contagens(cs) {
  const eq = ST.d.equipamentos.filter(e => cs.includes(e.mun));
  const conta = cat => eq.filter(e => e.cat === cat).length;
  const ts = ST.d.territorios.filter(t => cs.includes(t.codigo));
  const fatores = new Set(), acoes = ts.reduce((a, t) => a + t.plano.length, 0);
  ts.forEach(t => t.plano.forEach(p => fatores.add(t.codigo + ':' + p.fator)));
  const mulheres = agregar(IND.sidra_mulheres || {}, cs).v;
  return { eq, saude: conta('saude'), educacao: conta('educacao'), assistencia: conta('assistencia'), cultura: conta('cultura') + conta('superior'), fatores: fatores.size, acoes, mulheres, ts };
}
function cartaoInd(ind, cs) {
  const a = agregar(ind, cs);
  const nota = a.n > 1 ? (a.soma ? 'soma de ' + a.n + ' municípios' : a.razao ? 'calculado sobre o total de ' + a.n + ' municípios' : 'ponderado pela população') : '';
  const cob = a.m > 1 ? a.n + ' de ' + a.m + ' municípios' : (a.n ? '' : 'sem dado para este município');
  return '<button class="ind" data-act="ind" data-v="' + ind.slug + '" aria-label="' + esc(ind.curto) + ': ver detalhes"><span class="nm">' + esc(ind.curto) + '</span>'
    + '<span class="vl">' + fmt(ind, a.v) + '<small>' + esc(ind.ano || '') + '</small></span><span class="un">' + esc(ind.unidade) + ' · ' + serieResumo(ind, cs) + '</span>'
    + comparar(ind, a.v) + '<span class="ft">' + seloVerif(ind) + ' ' + esc([ind.fonte, cob, nota].filter(Boolean).join(' · ')) + '</span></button>';
}
const VERIF = { conferido: ['✓', 'Conferido', 'melhor'], 'conferido internamente': ['✓', 'Conferido na base', 'igual'], corrigido: ['↺', 'Corrigido', 'aviso-c'], divergente: ['!', 'Diverge da fonte', 'pior'], oficial: ['✓', 'Fonte oficial', 'melhor'], nao_conferido: ['?', 'Não conferido', 'igual'], retirado: ['×', 'Retirado', 'pior'] };
function seloVerif(ind) { const v = ind.verificacao || {}, k = VERIF[v.status] || VERIF.nao_conferido; return '<span class="marca-cmp ' + k[2] + '" title="' + esc(v.texto || '') + '">' + k[0] + ' ' + k[1] + '</span>'; }
function serieDe(ind, c) { const s = (ST.d.series[ind.slug] || {})[c]; if (!s) return null; const anos = Object.keys(s).map(Number).sort((a, b) => a - b); return anos.length > 1 ? anos.map(a => [a, s[a]]) : null; }
function sparkline(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X = x => 2 + 116 * (x - x0) / ((x1 - x0) || 1), Y = y => 24 - 20 * (y - y0) / ((y1 - y0) || 1);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
  const u = pts[pts.length - 1];
  return '<svg class="spark" viewBox="0 0 120 28" aria-hidden="true"><path d="' + d + '" fill="none" stroke="var(--bar)" stroke-width="2" vector-effect="non-scaling-stroke"/><circle cx="' + X(u[0]).toFixed(1) + '" cy="' + Y(u[1]).toFixed(1) + '" r="3" fill="var(--bar)"/></svg>';
}
function serieResumo(ind, cs) {
  if (!ST.d.series[ind.slug]) return 'sem série anual';
  if (cs.length === 1) { const p = serieDe(ind, String(cs[0])); return p ? 'série ' + p[0][0] + '–' + p[p.length - 1][0] + ' ' + sparkline(p) : 'sem série anual'; }
  return 'série por município no detalhe';
}
function graficoSerie(ind, cs) {
  if (!ST.d.series[ind.slug]) return '';
  const cores = ['var(--k-educacao)', 'var(--k-saude)', 'var(--k-cultura)'];
  let linhas = cs.length <= 3 ? cs.map((c, i) => ({ nome: MUN[c].nome, pts: serieDe(ind, String(c)), cor: cores[i] })).filter(l => l.pts) : [];
  if (cs.length > 3) { // o recorte inteiro: soma (contagens) ou média ponderada pela população (taxas)
    const S = ST.d.series[ind.slug], anos = Object.keys(S[String(cs[0])] || {}).filter(a => cs.every(c => (S[String(c)] || {})[a] != null)).map(Number).sort((a, b) => a - b);
    const pts = anos.map(a => { if (ind.agregacao === 'extensivo') return [a, cs.reduce((x, c) => x + S[String(c)][a], 0)]; let s = 0, w = 0; cs.forEach(c => { const p = MUN[c].peso || 1; s += S[String(c)][a] * p; w += p; }); return [a, s / w]; });
    if (pts.length > 1) linhas = [{ nome: nomeRecorte(), pts, cor: cores[0] }];
  }
  const pe = serieDe(ind, 'PE'); if (pe && ind.agregacao !== 'extensivo') linhas.push({ nome: 'Pernambuco', pts: pe, cor: 'var(--fg)', tracejado: true });
  if (!linhas.length) return '<p class="small muted">Sem série anual completa para este recorte.</p>';
  const todos = linhas.flatMap(l => l.pts), xs = todos.map(p => p[0]), ys = todos.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const bruto = (Math.max(...ys) || 1) / 4, mag = Math.pow(10, Math.floor(Math.log10(bruto))), passoY = [1, 2, 2.5, 5, 10].map(m => m * mag).find(p => p >= bruto);
  const y0 = Math.min(0, Math.floor(Math.min(...ys) / passoY) * passoY), y1 = Math.ceil(Math.max(...ys) / passoY) * passoY || 1;
  const W = 640, H = 240, L = 46, R = 110, T = 12, B = 28;
  const X = x => L + (W - L - R) * (x - x0) / ((x1 - x0) || 1), Y = y => T + (H - T - B) * (1 - (y - y0) / ((y1 - y0) || 1));
  let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Série de ' + esc(ind.curto) + '">';
  for (let v = y0; v <= y1 + passoY / 2; v += passoY) { g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="var(--line)"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end" class="eixo">' + esc(fmtN(v, passoY < 1 ? 1 : 0)) + '</text>'; }
  const passo = Math.max(1, Math.ceil((x1 - x0) / 8));
  for (let a = x0; a <= x1; a += passo) g += '<text x="' + X(a).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" class="eixo">' + a + '</text>';
  const rotulos = [];
  linhas.forEach(l => {
    g += '<path d="' + l.pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('') + '" fill="none" stroke="' + l.cor + '" stroke-width="2"' + (l.tracejado ? ' stroke-dasharray="5 4"' : '') + '/>';
    l.pts.forEach(p => { g += '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="4" fill="' + l.cor + '" stroke="var(--surface)" stroke-width="2" data-dica="' + esc(l.nome + ', ' + p[0] + ': ' + fmt(ind, p[1])) + '"/>'; });
    const u = l.pts[l.pts.length - 1]; rotulos.push({ y: Y(u[1]), x: X(u[0]), t: l.nome });
  });
  rotulos.sort((a, b) => a.y - b.y); for (let i = 1; i < rotulos.length; i++) if (rotulos[i].y - rotulos[i - 1].y < 14) rotulos[i].y = rotulos[i - 1].y + 14;
  rotulos.forEach(r => { g += '<text x="' + (r.x + 8).toFixed(1) + '" y="' + (r.y + 4).toFixed(1) + '" class="rotl">' + esc(r.t) + '</text>'; });
  g += '</svg>';
  const leg = '<div class="legenda">' + linhas.map(l => '<span><i style="background:' + l.cor + (l.tracejado ? ';height:3px' : '') + '"></i>' + esc(l.nome) + '</span>').join('') + '</div>';
  return '<h3>Série anual</h3>' + leg + '<div class="grafico tem-dica">' + g + '<div class="dica" role="status"></div></div>';
}
function funilDados(ts) {
  let sinais = 0, acao = 0, resp = 0, prazo = 0;
  ts.forEach(t => t.plano.forEach(p => { sinais++; if (p.acao) acao++; if (p.responsavel) resp++; if (p.limite) prazo++; }));
  return [['Fatores apontados', sinais], ['Com ação proposta', acao], ['Com quem deve agir', resp], ['Com prazo combinado', prazo]];
}
function funil(ts) {
  const f = funilDados(ts), max = f[0][1] || 1;
  return '<div class="funil">' + f.map(e => '<div class="et"><span>' + e[0] + '</span><span class="tr" aria-hidden="true"><i style="width:' + (100 * e[1] / max).toFixed(1) + '%"></i></span><b>' + e[1] + '</b></div>').join('') + '</div>';
}
function trilha(cs) {
  const ts = ST.d.territorios.filter(t => cs.includes(t.codigo));
  const est = ts.length ? ST.d.etapas[ts[0].codigo] : [0, 0, 0, 0];
  const TXT = ['A fazer', 'Em curso', 'Feito'];
  return '<div class="trilha">' + ST.d.trilha.map((p, i) => '<div class="passo f' + est[i] + '"><span class="bola">' + (i + 1) + '</span><b>' + esc(p.etapa) + '</b><span>' + esc(p.texto) + '</span><span class="situ">' + TXT[est[i]] + '</span></div>').join('') + '</div>';
}
function existe(cs) {
  const ts = ST.d.territorios.filter(t => cs.includes(t.codigo));
  const est = ST.d.estudos.filter(e => !e.municipios.length || e.municipios.some(c => cs.includes(c)));
  const pil = (ok, txt) => '<span class="pil ' + (ok ? 'sim' : 'nao') + '">' + (ok ? '✓ ' : '') + esc(txt) + '</span>';
  return '<div class="pilulas">' + pil(ts.length, 'Cartografia social') + pil(ts.length, 'Diagnóstico participativo') + pil(ts.length, 'Plano popular') + pil(true, ST.d.indicadores.length + ' indicadores') + pil(true, 'Mapa com setores censitários') + pil(est.length, est.length + ' estudos e documentos') + '</div>'
    + '<div class="botoes">' + ts.map(t => '<a class="btn sm" href="' + esc(t.documento) + '" target="_blank" rel="noopener">Plano popular de ' + esc(t.nome) + ' (PDF)</a>').join('')
    + '<button class="btn sm" data-act="sub" data-v="estudos">Estudos e documentos</button><button class="btn sm" data-act="aba" data-v="mapa">Abrir os mapas</button><button class="btn sm" data-act="aba" data-v="mulher">Sala Pajeú Mulher</button></div>';
}
function viewPainel() {
  const cs = codsRecorte(), c = contagens(cs);
  const niveis = ['Normalidade', 'Informação', 'Atenção', 'Alerta', 'Emergência'];
  const cards = ST.indKey.map(s => IND[s]).filter(Boolean).map(i => cartaoInd(i, cs)).join('');
  return '<section class="bloco"><div class="cab"><h2>Como o território se organiza</h2></div><p class="desc">O caminho que a comunidade e a gestão percorrem juntas, do encontro até a mobilização.' + (c.ts.length ? '' : ' Em ' + esc(nomeRecorte()) + ' a cartografia social ainda não foi feita: hoje ela existe para Tabira e Solidão.') + '</p>' + trilha(cs) + '</section>'
    + '<div class="grade g2"><section class="bloco"><h2>Alertas</h2><div class="semaforo" role="img" aria-label="Nível atual: Normalidade">' + niveis.map((n, i) => '<span class="nivel' + (i === 0 ? ' atual' : '') + '">' + n + '</span>').join('') + '</div>'
    + '<p class="small">Nenhum alerta em vigor nesta versão dos dados. Avisos oficiais de chuva e seca são da <a href="https://www.apac.pe.gov.br/" target="_blank" rel="noopener">APAC</a>; em desastre, Defesa Civil <a href="tel:199">199</a>.</p>'
    + '<button class="btn sm" data-act="sub" data-v="contexto" style="align-self:flex-start">Ver o contexto recente (água, seca, mulheres)</button></section>'
    + '<section class="bloco"><h2>Números do território</h2><div class="contas">'
    + conta(fmtN(c.mulheres), 'mulheres (Censo 2022)', 'var(--rosa)') + conta(c.saude, 'unidades de saúde', 'var(--telha)') + conta(c.educacao, 'escolas', 'var(--anil)')
    + conta(c.assistencia, 'CRAS e CREAS', 'var(--ocre)') + conta(c.fatores, 'fatores na cartografia social', 'var(--agua)') + conta(c.acoes, 'ações no plano popular', 'var(--agua)') + '</div></section></div>'
    + '<section class="bloco"><div class="cab"><h2>Indicadores-chave do território</h2><button class="btn sm" data-act="escolher">Escolher indicadores</button></div>'
    + '<p class="desc">Valor mais recente de cada indicador em ' + esc(nomeRecorte()) + (cs.length > 1 ? ', somando ou ponderando os municípios pela população' : '') + ', comparado com Pernambuco e o Brasil. Toque num cartão para ver todos os municípios.</p>'
    + '<div class="grade g4">' + cards + '</div></section>'
    + '<div class="grade g2"><section class="bloco"><h2>Do sinal à resposta</h2><p class="desc">O que a cartografia social apontou e quanto disso já tem ação, responsável e prazo no plano popular.</p>' + (c.ts.length ? funil(c.ts) : '<p class="vazio">Ainda não há sinais registrados para este território.</p>') + '<button class="btn sm" data-act="aba" data-v="resposta" style="align-self:flex-start">Acompanhar as ações</button></section>'
    + '<section class="bloco"><h2>O que já existe sobre este território</h2>' + existe(cs) + '</section></div>'
    + rodapeDados();
}
const conta = (v, txt, cor) => '<div class="conta" style="--c:' + cor + '"><b class="num">' + esc(v) + '</b><span>' + esc(txt) + '</span></div>';
function rodapeDados() {
  const f = ST.d.fontes.slice(0, 8).map(f => f.nome.split(' - ')[0].split(' (')[0]);
  return '<p class="rodape-dados">Última carga de indicadores: ' + dataBR(ST.d.cargas.indicadores) + ' · conteúdo revisado em ' + dataBR(ST.d.cargas.curadoria) + '. Fontes: ' + esc([...new Set(f)].join(', ')) + ' e outras. <button class="linkbtn btn sm" data-act="sub" data-v="fontes">Ver todas</button></p>';
}
function dataBR(s) { if (!s) return '—'; const p = s.split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : p.length === 2 ? p[1] + '/' + p[0] : s; }

/* ---------------------------------------------------------------- dados e inteligência */
function viewDados() {
  const n = { indicadores: ST.d.indicadores.length, estudos: ST.d.estudos.length, adapta: ST.d.indicadores.filter(i => i.tema === 'adapta').length };
  const nav = '<nav class="subnav" aria-label="Dados e inteligência">' + SUBS.map(s => '<button data-act="sub" data-v="' + s[0] + '"' + (ST.sub === s[0] ? ' aria-current="page"' : '') + '>' + s[1] + (n[s[0]] ? '<span class="n">' + n[s[0]] + '</span>' : '') + '</button>').join('') + '</nav>';
  const f = { onde: subOnde, fatores: subFatores, indicadores: subIndicadores, adapta: subAdapta, diagnostico: subDiagnostico, cartografia: subCartografia, primarios: subPrimarios, plano: subPlano, estudos: subEstudos, contexto: subContexto, fontes: subFontes, conferencia: subConferencia, exportar: subExportar }[ST.sub] || subOnde;
  return '<div class="dados">' + nav + '<div class="conteudo">' + f() + '</div></div>';
}
function semPlano(o) {
  return '<section class="bloco"><h2>' + esc(o) + '</h2><p class="vazio">A cartografia social, o diagnóstico participativo e o plano popular foram feitos em Tabira e em Solidão. Para ' + esc(nomeRecorte()) + ' ainda não há esse material.</p><div class="botoes"><button class="btn sm primario" data-act="recorte" data-v="tabira-solidao">Ver Tabira e Solidão</button></div></section>';
}
function subOnde() {
  const cs = codsRecorte();
  const lin = cs.map(c => { const m = MUN[c], dens = ST.d.valores.sidra_densidade ? ST.d.valores.sidra_densidade[c] : null, est = ST.d.valores.pop_estimada ? ST.d.valores.pop_estimada[c] : null;
    return '<tr' + (m.destaque ? ' class="dest"' : '') + '><td>' + esc(m.nome) + '</td><td class="n">' + fmtN(m.pop2022) + '</td><td class="n">' + fmtN(est) + '</td><td class="n">' + fmtN(m.area_km2, 1) + '</td><td class="n">' + fmtN(dens, 1) + '</td><td>' + esc(m.regiao_saude) + '</td></tr>'; }).join('');
  const ts = territoriosRecorte();
  return '<section class="bloco"><h2>Onde estamos</h2><p class="desc">O Sertão do Pajeú fica no semiárido pernambucano, na bacia do Rio Pajeú, na divisa com a Paraíba. São 17 municípios, divididos entre a X Região de Saúde (Afogados da Ingazeira) e a XI Região de Saúde (Serra Talhada), na Macrorregião do Sertão.</p>'
    + '<div class="tab-wrap"><table><thead><tr><th>Município</th><th class="n">População 2022</th><th class="n">Estimada ' + (IND.pop_estimada ? IND.pop_estimada.ano : '') + '</th><th class="n">Área (km²)</th><th class="n">hab./km²</th><th>Região de saúde</th></tr></thead><tbody>' + lin + '</tbody></table></div>'
    + '<p class="small muted">Fonte: IBGE, Censo 2022 e estimativas de população; Ministério da Saúde, regiões de saúde.</p></section>'
    + ts.map(t => { const d = t.diagnostico[0]; return d ? '<section class="bloco"><h2>' + esc(d.titulo) + '</h2><div class="prosa">' + d.paragrafos.slice(0, 3).map(p => '<p>' + esc(p) + '</p>').join('') + '</div><button class="btn sm" data-act="sub" data-v="diagnostico" style="align-self:flex-start">Ler o diagnóstico completo</button></section>' : ''; }).join('');
}
function itensFatores(ts) {
  const mapa = new Map();
  ts.forEach(t => t.plano.forEach(p => {
    const k = p.eixo + '|' + p.fator.toLowerCase();
    if (!mapa.has(k)) mapa.set(k, { fator: p.fator, eixo: p.eixo, ods: p.ods, itens: [] });
    mapa.get(k).itens.push(Object.assign({ cidade: t.nome }, p));
  }));
  return [...mapa.values()];
}
function subFatores() {
  const ts = territoriosRecorte();
  if (!ts.length) return semPlano('Fatores (6 eixos)');
  const F = itensFatores(ts);
  const eixo = ST.eixo;
  const cards = ST.d.eixos.map(e => { const fs = F.filter(f => f.eixo === e.numero), nc = fs.filter(f => f.itens.some(i => i.nota != null)).length, np = fs.filter(f => f.itens.some(i => i.acao)).length;
    return '<button class="eixo" style="--c:' + e.cor + '" data-act="eixo" data-v="' + e.numero + '" aria-pressed="' + (eixo === e.numero) + '"><span class="nu">Eixo ' + e.numero + '</span><b>' + esc(e.nome) + '</b><p>' + esc(e.foco) + '</p><span class="pilulas"><span class="tag">' + fs.length + ' fatores</span><span class="tag c" title="Fatores com nota na cartografia social">C ' + nc + '</span><span class="tag p" title="Fatores com ação no plano popular">P ' + np + '</span></span></button>'; }).join('');
  let lista = '';
  if (eixo) {
    const e = ST.d.eixos[eixo - 1], fs = F.filter(f => f.eixo === eixo).sort((a, b) => Math.max(...b.itens.map(i => i.nota || 0)) - Math.max(...a.itens.map(i => i.nota || 0)));
    lista = '<section class="bloco"><h2>Eixo ' + eixo + ': ' + esc(e.nome) + '</h2><p class="desc">' + esc(e.foco) + '. C = avaliado na cartografia social; P = tem ação no plano popular.</p><div class="lista">'
      + (fs.map(f => '<details class="it"><summary><span><b>' + esc(f.fator) + '</b><br><span class="small muted">' + (f.ods ? 'ODS ' + f.ods + ' · ' + esc(ST.d.ods[f.ods] || '') : '') + '</span></span><span class="pilulas">'
        + f.itens.map(i => '<span class="cat ' + i.categoria + '">' + esc(i.cidade) + ': ' + CAT[i.categoria] + (i.nota != null ? ' ' + i.nota : '') + '</span>').join(' ') + '<span class="tag c">C</span>' + (f.itens.some(i => i.acao) ? '<span class="tag p">P</span>' : '') + '</span></summary>'
        + '<div class="corpo">' + f.itens.map(acaoHtml).join('') + '</div></details>').join('') || '<p class="vazio">Nenhum fator deste eixo foi apontado.</p>') + '</div></section>';
  }
  return '<section class="bloco"><h2>Fatores (6 eixos)</h2><p class="desc">Os fatores que a comunidade avaliou na cartografia social, organizados nos seis eixos da leitura do território. Toque num eixo para ver os fatores, as notas de importância e as ações combinadas.</p><div class="eixos">' + cards + '</div></section>' + lista;
}
function acaoHtml(i) {
  return '<div style="border-left:4px solid var(--line);padding-left:10px"><p><span class="cat ' + i.categoria + '">' + esc(i.cidade || '') + ' · ' + CAT[i.categoria] + '</span>' + (i.nota != null ? ' <span class="tag">nota ' + i.nota + (i.nota_rotulo ? ', ' + esc(i.nota_rotulo.toLowerCase()) : '') + '</span>' : '') + '</p>'
    + (i.acao ? '<p><b>Ação:</b> ' + esc(i.acao) + '</p>' : '') + (i.responsavel ? '<p><b>Quem se envolve:</b> ' + esc(i.responsavel) + '</p>' : '') + (i.prazo ? '<p><b>Prazo:</b> ' + esc(i.prazo) + '</p>' : '') + '</div>';
}
function subIndicadores() {
  if (ST.item && IND[ST.item]) return detalheInd(IND[ST.item]);
  const cs = codsRecorte(), b = ST.busca.toLowerCase();
  const lista = ST.d.indicadores.filter(i => (!ST.tema || i.tema === ST.tema) && (!b || (i.nome + ' ' + i.curto + ' ' + i.fonte).toLowerCase().includes(b)));
  const temas = '<div class="ferr" role="group" aria-label="Temas"><button class="chip" data-act="tema" data-v="" aria-pressed="' + !ST.tema + '">Todos</button>' + ST.d.temas.filter(t => ST.d.indicadores.some(i => i.tema === t.chave)).map(t => '<button class="chip" data-act="tema" data-v="' + t.chave + '" aria-pressed="' + (ST.tema === t.chave) + '">' + esc(t.nome) + '</button>').join('') + '</div>';
  return '<section class="bloco"><div class="cab"><h2>Indicadores territoriais</h2><button class="btn sm" data-act="csv-todos">Baixar tabela (CSV)</button></div><p class="desc">' + ST.d.indicadores.length + ' indicadores públicos para os 17 municípios. Cada cartão mostra o valor de ' + esc(nomeRecorte()) + '; toque para ver o detalhe por município.</p>'
    + temas + '<label class="sr" for="busca-ind">Buscar indicador</label><input id="busca-ind" class="in" type="search" placeholder="Buscar indicador ou fonte" value="' + esc(ST.busca) + '" data-input="busca" style="max-width:420px">'
    + '<div class="grade g4">' + (lista.map(i => cartaoInd(i, cs)).join('') || '<p class="vazio">Nenhum indicador com esse nome.</p>') + '</div></section>';
}
function detalheInd(ind) {
  const cs = codsRecorte(), V = ST.d.valores[ind.slug] || {}, a = agregar(ind, cs), r = ST.d.referencias[ind.slug] || {};
  const ms = ST.d.municipios.filter(m => V[m.codigo] != null).sort((x, y) => V[y.codigo] - V[x.codigo]);
  const max = Math.max(...ms.map(m => V[m.codigo]), r.PE || 0, r.BR || 0, 0) || 1;
  const ref = r.PE != null ? '<span class="ref" style="left:' + (100 * r.PE / max).toFixed(2) + '%" title="Pernambuco"></span>' : '';
  const barras = ms.map(m => '<div class="barra' + (cs.includes(m.codigo) ? ' on' : '') + '" data-dica="' + esc(m.nome + ': ' + fmt(ind, V[m.codigo]) + ' ' + ind.unidade) + '"><span class="nm">' + esc(m.nome) + '</span><span class="tr"><i style="width:' + Math.max(0, 100 * V[m.codigo] / max).toFixed(2) + '%"></i>' + ref + '</span><span class="vv">' + fmt(ind, V[m.codigo]) + '</span></div>').join('');
  const comp = ST.d.componentes[ind.slug] || {};
  const compTxt = cs.filter(c => comp[c]).map(c => '<li>' + esc(MUN[c].nome) + ': ' + Object.entries(comp[c]).map(([k, v]) => esc(k.replace(/_/g, ' ')) + ' ' + fmtN(v, v % 1 ? 1 : 0)).join(', ') + '</li>').join('');
  return '<section class="bloco"><button class="btn sm" data-act="sub" data-v="indicadores" style="align-self:flex-start">‹ Todos os indicadores</button><div class="cab"><div><h2>' + esc(ind.nome) + '</h2><p class="muted small">' + esc(ind.unidade) + ' · ' + esc(ind.ano) + ' · ' + esc(ind.fonte) + '</p></div><button class="btn sm" data-act="csv-ind" data-v="' + ind.slug + '">Baixar CSV</button></div>'
    + (ind.descricao ? '<p class="desc">' + esc(ind.descricao) + '</p>' : '')
    + '<div class="contas">' + conta(fmt(ind, a.v), esc(nomeRecorte()) + (a.n > 1 ? (a.soma ? ' (soma)' : a.razao ? '' : ' (média ponderada)') : ''), 'var(--anil)') + (r.PE != null ? conta(fmt(ind, r.PE), 'Pernambuco', 'var(--line-strong)') : '') + (r.BR != null ? conta(fmt(ind, r.BR), 'Brasil', 'var(--line-strong)') : '') + '</div>'
    + comparar(ind, a.v)
    + '<div class="verif ' + esc((ind.verificacao || {}).status || '') + '">' + seloVerif(ind) + ' <span>' + esc((ind.verificacao || {}).texto || '') + '</span></div>'
    + graficoSerie(ind, cs)
    + '<h3>Os 17 municípios</h3><div class="legenda"><span><i style="background:var(--bar)"></i>' + esc(nomeRecorte()) + '</span><span><i style="background:var(--bar-dim)"></i>demais municípios</span>' + (r.PE != null ? '<span><i class="tracejado"></i>Pernambuco</span>' : '') + '</div>'
    + '<div class="barras" role="list">' + barras + '</div>'
    + (ms.length < 17 ? '<p class="small muted">' + (17 - ms.length) + ' município(s) sem dado para este indicador.</p>' : '')
    + (compTxt ? '<h3>Números por trás do valor</h3><ul class="small">' + compTxt + '</ul>' : '')
    + '<p class="small muted">' + (ST.d.series[ind.slug] ? 'Valor do ano ' + ind.ano + '; a série completa está acima. ' : 'Este indicador tem um único ano na base: ainda não há série anual. ') + (ind.url ? '<a href="' + esc(ind.url) + '" target="_blank" rel="noopener">Ver a fonte</a>' : '') + '</p></section>';
}
function subDiagnostico() {
  const ts = territoriosRecorte();
  if (!ts.length) return semPlano('Diagnóstico');
  return ts.map(t => '<section class="bloco"><div class="cab"><h2>Diagnóstico de ' + esc(t.nome) + '</h2><a class="btn sm" href="' + esc(t.documento) + '" target="_blank" rel="noopener">Documento completo (PDF)</a></div><p class="desc">Leitura do território feita pela Fiocruz Brasília com a comunidade (PICAPS, Radar de Territórios), publicada na plataforma Ágora.</p><div class="lista">'
    + t.diagnostico.map((d, i) => '<details class="it"' + (i === 0 ? ' open' : '') + '><summary><b>' + esc(d.titulo) + '</b></summary><div class="corpo prosa">' + d.paragrafos.map(p => p.startsWith('• ') ? '<ul><li>' + esc(p.slice(2)) + '</li></ul>' : '<p>' + esc(p) + '</p>').join('') + '</div></details>').join('') + '</div></section>').join('');
}
function subCartografia() {
  const ts = territoriosRecorte();
  if (!ts.length) return semPlano('Cartografia social');
  return ts.map(t => {
    const porCat = { ameaca: [], vulnerabilidade: [], resiliencia: [] };
    t.plano.forEach(p => { if (porCat[p.categoria]) porCat[p.categoria].push(p); });
    const media = l => l.filter(p => p.nota != null).length ? (l.reduce((a, p) => a + (p.nota || 0), 0) / l.filter(p => p.nota != null).length) : null;
    const resumo = '<div class="contas">' + Object.keys(porCat).map(k => conta(porCat[k].length, CAT[k].toLowerCase() + (porCat[k].length === 1 ? '' : 's') + (media(porCat[k]) ? ' · nota média ' + fmtN(media(porCat[k]), 1) : ''), 'var(--c-' + k + ')')).join('') + '</div>';
    const linhas = t.plano.slice().sort((a, b) => (b.nota || 0) - (a.nota || 0)).map(p => '<tr><td>' + esc(p.fator) + '</td><td><span class="cat ' + p.categoria + '">' + CAT[p.categoria] + '</span></td><td class="n">' + (p.nota != null ? p.nota : '—') + '</td><td>' + esc(p.nota_rotulo || '') + (p.sinal ? ' (' + p.sinal + ')' : '') + '</td><td style="white-space:nowrap">' + (p.ods ? 'ODS ' + p.ods : '') + '</td><td>' + esc(p.eixo ? ST.d.eixos[p.eixo - 1].nome : '') + '</td></tr>').join('');
    return '<section class="bloco"><h2>Cartografia social de ' + esc(t.nome) + '</h2><p class="desc">Na oficina, cada grupo classificou os fatores do território como ameaça, vulnerabilidade ou resiliência e deu uma nota de importância de 0 a 10.</p>' + resumo
      + '<div class="tab-wrap"><table><thead><tr><th>Fator</th><th>Classificação</th><th class="n">Nota</th><th>Importância</th><th>ODS</th><th>Eixo</th></tr></thead><tbody>' + linhas + '</tbody></table></div>'
      + '<h3>Incertezas</h3><p class="desc">Variáveis que podem levar o território para caminhos muito diferentes.</p><div class="tab-wrap"><table><thead><tr><th>Variável</th><th>O que é</th><th>Cenário negativo extremo</th><th>Cenário positivo extremo</th></tr></thead><tbody>'
      + t.incertezas.map(i => '<tr><td><b>' + esc(i.variavel) + '</b></td><td>' + esc(i.descricao) + '</td><td>' + esc(i.negativo) + '</td><td>' + esc(i.positivo) + '</td></tr>').join('') + '</tbody></table></div>'
      + '<p class="small muted">Fonte: plano popular de ' + esc(t.nome) + ', Fiocruz Brasília (2025). O mapa interativo dos territórios está no <a href="https://viconsaga.com.br/picaps2025" target="_blank" rel="noopener">PICAPS 2025</a>.</p></section>';
  }).join('');
}
function subPrimarios() {
  const ts = territoriosRecorte();
  const c = contagens(codsRecorte());
  return '<section class="bloco"><h2>Dados primários</h2><p class="desc">Dados produzidos no próprio território, com a comunidade, e não tirados de bases nacionais.</p>'
    + (ts.length ? '<div class="contas">' + conta(ts.length > 1 ? '2' : '1', 'oficinas de cartografia social', 'var(--rosa)') + conta('100', 'participantes na oficina de Tabira e Solidão', 'var(--rosa)') + conta(c.fatores, 'fatores avaliados com nota', 'var(--agua)') + conta(c.acoes, 'ações, prazos e responsáveis combinados', 'var(--agua)') + '</div>'
      + ts.map(t => '<h3>Oficina de Diálogos Prospectivos · ' + esc(t.nome) + '</h3><div class="prosa">' + t.oficina.slice(0, 3).map(p => '<p>' + esc(p) + '</p>').join('') + '</div>').join('')
      : '<p class="vazio">Ainda não há coleta feita no território de ' + esc(nomeRecorte()) + '.</p>')
    + '<div class="info">Esta sala só exibe dados: nada é registrado por ela. Sinais de vigilância comunitária (relatos de agravos, rumores, demandas) ainda não fazem parte da base; quando forem incluídos pela equipe de desenvolvimento, aparecem na aba Sinais, sem identificar quem relatou.</div></section>'
    + '<section class="bloco"><h2>Equipamentos públicos do território</h2><p class="desc">' + c.eq.length + ' endereços de escolas, unidades de saúde, CRAS, CREAS, bibliotecas e ensino superior, dos cadastros oficiais (Censo Escolar, CNES, Censo SUAS).</p><button class="btn sm" data-act="aba" data-v="mapa" style="align-self:flex-start">Ver no mapa</button></section>';
}
function subPlano() {
  const ts = territoriosRecorte();
  if (!ts.length) return semPlano('Plano popular');
  const b = ST.buscaPlano.toLowerCase();
  const filtros = '<div class="ferr" role="group" aria-label="Filtrar ações"><button class="chip" data-act="catplano" data-v="" aria-pressed="' + !ST.catPlano + '">Todas</button>' + ['resiliencia', 'ameaca', 'vulnerabilidade'].map(k => '<button class="chip" data-act="catplano" data-v="' + k + '" aria-pressed="' + (ST.catPlano === k) + '">' + (k === 'resiliencia' ? 'Potencializar a resiliência' : k === 'ameaca' ? 'Afastar as ameaças' : 'Enfrentar as vulnerabilidades') + '</button>').join('') + '</div>'
    + '<label class="sr" for="busca-plano">Buscar no plano</label><input id="busca-plano" class="in" type="search" placeholder="Buscar ação, fator ou responsável" value="' + esc(ST.buscaPlano) + '" data-input="buscaPlano" style="max-width:420px">';
  const acoes = [];
  ts.forEach(t => t.plano.forEach(p => { if ((!ST.catPlano || p.categoria === ST.catPlano) && (!b || (p.fator + ' ' + p.acao + ' ' + p.responsavel).toLowerCase().includes(b))) acoes.push(Object.assign({ cidade: t.nome }, p)); }));
  const sint = ts.map(t => '<section class="bloco"><h2>Sínteses do plano de ' + esc(t.nome) + '</h2><p class="desc">O resumo do plano: os caminhos de cada eixo, as propostas e as instituições que a comunidade pode acionar.</p><div class="lista">'
    + t.resultados.map(r => '<details class="it"><summary><span><span class="cat ' + r.categoria + '">' + CAT[r.categoria] + '</span><br><b>' + esc(r.titulo) + '</b>' + (r.ods.length ? ' <span class="small muted">ODS ' + r.ods.join(', ') + '</span>' : '') + '</span></summary><div class="corpo prosa">'
      + r.texto.map(p => '<p>' + esc(p) + '</p>').join('') + (r.propostas.length ? '<b>Propostas</b><ul>' + r.propostas.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>' : '') + (r.atores.length ? '<b>Quem pode agir</b><ul>' + r.atores.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>' : '') + '</div></details>').join('')
    + '</div>' + (t.conclusao.length ? '<details class="it"><summary><b>Um caminho para o desenvolvimento sustentável</b></summary><div class="corpo prosa">' + t.conclusao.map(p => '<p>' + esc(p) + '</p>').join('') + '</div></details>' : '') + '</section>').join('');
  return '<section class="bloco"><div class="cab"><h2>Plano popular</h2><button class="btn sm" data-act="csv-plano">Baixar ações (CSV)</button></div><p class="desc">As estratégias que a comunidade construiu para cada fator: o que fazer, até quando e quem deve se envolver. ' + acoes.length + ' ações.</p>' + filtros
    + '<div class="lista">' + acoes.map(i => '<details class="it"><summary><span><b>' + esc(i.fator) + '</b><br><span class="small muted">' + esc(i.cidade) + (i.ods ? ' · ODS ' + i.ods : '') + (i.prazo ? ' · prazo: ' + esc(i.prazo) : '') + '</span></span><span class="cat ' + i.categoria + '">' + CAT[i.categoria] + '</span></summary><div class="corpo">' + acaoHtml(i) + '</div></details>').join('') + '</div></section>' + sint;
}
function subEstudos() {
  const cs = codsRecorte();
  const est = ST.d.estudos.slice().sort((a, b) => (b.municipios.some(c => cs.includes(c)) - a.municipios.some(c => cs.includes(c))) || ((b.ano || 0) - (a.ano || 0)));
  return '<section class="bloco"><h2>Estudos e documentos</h2><p class="desc">Pesquisas, planos e relatórios sobre o Pajeú encontrados em repositórios públicos. Os que falam de ' + esc(nomeRecorte()) + ' aparecem primeiro.</p><div class="tab-wrap"><table><thead><tr><th>Documento</th><th>Autoria</th><th>Tipo</th><th class="n">Ano</th><th>Sobre</th></tr></thead><tbody>'
    + est.map(e => '<tr' + (e.municipios.some(c => cs.includes(c)) ? ' class="dest"' : '') + '><td><a href="' + esc(e.url) + '" target="_blank" rel="noopener">' + esc(e.titulo) + '</a></td><td>' + esc(e.autoria) + '</td><td>' + esc(e.tipo) + '</td><td class="n">' + esc(e.ano || '—') + '</td><td>' + esc(e.municipios.length ? e.municipios.map(c => MUN[c] ? MUN[c].nome : '').join(', ') : 'Região') + '</td></tr>').join('') + '</tbody></table></div></section>';
}
function subContexto() {
  return '<section class="bloco"><h2>Contexto regional</h2><p class="desc">O que está acontecendo na região e afeta a vida das mulheres e das famílias, com a fonte de cada informação.</p><div class="grade g2">'
    + ST.d.contexto.map(c => '<article class="bloco" style="background:var(--surface-2);border:0"><span class="tag">' + esc(c.tema) + '</span><h3>' + esc(c.titulo) + '</h3><p>' + esc(c.texto) + '</p><p class="small">' + c.fontes.map(f => '<a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.nome) + '</a>').join(' · ') + '</p></article>').join('') + '</div></section>';
}
function subFontes() {
  return '<section class="bloco"><h2>Fontes e proveniência</h2><p class="desc">De onde vem cada dado desta sala. Os números são públicos; nenhum dado pessoal é mostrado aqui. Telefones e nomes de pessoas que aparecem nos documentos originais foram retirados.</p><div class="tab-wrap"><table><thead><tr><th>Fonte</th><th>Uso nesta sala</th></tr></thead><tbody>'
    + ST.d.fontes.map(f => '<tr><td>' + (f.url ? '<a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.nome) + '</a>' : esc(f.nome)) + '</td><td>' + esc(f.uso || (f.indicadores + ' indicador' + (f.indicadores > 1 ? 'es' : ''))) + '</td></tr>').join('')
    + '</tbody></table></div><p class="small muted">Médias de Pernambuco e do Brasil ponderadas pela população de cada município. Quando o recorte tem mais de um município, os indicadores de taxa e percentual são ponderados pela população; contagens são somadas. Última carga de indicadores: ' + dataBR(ST.d.cargas.indicadores) + '; montagem desta versão: ' + dataBR(ST.d.cargas.montagem) + '.</p></section>';
}
function subConferencia() {
  const c = ST.d.conferencia || {}, n = c.indicadores || {};
  const ordem = ['corrigido', 'divergente', 'conferido', 'oficial', 'conferido internamente', 'nao_conferido'];
  const TIT = { corrigido: 'Corrigidos com a fonte oficial', divergente: 'Divergem da fonte oficial (use com cautela)', conferido: 'Conferidos com uma segunda fonte', oficial: 'Baixados direto da fonte oficial', 'conferido internamente': 'Conferidos na própria base (contas refeitas)', nao_conferido: 'Ainda não conferidos' };
  const grupo = st => { const l = ST.d.indicadores.filter(i => (i.verificacao || {}).status === st); return l.length ? '<details class="it"' + (st === 'corrigido' || st === 'divergente' ? ' open' : '') + '><summary><span><b>' + TIT[st] + '</b> <span class="muted">(' + l.length + ')</span></span>' + seloVerif(l[0]) + '</summary><div class="corpo"><div class="tab-wrap"><table><thead><tr><th>Indicador</th><th>Tabira</th><th>Solidão</th><th>O que foi feito</th></tr></thead><tbody>'
    + l.map(i => '<tr><td><button class="linkbtn" data-act="ind" data-v="' + i.slug + '">' + esc(i.curto) + '</button><br><span class="small muted">' + esc(i.ano) + ' · ' + esc(i.fonte) + '</span></td><td class="n">' + fmt(i, (ST.d.valores[i.slug] || {})[TABIRA]) + '</td><td class="n">' + fmt(i, (ST.d.valores[i.slug] || {})[SOLIDAO]) + '</td><td class="small">' + esc(i.verificacao.texto) + '</td></tr>').join('') + '</tbody></table></div></div></details>' : ''; };
  return '<section class="bloco"><h2>Conferência dos dados</h2><p class="desc">Cada indicador foi comparado com a fonte oficial (IBGE, INEP, DATASUS/TabNet, SDS-PE, INPE, AdaptaBrasil, IDSC-BR) ou teve as contas refeitas a partir dos números de origem. Onde havia diferença, vale a fonte oficial. Conferência feita em ' + dataBR(c.feita_em) + '.</p>'
    + '<div class="contas">' + conta(n.corrigido || 0, 'corrigidos', 'var(--ocre)') + conta((n.conferido || 0) + (n.oficial || 0), 'conferidos ou oficiais', 'var(--agua)') + conta(n['conferido internamente'] || 0, 'com as contas refeitas', 'var(--anil)') + (n.divergente ? conta(n.divergente, 'divergem da fonte', 'var(--telha)') : '') + conta(n.nao_conferido || 0, 'ainda não conferidos', 'var(--line-strong)') + '</div>'
    + '<div class="lista">' + ordem.map(grupo).join('') + '</div>'
    + (ST.d.retirados.length ? '<h3>Retirados</h3><ul class="small">' + ST.d.retirados.map(r => '<li>' + esc(r.texto) + '</li>').join('') + '</ul>' : '') + '</section>'
    + '<section class="bloco"><h2>Plano popular e cartografia social</h2><p class="desc">As linhas das tabelas dos planos de Tabira e de Solidão foram extraídas do PDF e conferidas palavra por palavra com o documento.</p><div class="tab-wrap"><table><thead><tr><th>Cidade</th><th class="n">Linhas de estratégia</th><th class="n">Campos conferidos</th><th class="n">Palavras encontradas no PDF</th><th>Observação</th></tr></thead><tbody>'
    + (c.agora || []).map(a => '<tr><td>' + esc(a.cidade) + '</td><td class="n">' + a.linhas + '</td><td class="n">' + (a.campos || '—') + '</td><td class="n">' + (a.cobertura != null ? fmtN(a.cobertura, 1) + '%' : '—') + '</td><td class="small">' + (a.sem_nota ? a.sem_nota + ' linha sem nota de importância no próprio documento' : '') + '</td></tr>').join('') + '</tbody></table></div>'
    + '<p class="small muted">Uma versão anterior desta sala juntava linhas iguais de fatores diferentes e mostrava menos ações (75 em Tabira e 59 em Solidão). Corrigido.</p></section>'
    + '<section class="bloco"><h2>Mapa e cadastros</h2><ul class="prosa small">'
    + '<li>Limites dos municípios: malha oficial atual do IBGE.</li>'
    + '<li>Setores censitários: a soma dos moradores de cada município ' + (c.setores_soma_ok ? 'bate exatamente' : 'não bate') + ' com a população do Censo 2022.</li>'
    + '<li>Equipamentos públicos: ' + (c.equipamentos_aprox || 0) + ' de ' + ST.d.equipamentos.length + ' têm o ponto do cadastro fora do próprio município (localização aproximada, avisada no mapa).</li></ul></section>';
}
function subExportar() {
  return '<section class="bloco"><h2>Exportar relatório</h2><p class="desc">Leve os dados de ' + esc(nomeRecorte()) + ' para uma reunião, um conselho ou um ofício.</p><div class="botoes"><button class="btn primario" data-act="imprimir">Imprimir ou salvar em PDF</button><button class="btn" data-act="csv-todos">Indicadores (CSV)</button>'
    + (territoriosRecorte().length ? '<button class="btn" data-act="csv-plano">Ações do plano popular (CSV)</button>' : '') + '<button class="btn" data-act="csv-eq">Equipamentos públicos (CSV)</button><a class="btn" href="territorio/pajeu.json" download>Todos os dados (JSON)</a></div>'
    + '<p class="small muted">A impressão leva a aba aberta. Para um relatório completo, abra o Painel e imprima.</p></section>';
}

/* ---------------------------------------------------------------- mapa: peças em SVG (miniaturas e símbolos) */
let PROJ = null;
function projecao() {
  if (PROJ) return PROJ;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  ST.d.municipios.forEach(m => m.geom.forEach(a => a.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); })));
  const k = Math.cos((y0 + y1) / 2 * Math.PI / 180), W = 1000, esc_ = W / ((x1 - x0) * k);
  PROJ = { p: (x, y) => [(x - x0) * k * esc_, (y1 - y) * esc_], W, H: (y1 - y0) * esc_ };
  return PROJ;
}
const caminho = g => g.map(a => 'M' + a.map(([x, y]) => projecao().p(x, y).map(v => v.toFixed(1)).join(' ')).join('L') + 'Z').join('');
const SIMB = { saude: 'c', educacao: 'q', assistencia: 'd', cultura: 't', superior: 'e' };
function simbolo(tipo, x, y, r) {
  if (tipo === 'q') return '<rect x="' + (x - r) + '" y="' + (y - r) + '" width="' + 2 * r + '" height="' + 2 * r + '"';
  if (tipo === 'd') return '<path d="M' + x + ' ' + (y - r * 1.3) + 'L' + (x + r * 1.3) + ' ' + y + 'L' + x + ' ' + (y + r * 1.3) + 'L' + (x - r * 1.3) + ' ' + y + 'Z"';
  if (tipo === 't') return '<path d="M' + x + ' ' + (y - r * 1.3) + 'L' + (x + r * 1.2) + ' ' + (y + r) + 'L' + (x - r * 1.2) + ' ' + (y + r) + 'Z"';
  if (tipo === 'e') return '<path d="M' + (x - r) + ' ' + (y - r) + 'L' + (x + r) + ' ' + (y + r) + 'M' + (x + r) + ' ' + (y - r) + 'L' + (x - r) + ' ' + (y + r) + '" stroke-width="3" style="stroke:var(--k)"';
  return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"';
}
const iconeLeg = (cat) => { const t = SIMB[cat]; return '<svg class="forma" viewBox="0 0 14 14" aria-hidden="true" style="--k:var(--k-' + cat + ')">' + simbolo(t, 7, 7, 5) + ' fill="var(--k-' + cat + ')"/></svg>'; };

/* ---------------------------------------------------------------- classes e paletas */
// Paletas sequenciais e divergentes do ColorBrewer (Cynthia Brewer, licença Apache 2.0); bivariada de Joshua Stevens.
const PALETAS = {
  anil: ['Anil', ['#E7ECF8', '#BFCBEE', '#8EA3DE', '#5C78C8', '#23409A', '#142A6B']],
  rosa: ['Rosa', ['#FDE0DD', '#FCC5C0', '#FA9FB5', '#F768A1', '#DD3497', '#AE017E', '#7A0177']],
  roxo: ['Roxo', ['#EFEDF5', '#DADAEB', '#BCBDDC', '#9E9AC8', '#807DBA', '#6A51A3', '#54278F']],
  verde: ['Verde', ['#E5F5E0', '#C7E9C0', '#A1D99B', '#74C476', '#41AB5D', '#238B45', '#006D2C']],
  terra: ['Terra', ['#FFF7BC', '#FEE391', '#FEC44F', '#FE9929', '#EC7014', '#CC4C02', '#993404']],
  risco: ['Amarelo a vermelho', ['#FFEDA0', '#FED976', '#FEB24C', '#FD8D3C', '#FC4E2A', '#E31A1C', '#B10026']] };
const DIV5 = { bom: ['#B2182B', '#F4A582', '#F2F2F2', '#92C5DE', '#2166AC'], neutro: ['#B35806', '#FDB863', '#F2F2F2', '#B2ABD2', '#542788'] };
const BIV = ['#E8E8E8', '#E4ACAC', '#C85A5A', '#B0D5DF', '#AD9EA5', '#985356', '#64ACBE', '#627F8C', '#574249'];
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgbHex = c => '#' + c.map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
function rampa(cores, n) {
  if (n <= 1) return [cores[cores.length - 1]];
  const out = [];
  for (let i = 0; i < n; i++) { const t = i * (cores.length - 1) / (n - 1), a = Math.floor(t), b = Math.min(cores.length - 1, a + 1), f = t - a, A = hexRgb(cores[a]), B = hexRgb(cores[b]); out.push(rgbHex(A.map((x, k) => x + (B[k] - x) * f))); }
  return out;
}
function quebras(vals, n) {
  const v = vals.filter(x => x != null && !isNaN(x)).sort((a, b) => a - b);
  if (!v.length) return [];
  const q = []; for (let i = 1; i < n; i++) q.push(v[Math.min(v.length - 1, Math.floor(i * v.length / n))]);
  return [...new Set(q)].filter(x => x > v[0]);
}
function iguais(vals, n) {
  const v = vals.filter(x => x != null && !isNaN(x)); if (!v.length) return [];
  const a = Math.min(...v), b = Math.max(...v); if (a === b) return [];
  const q = []; for (let i = 1; i < n; i++) q.push(a + (b - a) * i / n); return q;
}
// quebras naturais de Jenks (Fisher): minimiza a variação dentro de cada classe
function jenks(vals, n) {
  const v = vals.filter(x => x != null && !isNaN(x)).sort((a, b) => a - b), N = v.length;
  if (!N) return [];
  if ([...new Set(v)].length <= n) return [...new Set(v)].slice(1);
  const m1 = [], m2 = [];
  for (let i = 0; i <= N; i++) { m1.push(new Array(n + 1).fill(0)); m2.push(new Array(n + 1).fill(0)); }
  for (let j = 1; j <= n; j++) { m1[1][j] = 1; for (let i = 2; i <= N; i++) m2[i][j] = Infinity; }
  for (let l = 2; l <= N; l++) {
    let s1 = 0, s2 = 0, w = 0, vv = 0;
    for (let m = 1; m <= l; m++) {
      const i3 = l - m + 1, x = v[i3 - 1]; s2 += x * x; s1 += x; w++; vv = s2 - s1 * s1 / w;
      const i4 = i3 - 1;
      if (i4) for (let j = 2; j <= n; j++) if (m2[l][j] >= vv + m2[i4][j - 1]) { m1[l][j] = i3; m2[l][j] = vv + m2[i4][j - 1]; }
    }
    m1[l][1] = 1; m2[l][1] = vv;
  }
  const br = []; let k = N;
  for (let j = n; j >= 2; j--) { const ini = m1[k][j] - 1; br.unshift(v[ini]); k = ini; }
  return [...new Set(br)];
}
const classeDe = (v, br) => { if (v == null || isNaN(v)) return -1; let i = 0; while (i < br.length && v >= br[i]) i++; return i; };
const escuro = () => window.TEMA ? TEMA.escuro() : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
const TINTA = () => escuro() ? { contorno: '#12151B', destaque: '#E9ECF1', sem: '#2E3440', neutro: '#2A303B', texto: '#E9ECF1', fundo: '#1A1E26' } : { contorno: '#FFFFFF', destaque: '#1F2328', sem: '#DADEE4', neutro: '#E4E7EC', texto: '#1F2328', fundo: '#FFFFFF' };

/* ---------------------------------------------------------------- estúdio de mapas (Leaflet + mapas de fundo abertos) */
const FUNDOS = {
  osm: ['OpenStreetMap', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">colaboradores do OpenStreetMap</a>', 19],
  topo: ['Relevo (OpenTopoMap)', 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', 'Mapa: &copy; <a href="https://opentopomap.org" target="_blank" rel="noopener">OpenTopoMap</a> (CC-BY-SA); dados: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>', 17],
  nenhum: ['Sem mapa de fundo'] };
const TIPOS = {
  coro: ['Cores por faixa', 'Cada município pintado pela faixa do valor.'],
  simb: ['Círculos proporcionais', 'O tamanho do círculo mostra o valor. Bom para contagens (pessoas, casos, cabeças de gado).'],
  dif: ['Acima ou abaixo de Pernambuco', 'Compara cada município com o valor de Pernambuco: azul é melhor, vermelho é pior.'],
  biv: ['Dois indicadores juntos', 'Cruza dois indicadores: a cor mostra onde os dois são altos, os dois baixos, ou só um deles.'],
  lado: ['Lado a lado', 'Dois mapas que andam juntos: dois indicadores, ou o mesmo índice do AdaptaBrasil no presente e no futuro.'] };
const CLASSIF = { quantis: 'Quantis (mesmo número de municípios por faixa)', iguais: 'Intervalos iguais', jenks: 'Quebras naturais (Jenks)', fonte: 'Faixas da fonte (AdaptaBrasil)' };
let LFP = null;
function carregarLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (LFP) return LFP;
  LFP = new Promise((ok, falha) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet/leaflet.css'; document.head.insertBefore(css, document.head.querySelector('style'));
    const s = document.createElement('script'); s.src = 'vendor/leaflet/leaflet.js'; s.onload = () => ok(window.L); s.onerror = () => { LFP = null; falha(new Error('leaflet')); }; document.head.appendChild(s);
  });
  return LFP;
}
async function carregarAdapta() {
  if (ST.ad || ST.adCarregando) return;
  ST.adCarregando = true;
  try { const r = await fetch('territorio/pajeu-adapta.json'); if (!r.ok) throw new Error(r.status); ST.ad = await r.json(); ST.ad.no = {}; ST.ad.arvore.forEach(n => { ST.ad.no[n.id] = n; }); }
  catch (e) { aviso('Não foi possível carregar os dados do AdaptaBrasil agora.'); }
  ST.adCarregando = false; render();
}
const perNome = p => { const [a, c] = String(p || '').split('|'); return c ? a + ', cenário ' + (c === '49' ? 'otimista' : 'pessimista') : 'presente (' + a + ')'; };
const perPresente = n => (n.cenarios || []).find(c => c.endsWith('|')) || (n.cenarios || [])[0];
function camadaInd(slug) {
  const i = IND[slug] || IND.ips;
  return { ind: i, vals: ST.d.valores[i.slug] || {}, ref: (ST.d.referencias[i.slug] || {}).PE, titulo: i.curto, sub: i.unidade + ', ' + i.ano, fonte: i.fonte, paleta: i.tema === 'mulher' ? 'rosa' : i.tema === 'adapta' ? 'risco' : 'anil' };
}
function camadaAdapta(id, per) {
  const n = ST.ad && ST.ad.no[id]; if (!n) return null;
  per = (n.cenarios || []).includes(per) ? per : perPresente(n);
  const pe = ST.ad.pe[id + '|' + per];
  return { ind: { slug: 'ad' + id, curto: n.nome, nome: n.titulo, unidade: 'índice de 0 a 1', origem: 'adapta', sentido: n.pessimista === 1 ? -1 : 1, agregacao: 'intensivo' },
    vals: (ST.ad.dados[id] || {})[per] || {}, rot: (ST.ad.classes[id] || {})[per] || {}, ref: pe ? pe[0] : null, titulo: n.nome, sub: perNome(per) + ' · ' + (ST.ad.setores[n.setor] || 'AdaptaBrasil'),
    fonte: 'AdaptaBrasil MCTI', leg: n.legenda && n.legenda.length ? n.legenda : null, paleta: 'risco', per, adapta: n };
}
const SETVAR = { rm: ['Renda média do responsável', 'R$'], rmd: ['Renda mediana do responsável', 'R$'], pop: ['Moradores', 'pessoas'], dom: ['Domicílios', 'domicílios'], dens: ['Moradores por domicílio', 'pessoas por domicílio'] };
function camadaSetor(campo) {
  const ind = { slug: 'set_' + campo, curto: SETVAR[campo][0], unidade: SETVAR[campo][1], agregacao: /pop|dom/.test(campo) ? 'extensivo' : 'intensivo', sentido: 0 };
  return { setor: true, ind, campo, titulo: SETVAR[campo][0] + ' por setor censitário', sub: 'IBGE, Censo 2022', fonte: 'IBGE, Censo 2022 (agregados por setor)', paleta: 'terra' };
}
function camadaPara(k) {
  const mp = ST.mp;
  if (mp.fonte === 'setor') return ST.set ? camadaSetor(mp.setVar) : null;
  if (mp.fonte === 'adapta') { if (!ST.ad) { carregarAdapta(); return null; } return camadaAdapta(mp.ad, k === 2 && mp.tipo === 'lado' ? mp.adPer2 : mp.adPer); }
  return camadaInd(k === 2 && mp.tipo === 'lado' ? mp.ind2 : mp.ind);
}
const valSetor = (s, campo) => campo === 'dens' ? (s.pop && s.dom ? s.pop / s.dom : null) : s[campo];
function cores(cam, n) {
  const p = ST.mp.paleta === 'auto' ? cam.paleta : ST.mp.paleta;
  let c = p === 'fonte' && cam.leg ? cam.leg.map(l => l[1]) : rampa(PALETAS[p] ? PALETAS[p][1] : PALETAS.anil[1], n);
  if (ST.mp.inv) c = c.slice().reverse();
  return c;
}
function classificar(cam, vals) {
  const mp = ST.mp;
  if ((mp.classif === 'fonte' || (mp.paleta === 'fonte')) && cam.leg) {
    const br = cam.leg.slice(1).map(l => l[2]);
    return { br, cores: cores(cam, cam.leg.length), rot: cam.leg.map(l => l[0] + ' (' + fmtN(l[2], 2) + ' a ' + fmtN(l[3], 2) + ')') };
  }
  const n = Math.max(3, Math.min(7, mp.n || 5));
  const br = mp.classif === 'iguais' ? iguais(vals, n) : mp.classif === 'jenks' ? jenks(vals, n) : quebras(vals, n);
  const f = v => fmt(cam.ind, v);
  const rot = [0, ...br].map((v, i) => i === 0 ? (br.length ? 'abaixo de ' + f(br[0]) : 'todos os valores') : i === br.length ? f(v) + ' ou mais' : f(v) + ' a ' + f(br[i]));
  return { br, cores: cores(cam, br.length + 1), rot };
}
const MP = {};
window.salaMapas = MP; // só leitura, para testes e depuração
function lugar(m) { return [m.centro[1], m.centro[0]]; }
const ll = g => g.map(a => [a.map(([x, y]) => [y, x])]);
function montarEstudio() {
  const slots = [$('#mapa-slot'), $('#mapa-slot2')].filter(Boolean);
  if (!slots.length) return;
  if (!window.L) {
    carregarLeaflet().then(() => { if ($('#mapa-slot')) montarEstudio(); })
      .catch(() => { const s = $('#mapa-slot'); if (s) s.innerHTML = '<p class="aviso" style="margin:12px">Não foi possível abrir o mapa agora. A tabela abaixo tem os mesmos números.</p>'; });
    return;
  }
  slots.forEach((slot, i) => {
    const k = i + 1;
    if (!MP[k]) {
      const el = document.createElement('div'); el.className = 'lf'; slot.appendChild(el);
      const m = L.map(el, { zoomSnap: 0.25, zoomDelta: 1, attributionControl: true, minZoom: 6, maxZoom: 17, wheelPxPerZoomLevel: 120 });
      m.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
      m.attributionControl.addAttribution('Limites e setores: IBGE');
      MP[k] = { m, el };
      botoesMapa(m);
      m.on('move', () => { const o = MP[k === 1 ? 2 : 1]; if (ST.mp.tipo !== 'lado' || !o || MP.sinc) return; MP.sinc = true; o.m.setView(m.getCenter(), m.getZoom(), { animate: false }); MP.sinc = false; });
    } else slot.appendChild(MP[k].el);
    MP[k].m.invalidateSize(false);
    desenhar(MP[k].m, k);
  });
  const chave = ST.recorte + '|' + ST.mp.tudo + '|' + slots.length + '|' + !!ST.mp.max;
  if (MP.enq !== chave) { MP.enq = chave; enquadrar(); setTimeout(enquadrar, 120); } // de novo depois que a página assenta (barra de rolagem, fontes)
  atualizarBotoesMapa();
}
// enquadra o recorte (ou o Pajeú inteiro) em todos os mapas abertos
function enquadrar() {
  const ms = ST.mp.tudo || ST.recorte === 'pajeu' ? ST.d.municipios : codsRecorte().map(c => MUN[c]);
  const b = L.latLngBounds(ms.flatMap(m => m.geom.flatMap(a => a.map(([x, y]) => [y, x]))));
  [1, 2].forEach(k => { if (MP[k] && document.body.contains(MP[k].el)) { MP[k].m.invalidateSize(false); MP[k].m.fitBounds(b, { padding: [16, 16], animate: false }); } });
}
/* mapa maximizado: ocupa a tela toda (e entra em tela cheia, quando o navegador deixa).
   O estado fica em ST.mp.max, então sobrevive ao redesenho da página. */
const IC_MAX = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const IC_MIN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
const IC_ENQ = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>';
function botoesMapa(m) {
  const c = L.control({ position: 'topleft' });
  c.onAdd = () => {
    const d = L.DomUtil.create('div', 'leaflet-bar lf-botoes');
    d.innerHTML = '<a href="#" role="button" class="lf-max"></a><a href="#" role="button" class="lf-enq" title="Enquadrar o recorte" aria-label="Enquadrar o recorte">' + IC_ENQ + '</a>';
    L.DomEvent.disableClickPropagation(d);
    d.querySelector('.lf-max').addEventListener('click', e => { e.preventDefault(); maximizarMapa(!ST.mp.max); });
    d.querySelector('.lf-enq').addEventListener('click', e => { e.preventDefault(); enquadrar(); });
    return d;
  };
  c.addTo(m);
}
function atualizarBotoesMapa() {
  document.querySelectorAll('.lf-max').forEach(a => { a.innerHTML = ST.mp.max ? IC_MIN : IC_MAX; const t = ST.mp.max ? 'Sair da tela cheia (Esc)' : 'Maximizar o mapa'; a.title = t; a.setAttribute('aria-label', t); a.setAttribute('aria-pressed', String(!!ST.mp.max)); });
  document.documentElement.classList.toggle('mapa-max', !!ST.mp.max);
}
function maximizarMapa(sim) {
  ST.mp.max = !!sim;
  const fs = document.fullscreenElement || document.webkitFullscreenElement;
  try {
    if (sim && !fs) { const r = document.documentElement; (r.requestFullscreen || r.webkitRequestFullscreen || (() => {})).call(r); }
    if (!sim && fs) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } catch (e) { /* sem tela cheia do navegador: o mapa ocupa a janela mesmo assim */ }
  render();
  setTimeout(() => { [1, 2].forEach(k => MP[k] && MP[k].m.invalidateSize(false)); }, 150);
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && ST.mp.max) maximizarMapa(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ST.mp.max) maximizarMapa(false); });
function desenhar(m, k) {
  const mp = ST.mp, cs = codsRecorte(), T = TINTA();
  (m._cam || []).forEach(l => m.removeLayer(l)); m._cam = [];
  if (m._leg) { m.removeControl(m._leg); m._leg = null; }
  if (m._fundoK !== mp.fundo) {
    if (m._fundo) m.removeLayer(m._fundo);
    const F = FUNDOS[mp.fundo];
    m._fundo = F && F[1] ? L.tileLayer(F[1], { attribution: F[2], maxZoom: F[3], crossOrigin: 'anonymous', referrerPolicy: 'strict-origin-when-cross-origin', subdomains: 'abc' }).addTo(m) : null;
    m._fundoK = mp.fundo;
  }
  if (m._fundo) m._fundo.setOpacity(mp.fundo === 'nenhum' ? 0 : 1);
  const add = l => { l.addTo(m); m._cam.push(l); return l; };
  const cam = camadaPara(k);
  const info = { titulo: cam ? cam.titulo : 'Carregando…', sub: cam ? cam.sub : '', itens: [], fonte: cam ? cam.fonte : '', tipo: mp.tipo };
  const opac = Math.max(0.15, Math.min(1, mp.opac));
  const munStyle = (c, sel) => ({ color: sel ? T.destaque : T.contorno, weight: sel ? 3 : 1.2, fillColor: c, fillOpacity: opac, opacity: 1 });
  const V = cam && !cam.setor ? cam.vals : {};
  const valsMun = ST.d.municipios.map(x => V[x.codigo]).filter(v => v != null);
  const rank = c => { const v = V[c]; if (v == null) return ''; const o = valsMun.slice().sort((a, b) => b - a); return (o.indexOf(v) + 1) + 'º maior de ' + o.length; };
  const dicaMun = (x, extra) => '<b>' + esc(x.nome) + '</b>' + (cam && !cam.setor ? '<br>' + esc(cam.titulo) + ': ' + fmt(cam.ind, V[x.codigo]) + ' ' + esc(cam.ind.unidade) + (cam.rot && cam.rot[x.codigo] ? ' (' + esc(cam.rot[x.codigo]) + ')' : '') : '') + (extra || '');
  const popup = (x, extra) => dicaMun(x, extra) + (cam && !cam.setor ? '<br><span class="muted">' + esc(rank(x.codigo)) + (cam.ref != null ? ' · PE ' + fmt(cam.ind, cam.ref) : '') + '</span>' : '')
    + '<div class="botoes" style="margin-top:8px"><button class="btn sm" data-act="recorte" data-v="' + x.slug + '">Ver só ' + esc(x.nome) + '</button></div>';
  const poligono = (x, cor, extra) => add(L.polygon(ll(x.geom), munStyle(cor, cs.includes(x.codigo)))).bindTooltip(dicaMun(x, extra), { sticky: true }).on('click', e => L.popup().setLatLng(e.latlng).setContent(popup(x, extra)).openOn(m));
  let tipo = mp.tipo === 'lado' ? 'coro' : mp.tipo;
  if (!cam) {
    ST.d.municipios.forEach(x => poligono(x, T.sem));
  } else if (cam.setor) {
    const ss = ST.set.setores.filter(s => ST.recorte === 'pajeu' || cs.includes(s.m));
    const vals = ss.map(s => valSetor(s, cam.campo));
    const cl = classificar(cam, vals);
    const rend = L.canvas({ padding: 0.3 });
    ss.forEach(s => { const v = valSetor(s, cam.campo), c = classeDe(v, cl.br);
      add(L.polygon(ll(s.g), { renderer: rend, color: T.contorno, weight: 0.6, fillColor: c < 0 ? T.sem : cl.cores[c], fillOpacity: opac }))
        .bindTooltip('<b>Setor ' + esc(s.c) + '</b> (' + (s.s === 'U' ? 'urbano' : 'rural') + ')<br>' + esc(cam.ind.curto) + ': ' + (v == null ? '—' : (cam.ind.unidade === 'R$' ? 'R$ ' : '') + fmtN(v, cam.campo === 'dens' ? 1 : 0)) + '<br>' + fmtN(s.pop) + ' moradores · ' + fmtN(s.dom) + ' domicílios', { sticky: true }); });
    ST.d.municipios.forEach(x => add(L.polygon(ll(x.geom), { color: cs.includes(x.codigo) ? T.destaque : T.contorno, weight: cs.includes(x.codigo) ? 2.6 : 1, fill: false, interactive: false })));
    info.itens = cl.cores.map((c, i) => [c, cl.rot[i]]);
    info.fonte = 'IBGE, Censo 2022'; tipo = 'set';
  } else if (tipo === 'coro') {
    // lado a lado com o mesmo índice em dois períodos: as faixas são as mesmas nos dois mapas, para comparar
    let base = valsMun;
    if (mp.tipo === 'lado' && mp.fonte === 'adapta') { const o = camadaAdapta(mp.ad, k === 2 ? mp.adPer : mp.adPer2); if (o) base = valsMun.concat(ST.d.municipios.map(x => o.vals[x.codigo]).filter(v => v != null)); }
    const cl = classificar(cam, base);
    const nCl = cl.cores.map(() => 0);
    ST.d.municipios.forEach(x => { const c = classeDe(V[x.codigo], cl.br); if (c >= 0) nCl[c]++; poligono(x, c < 0 ? T.sem : cl.cores[c]); });
    info.itens = cl.cores.map((c, i) => [c, cl.rot[i] + ' (' + nCl[i] + ')']);
    if (ST.d.municipios.some(x => V[x.codigo] == null)) info.itens.push([T.sem, 'sem dado']);
  } else if (tipo === 'simb') {
    const mx = Math.max(...valsMun.map(Math.abs), 0) || 1, cor = cores(cam, 5)[3];
    ST.d.municipios.forEach(x => poligono(x, T.neutro));
    ST.d.municipios.slice().sort((a, b) => Math.abs(V[b.codigo] || 0) - Math.abs(V[a.codigo] || 0)).forEach(x => { const v = V[x.codigo]; if (v == null) return;
      add(L.circleMarker(lugar(x), { radius: Math.max(2, 30 * Math.sqrt(Math.abs(v) / mx)), color: T.contorno, weight: 2, fillColor: v < 0 ? DIV5.bom[0] : cor, fillOpacity: 0.85 })).bindTooltip(dicaMun(x), { sticky: true }).on('click', e => L.popup().setLatLng(e.latlng).setContent(popup(x)).openOn(m)); });
    info.circ = { cor, mx, f: v => fmt(cam.ind, v) };
  } else if (tipo === 'dif') {
    let ref = cam.ref, refNome = 'Pernambuco';
    if (ref == null) { ref = valsMun.reduce((a, v) => a + v, 0) / (valsMun.length || 1); refNome = 'média do Pajeú'; }
    const d = ST.d.municipios.map(x => V[x.codigo] == null ? null : V[x.codigo] - ref), mx = Math.max(...d.filter(v => v != null).map(Math.abs), 0) || 1;
    const br = [-0.6 * mx, -0.2 * mx, 0.2 * mx, 0.6 * mx], s = cam.ind.sentido;
    const pal = s === 1 ? DIV5.bom : s === -1 ? DIV5.bom.slice().reverse() : DIV5.neutro;
    const ROT = ['muito abaixo', 'abaixo', 'perto', 'acima', 'muito acima'];
    ST.d.municipios.forEach((x, i) => { const c = classeDe(d[i], br); poligono(x, c < 0 ? T.sem : pal[c], d[i] == null ? '' : '<br>Diferença para ' + refNome + ': ' + (d[i] > 0 ? '+' : '') + fmt(cam.ind, d[i])); });
    info.itens = pal.map((c, i) => [c, ROT[i] + (i === 2 ? ' de ' + refNome : '') + (i === 0 ? ' (' + fmt(cam.ind, -mx) + ')' : i === 4 ? ' (+' + fmt(cam.ind, mx) + ')' : '')]).reverse();
    info.sub += ' · ' + refNome + ': ' + fmt(cam.ind, ref) + (s ? (s === 1 ? ' · maior é melhor' : ' · maior é pior') : '');
  } else if (tipo === 'biv') {
    const c2 = camadaInd(mp.ind2), V2 = c2.vals;
    const b1 = quebras(valsMun, 3), b2 = quebras(ST.d.municipios.map(x => V2[x.codigo]), 3);
    ST.d.municipios.forEach(x => { const a = classeDe(V[x.codigo], b1), b = classeDe(V2[x.codigo], b2);
      poligono(x, a < 0 || b < 0 ? T.sem : BIV[Math.min(2, b) * 3 + Math.min(2, a)], '<br>' + esc(c2.titulo) + ': ' + fmt(c2.ind, V2[x.codigo]) + ' ' + esc(c2.ind.unidade)); });
    info.biv = { x: cam.titulo, y: c2.titulo }; info.sub = 'cada indicador dividido em 3 faixas com o mesmo número de municípios';
    info.fonte = cam.fonte + (c2.fonte !== cam.fonte ? '; ' + c2.fonte : '');
  }
  // setores por cima (só contorno), quando pedidos e o tema não é o próprio setor
  if (mp.setores && mp.fonte !== 'setor') {
    if (!ST.set) { if (!ST.setCarregando) carregarSetores(); }
    else { const rend = L.canvas({ padding: 0.3 }); ST.set.setores.filter(s => ST.recorte === 'pajeu' || cs.includes(s.m)).forEach(s => add(L.polygon(ll(s.g), { renderer: rend, color: T.destaque, weight: 0.5, opacity: 0.55, fill: false, interactive: false }))); }
  }
  // rótulos
  if (mp.rot !== 'nenhum' && !(cam && cam.setor && mp.rot === 'valores')) ST.d.municipios.forEach(x => {
    const txt = mp.rot === 'valores' && cam && !cam.setor ? (V[x.codigo] == null ? '' : fmt(cam.ind, V[x.codigo])) : x.nome;
    if (!txt) return;
    const lay = add(L.marker(lugar(x), { icon: L.divIcon({ className: 'lf-rot' + (x.destaque ? ' dest' : ''), html: '<span>' + esc(txt) + '</span>', iconSize: null }), interactive: false, keyboard: false }));
    lay._rot = { txt, dest: x.destaque };
  });
  // equipamentos públicos
  ST.d.equipamentos.filter(e => ST.camadas[e.cat] && (ST.recorte === 'pajeu' || cs.includes(e.mun))).forEach(e => {
    const lay = add(L.marker([e.y, e.x], { icon: L.divIcon({ className: 'lf-eq', html: '<svg viewBox="0 0 16 16" width="16" height="16" style="--k:var(--k-' + e.cat + ')">' + simbolo(SIMB[e.cat], 8, 8, 5) + ' style="fill:var(--k-' + e.cat + ');stroke:' + T.contorno + ';stroke-width:1.5"/></svg>', iconSize: [16, 16], iconAnchor: [8, 8] }), keyboard: false }))
      .bindTooltip(esc(e.nome) + '<br>' + esc(e.ofertas.join(', ')) + (e.end ? '<br>' + esc(e.end) : '') + (e.tel ? '<br>' + esc(e.tel) : '') + (e.aprox ? '<br><i>localização aproximada</i>' : ''), { direction: 'top' });
    lay._eq = e.cat;
  });
  // legenda
  m._info = info;
  const leg = L.control({ position: 'bottomright' });
  leg.onAdd = () => { const d = L.DomUtil.create('div', 'lf-leg'); d.innerHTML = legendaHtml(info); L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d); return d; };
  leg.addTo(m); m._leg = leg;
}
function legendaHtml(info) {
  let h = '<b>' + esc(info.titulo) + '</b>' + (info.sub ? '<span class="sub">' + esc(info.sub) + '</span>' : '');
  if (info.biv) {
    h += '<div class="bivleg"><div class="biv">' + [2, 1, 0].map(r => [0, 1, 2].map(c => '<i style="background:' + BIV[r * 3 + c] + '"></i>').join('')).join('') + '</div><div class="small">→ mais ' + esc(info.biv.x) + '<br>↑ mais ' + esc(info.biv.y) + '</div></div>';
  } else if (info.circ) {
    h += '<div class="it"><svg width="64" height="40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="' + info.circ.cor + '" fill-opacity=".85"/><circle cx="50" cy="31" r="6" fill="' + info.circ.cor + '" fill-opacity=".85"/></svg><span>maior círculo: ' + esc(info.circ.f(info.circ.mx)) + '</span></div>';
  } else h += info.itens.map(i => '<div class="it"><i style="background:' + i[0] + '"></i>' + esc(i[1]) + '</div>').join('');
  return h + (info.fonte ? '<span class="sub">Fonte: ' + esc(info.fonte) + '</span>' : '');
}
/* ---------------------------------------------------------------- baixar o mapa: PNG (com o mapa de fundo), SVG e GeoJSON */
function aneis(x) { return x && x.length && x[0] && x[0].lat != null ? [x] : (x || []).flatMap(aneis); }
function geometriaMapa(m) {
  const P = p => m.latLngToContainerPoint(p), out = [];
  (m._cam || []).forEach(l => {
    if (l instanceof L.Polygon) out.push({ t: 'p', aneis: aneis(l.getLatLngs()).map(a => a.map(P)), o: l.options });
    else if (l instanceof L.CircleMarker) out.push({ t: 'c', p: P(l.getLatLng()), r: l.getRadius(), o: l.options });
    else if (l._rot) out.push({ t: 'r', p: P(l.getLatLng()), txt: l._rot.txt, dest: l._rot.dest });
    else if (l._eq) out.push({ t: 'e', p: P(l.getLatLng()), cor: getComputedStyle(document.documentElement).getPropertyValue('--k-' + l._eq).trim() || '#555' });
  });
  return out;
}
function nomeArquivo(m) { return 'mapa-' + ST.recorte + '-' + (m._info.titulo || 'pajeu').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50); }
async function baixarPNG(k) {
  const x = MP[k]; if (!x) return;
  const m = x.m, el = x.el, W = el.clientWidth, H = el.clientHeight, S = 2, TOP = 64, BOT = 40, T = TINTA();
  const cv = document.createElement('canvas'); cv.width = W * S; cv.height = (H + TOP + BOT) * S;
  const c = cv.getContext('2d'); c.scale(S, S);
  c.fillStyle = T.fundo; c.fillRect(0, 0, W, H + TOP + BOT);
  c.save(); c.translate(0, TOP); c.beginPath(); c.rect(0, 0, W, H); c.clip();
  const r0 = el.getBoundingClientRect();
  let comFundo = false;
  if (m._fundo && ST.mp.fundo !== 'nenhum') {
    for (const img of el.querySelectorAll('.leaflet-tile-pane img.leaflet-tile-loaded')) { const r = img.getBoundingClientRect(); try { c.drawImage(img, r.left - r0.left, r.top - r0.top, r.width, r.height); comFundo = true; } catch (e) {} }
  }
  geometriaMapa(m).forEach(g => {
    if (g.t === 'p') { c.beginPath(); g.aneis.forEach(a => a.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath();
      if (g.o.fill !== false) { c.globalAlpha = g.o.fillOpacity; c.fillStyle = g.o.fillColor; c.fill(); }
      c.globalAlpha = g.o.opacity == null ? 1 : g.o.opacity; c.strokeStyle = g.o.color; c.lineWidth = g.o.weight; c.lineJoin = 'round'; c.stroke(); c.globalAlpha = 1; }
    else if (g.t === 'c') { c.beginPath(); c.arc(g.p.x, g.p.y, g.r, 0, 2 * Math.PI); c.globalAlpha = g.o.fillOpacity; c.fillStyle = g.o.fillColor; c.fill(); c.globalAlpha = 1; c.strokeStyle = g.o.color; c.lineWidth = g.o.weight; c.stroke(); }
    else if (g.t === 'e') { c.beginPath(); c.arc(g.p.x, g.p.y, 4.5, 0, 2 * Math.PI); c.fillStyle = g.cor; c.fill(); c.strokeStyle = T.contorno; c.lineWidth = 1.5; c.stroke(); }
    else if (g.t === 'r') { c.font = (g.dest ? '800 14px ' : '700 12px ') + 'Atkinson Hyperlegible, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = T.fundo; c.lineJoin = 'round'; c.strokeText(g.txt, g.p.x, g.p.y); c.fillStyle = T.texto; c.fillText(g.txt, g.p.x, g.p.y); }
  });
  c.restore();
  const info = m._info; c.fillStyle = T.texto; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.font = '800 20px Archivo, sans-serif'; c.fillText(info.titulo + ' · ' + nomeRecorte(), 14, 28);
  c.font = '400 13px Atkinson Hyperlegible, sans-serif'; c.fillText(info.sub || '', 14, 50);
  // legenda no canto
  const itens = info.biv ? [] : info.itens, lw = 250, lh = 18 * itens.length + (info.biv ? 70 : info.circ ? 40 : 10);
  if (itens.length || info.biv || info.circ) {
    const lx = W - lw - 10, ly = TOP + H - lh - 10;
    c.globalAlpha = .92; c.fillStyle = T.fundo; c.fillRect(lx, ly, lw, lh); c.globalAlpha = 1;
    itens.forEach((it, i) => { c.fillStyle = it[0]; c.fillRect(lx + 8, ly + 8 + i * 18, 18, 12); c.fillStyle = T.texto; c.font = '400 12px Atkinson Hyperlegible, sans-serif'; c.fillText(it[1].slice(0, 40), lx + 32, ly + 18 + i * 18); });
    if (info.biv) { [2, 1, 0].forEach((r, ri) => [0, 1, 2].forEach(cc => { c.fillStyle = BIV[r * 3 + cc]; c.fillRect(lx + 8 + cc * 18, ly + 8 + ri * 18, 16, 16); })); c.fillStyle = T.texto; c.font = '400 12px Atkinson Hyperlegible, sans-serif'; c.fillText('→ mais ' + info.biv.x.slice(0, 26), lx + 70, ly + 22); c.fillText('↑ mais ' + info.biv.y.slice(0, 26), lx + 70, ly + 42); }
    if (info.circ) { c.fillStyle = T.texto; c.font = '400 12px Atkinson Hyperlegible, sans-serif'; c.fillText('Maior círculo: ' + info.circ.f(info.circ.mx), lx + 8, ly + 24); }
  }
  c.font = '400 11.5px Atkinson Hyperlegible, sans-serif'; c.fillStyle = T.texto;
  c.fillText(('Fonte: ' + (info.fonte || '') + '. Limites: IBGE.' + (comFundo ? ' Mapa de fundo: ' + (ST.mp.fundo === 'topo' ? 'OpenTopoMap (CC-BY-SA), dados ' : '') + '© colaboradores do OpenStreetMap.' : '')).slice(0, 170), 14, TOP + H + 18);
  c.fillText('Sala de Cooperação Social do Pajeú · Conecta Pajeú Mulher · ' + dataBR(new Date().toISOString().slice(0, 10)), 14, TOP + H + 34);
  const fim = blob => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nomeArquivo(m) + '.png'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  try { cv.toBlob(b => b ? fim(b) : aviso('Não foi possível gerar a imagem.'), 'image/png'); }
  catch (e) { aviso('O mapa de fundo não pôde entrar na imagem. Escolha "Sem mapa de fundo" e baixe de novo.'); }
}
function baixarSVG(k) {
  const x = MP[k]; if (!x) return;
  const m = x.m, W = x.el.clientWidth, H = x.el.clientHeight, TOP = 64, BOT = 40, T = TINTA(), info = m._info;
  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + (H + TOP + BOT) + '" viewBox="0 0 ' + W + ' ' + (H + TOP + BOT) + '" font-family="Atkinson Hyperlegible, sans-serif"><rect width="100%" height="100%" fill="' + T.fundo + '"/>'
    + '<text x="14" y="28" font-size="20" font-weight="800" fill="' + T.texto + '">' + esc(info.titulo + ' · ' + nomeRecorte()) + '</text><text x="14" y="50" font-size="13" fill="' + T.texto + '">' + esc(info.sub || '') + '</text><g transform="translate(0 ' + TOP + ')">';
  geometriaMapa(m).forEach(g => {
    if (g.t === 'p') s += '<path d="' + g.aneis.map(a => 'M' + a.map(p => p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join('L') + 'Z').join('') + '" fill="' + (g.o.fill === false ? 'none' : g.o.fillColor) + '" fill-opacity="' + (g.o.fill === false ? 0 : g.o.fillOpacity) + '" stroke="' + g.o.color + '" stroke-width="' + g.o.weight + '" stroke-opacity="' + (g.o.opacity == null ? 1 : g.o.opacity) + '" stroke-linejoin="round"/>';
    else if (g.t === 'c') s += '<circle cx="' + g.p.x.toFixed(1) + '" cy="' + g.p.y.toFixed(1) + '" r="' + g.r.toFixed(1) + '" fill="' + g.o.fillColor + '" fill-opacity="' + g.o.fillOpacity + '" stroke="' + g.o.color + '" stroke-width="' + g.o.weight + '"/>';
    else if (g.t === 'e') s += '<circle cx="' + g.p.x.toFixed(1) + '" cy="' + g.p.y.toFixed(1) + '" r="4.5" fill="' + g.cor + '" stroke="' + T.contorno + '" stroke-width="1.5"/>';
    else if (g.t === 'r') s += '<text x="' + g.p.x.toFixed(1) + '" y="' + g.p.y.toFixed(1) + '" text-anchor="middle" dominant-baseline="middle" font-size="' + (g.dest ? 14 : 12) + '" font-weight="' + (g.dest ? 800 : 700) + '" fill="' + T.texto + '" stroke="' + T.fundo + '" stroke-width="4" paint-order="stroke" stroke-linejoin="round">' + esc(g.txt) + '</text>';
  });
  s += '</g>';
  const itens = info.biv ? [] : info.itens;
  itens.forEach((it, i) => { s += '<rect x="' + (W - 250) + '" y="' + (TOP + H - 18 * itens.length - 10 + i * 18) + '" width="18" height="12" fill="' + it[0] + '"/><text x="' + (W - 226) + '" y="' + (TOP + H - 18 * itens.length + i * 18) + '" font-size="12" fill="' + T.texto + '">' + esc(it[1]) + '</text>'; });
  s += '<text x="14" y="' + (TOP + H + 18) + '" font-size="11.5" fill="' + T.texto + '">' + esc('Fonte: ' + (info.fonte || '') + '. Limites: IBGE. Sala de Cooperação Social do Pajeú.') + '</text></svg>';
  baixarTexto(nomeArquivo(m) + '.svg', s, 'image/svg+xml');
}
function baixarTexto(nome, txt, tipo) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: tipo })); a.download = nome; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function baixarGeoJSON() {
  const cam = camadaPara(1);
  if (cam && cam.setor) {
    const ss = ST.set.setores.filter(s => ST.recorte === 'pajeu' || codsRecorte().includes(s.m));
    return baixarTexto('setores-' + ST.recorte + '.geojson', JSON.stringify({ type: 'FeatureCollection', features: ss.map(s => ({ type: 'Feature', properties: { setor: s.c, municipio: MUN[s.m].nome, situacao: s.s === 'U' ? 'urbano' : 'rural', moradores: s.pop, domicilios: s.dom, renda_media_responsavel: s.rm, renda_mediana_responsavel: s.rmd }, geometry: { type: 'MultiPolygon', coordinates: s.g.map(a => [a]) } })) }), 'application/geo+json');
  }
  const V = cam ? cam.vals : {};
  baixarTexto(nomeArquivo(MP[1] ? MP[1].m : { _info: { titulo: 'municipios' } }) + '.geojson', JSON.stringify({ type: 'FeatureCollection',
    features: ST.d.municipios.map(x => ({ type: 'Feature', properties: { codigo_ibge: x.codigo, municipio: x.nome, indicador: cam ? cam.titulo : '', valor: V[x.codigo] == null ? null : V[x.codigo], unidade: cam ? cam.ind.unidade : '', periodo: cam ? cam.sub : '', fonte: cam ? cam.fonte : '', referencia_pe: cam ? cam.ref : null },
      geometry: { type: 'MultiPolygon', coordinates: x.geom.map(a => [a]) } })) }), 'application/geo+json');
}

/* ---------------------------------------------------------------- aba Mapa: o estúdio */
function opcoesInd(sel, nome) {
  return '<select class="in" data-mp="' + nome + '" aria-label="Indicador">' + ST.d.temas.map(t => { const l = ST.d.indicadores.filter(i => i.tema === t.chave); return l.length ? '<optgroup label="' + esc(t.nome) + '">' + l.map(i => '<option value="' + i.slug + '"' + (i.slug === sel ? ' selected' : '') + '>' + esc(i.curto) + '</option>').join('') + '</optgroup>' : ''; }).join('') + '</select>';
}
function opcoesAdapta() {
  if (!ST.ad) return '<p class="small muted">Carregando os índices do AdaptaBrasil…</p>';
  const setores = [...new Set(ST.ad.arvore.filter(n => n.cenarios.length && n.setor).map(n => n.setor))];
  const no = ST.ad.no[ST.mp.ad] || ST.ad.no[2];
  const setor = no.setor;
  const filhos = id => ST.ad.arvore.filter(n => n.pai === id);
  const lista = []; const andar = (n, d) => { if (n.setor === setor && n.nivel >= 2 && (n.cenarios.length || filhos(n.id).some(f => f.cenarios.length))) lista.push([n, d]); filhos(n.id).forEach(f => andar(f, d + 1)); };
  ST.ad.arvore.filter(n => n.nivel === 2 && n.setor === setor).forEach(n => andar(n, 0));
  const pers = no.cenarios || [];
  return '<label class="col">Setor<select class="in" data-mp="adSetor">' + setores.map(s => '<option value="' + s + '"' + (s === setor ? ' selected' : '') + '>' + esc(ST.ad.setores[s]) + '</option>').join('') + '</select></label>'
    + '<label class="col">Índice ou indicador<select class="in" data-mp="ad">' + lista.filter(([n]) => n.cenarios.length).map(([n, d]) => '<option value="' + n.id + '"' + (n.id === no.id ? ' selected' : '') + '>' + '  '.repeat(d) + (d ? '· ' : '') + esc(n.nome) + '</option>').join('') + '</select></label>'
    + '<label class="col">Período<select class="in" data-mp="adPer">' + pers.map(p => '<option value="' + p + '"' + (p === (pers.includes(ST.mp.adPer) ? ST.mp.adPer : perPresente(no)) ? ' selected' : '') + '>' + esc(perNome(p)) + '</option>').join('') + '</select></label>'
    + (ST.mp.tipo === 'lado' ? '<label class="col">Mapa da direita<select class="in" data-mp="adPer2">' + pers.map(p => '<option value="' + p + '"' + (p === ST.mp.adPer2 ? ' selected' : '') + '>' + esc(perNome(p)) + '</option>').join('') + '</select></label>' : '')
    + '<p class="small muted">' + esc(no.desc || '') + '</p>';
}
function viewMapa() {
  const mp = ST.mp, cs = codsRecorte();
  if (mp.fonte === 'adapta' && !ST.ad) carregarAdapta();
  if ((mp.fonte === 'setor' || mp.setores) && !ST.set && !ST.setCarregando) carregarSetores();
  const lado = mp.tipo === 'lado';
  const sel = (nome, opts, v) => '<select class="in" data-mp="' + nome + '">' + Object.entries(opts).map(([k, t]) => '<option value="' + k + '"' + (String(v) === k ? ' selected' : '') + '>' + esc(Array.isArray(t) ? t[0] : t) + '</option>').join('') + '</select>';
  const radio = (nome, v, txt) => '<label><input type="radio" name="mp-' + nome + '" data-mp="' + nome + '" value="' + v + '"' + (mp[nome] === v ? ' checked' : '') + '>' + txt + '</label>';
  const atalho = (v, txt) => '<button class="chip" data-act="recorte" data-v="' + v + '" aria-pressed="' + (ST.recorte === v) + '">' + txt + '</button>';
  const paletas = Object.assign({ auto: 'Automática (pelo tema)' }, Object.fromEntries(Object.entries(PALETAS).map(([k, v]) => [k, v[0]])), mp.fonte === 'adapta' ? { fonte: 'Cores da fonte (AdaptaBrasil)' } : {});
  const classif = Object.assign({}, CLASSIF); if (mp.fonte !== 'adapta') delete classif.fonte;
  const eqCont = k => ST.d.equipamentos.filter(e => e.cat === k && (ST.recorte === 'pajeu' || cs.includes(e.mun))).length;
  const painel = '<div class="painel-mapa">'
    + '<fieldset><legend>Onde</legend><div class="ferr">' + atalho(SLUG.tabira ? 'tabira' : 'tabira-solidao', 'Tabira') + atalho(SLUG.solidao ? 'solidao' : 'tabira-solidao', 'Solidão') + atalho('tabira-solidao', 'As duas') + atalho('pajeu', 'Pajeú inteiro') + '</div>'
    + '<label><input type="checkbox" data-mp="tudo"' + (mp.tudo ? ' checked' : '') + '>Enquadrar os 17 municípios</label></fieldset>'
    + '<fieldset><legend>O que mostrar</legend>' + radio('fonte', 'ind', 'Indicadores da sala') + radio('fonte', 'adapta', 'Risco climático (AdaptaBrasil)') + radio('fonte', 'setor', 'Setores censitários')
    + (mp.fonte === 'ind' ? opcoesInd(mp.ind, 'ind') : mp.fonte === 'adapta' ? opcoesAdapta() : sel('setVar', Object.fromEntries(Object.entries(SETVAR).map(([k, v]) => [k, v[0]])), mp.setVar) + (ST.recorte === 'pajeu' ? '<p class="small muted">Os 823 setores dos 17 municípios. Escolha um município para ver melhor.</p>' : '')) + '</fieldset>'
    + '<fieldset><legend>Tipo de mapa</legend>' + sel('tipo', mp.fonte === 'setor' ? { coro: TIPOS.coro } : TIPOS, mp.tipo) + '<p class="small muted">' + esc((TIPOS[mp.tipo] || TIPOS.coro)[1]) + '</p>'
    + ((mp.tipo === 'biv' || (lado && mp.fonte === 'ind')) && mp.fonte !== 'setor' ? '<label class="col">' + (mp.tipo === 'biv' ? 'Segundo indicador (↑)' : 'Mapa da direita') + opcoesInd(mp.ind2, 'ind2') + '</label>' : '') + '</fieldset>'
    + (mp.tipo === 'biv' || mp.tipo === 'dif' || mp.tipo === 'simb' ? '' : '<fieldset><legend>Faixas e cores</legend><label class="col">Como dividir as faixas' + sel('classif', classif, mp.classif) + '</label>'
      + (mp.classif === 'fonte' && mp.fonte === 'adapta' ? '' : '<label class="col">Número de faixas' + sel('n', { 3: '3', 4: '4', 5: '5', 6: '6', 7: '7' }, mp.n) + '</label>')
      + '<label class="col">Cores' + sel('paleta', paletas, mp.paleta) + '</label><label><input type="checkbox" data-mp="inv"' + (mp.inv ? ' checked' : '') + '>Inverter as cores</label></fieldset>')
    + '<fieldset><legend>Rótulos e fundo</legend><label class="col">Rótulos' + sel('rot', { nomes: 'Nomes dos municípios', valores: 'Valores', nenhum: 'Sem rótulos' }, mp.rot) + '</label>'
    + '<label class="col">Mapa de fundo' + sel('fundo', Object.fromEntries(Object.entries(FUNDOS).map(([k, v]) => [k, v[0]])), mp.fundo) + '</label>'
    + '<label class="col">Transparência das cores<input type="range" min="0.3" max="1" step="0.05" value="' + mp.opac + '" data-mp="opac"></label></fieldset>'
    + '<fieldset><legend>Camadas</legend>' + (mp.fonte !== 'setor' ? '<label><input type="checkbox" data-mp="setores"' + (mp.setores ? ' checked' : '') + '>Limites dos setores censitários</label>' : '')
    + CATS_EQ.map(([k, n]) => '<label><input type="checkbox" data-camada="' + k + '"' + (ST.camadas[k] ? ' checked' : '') + '>' + iconeLeg(k) + n + ' <span class="muted small">' + eqCont(k) + '</span></label>').join('') + '</fieldset>'
    + '<fieldset><legend>Baixar</legend><div class="botoes"><button class="btn sm" data-act="mapa-png">Imagem (PNG)</button><button class="btn sm" data-act="mapa-svg">Desenho (SVG)</button><button class="btn sm" data-act="mapa-geojson">GeoJSON (QGIS)</button><button class="btn sm" data-act="mapa-csv">Tabela (CSV)</button></div>'
    + '<p class="small muted">O GeoJSON abre no QGIS e em outros programas livres de mapas.</p></fieldset></div>';
  const cam = camadaPara(1), V = cam && !cam.setor ? cam.vals : null;
  let tabela = '';
  if (V) {
    const cl = classificar(cam, ST.d.municipios.map(x => V[x.codigo]).filter(v => v != null));
    const ord = ST.d.municipios.slice().sort((a, b) => (V[b.codigo] == null) - (V[a.codigo] == null) || (V[b.codigo] || 0) - (V[a.codigo] || 0));
    const c2 = mp.tipo === 'biv' || (lado && mp.fonte === 'ind') ? camadaInd(mp.ind2) : lado && mp.fonte === 'adapta' ? camadaAdapta(mp.ad, mp.adPer2) : null;
    tabela = '<section class="bloco"><div class="cab"><h2>Tabela do mapa</h2><button class="btn sm" data-act="mapa-csv">Baixar CSV</button></div><p class="desc">' + esc(cam.titulo) + ' · ' + esc(cam.sub) + '. Do maior para o menor.</p><div class="tab-wrap"><table><thead><tr><th class="n">#</th><th>Município</th><th class="n">' + esc(cam.titulo) + '</th><th>Faixa</th>' + (c2 ? '<th class="n">' + esc(c2.titulo) + (c2.per ? ' (' + esc(perNome(c2.per)) + ')' : '') + '</th>' : '') + '</tr></thead><tbody>'
      + ord.map((x, i) => { const c = classeDe(V[x.codigo], cl.br); return '<tr' + (cs.includes(x.codigo) ? ' class="dest"' : '') + '><td class="n">' + (V[x.codigo] == null ? '—' : i + 1) + '</td><td>' + esc(x.nome) + '</td><td class="n">' + fmt(cam.ind, V[x.codigo]) + '</td><td>' + (c < 0 ? '' : '<i class="sw" style="background:' + cl.cores[c] + '"></i>' + esc(cam.rot && cam.rot[x.codigo] ? cam.rot[x.codigo] : cl.rot[c])) + '</td>' + (c2 ? '<td class="n">' + fmt(c2.ind, c2.vals[x.codigo]) + '</td>' : '') + '</tr>'; }).join('')
      + (cam.ref != null ? '<tr><td></td><td>Pernambuco</td><td class="n">' + fmt(cam.ind, cam.ref) + '</td><td class="small muted">' + (cam.adapta ? 'média dos municípios' : '') + '</td>' + (c2 ? '<td class="n">' + fmt(c2.ind, c2.ref) + '</td>' : '') + '</tr>' : '') + '</tbody></table></div></section>';
  }
  const lista = ST.d.equipamentos.filter(e => (ST.recorte === 'pajeu' || cs.includes(e.mun)) && (!ST.buscaEq || (e.nome + ' ' + e.ofertas.join(' ') + ' ' + e.end).toLowerCase().includes(ST.buscaEq.toLowerCase())));
  return '<section class="bloco"><div class="cab"><div><h2>Estúdio de mapas</h2><p class="desc">Monte o mapa que você precisa: escolha o indicador, o tipo de mapa, as faixas e as cores, e baixe a imagem ou os dados. Feito com programas e mapas abertos (Leaflet, OpenStreetMap, ColorBrewer).</p></div></div>'
    + '<div class="estudio"><div class="mapas' + (lado ? ' lado' : '') + (ST.mp.max ? ' max' : '') + '">' + (ST.mp.max ? '<button class="btn sm sair-max" data-act="mapa-max-sair">' + IC_MIN + ' Sair da tela cheia</button>' : '') + '<div id="mapa-slot" class="mapa-slot" aria-label="Mapa de ' + esc(nomeRecorte()) + '"></div>' + (lado ? '<div id="mapa-slot2" class="mapa-slot" aria-label="Mapa da direita"></div>' : '') + '</div>' + painel + '</div>'
    + '<p class="small muted">Zoom: rodinha do mouse, botões + e −, duplo clique ou gesto de pinça no celular. O botão de quatro cantos maximiza o mapa (Esc volta)' + (lado ? '; os dois mapas andam juntos' : '') + '.</p></section>'
    + tabela
    + '<section class="bloco"><div class="cab"><h2>Equipamentos em ' + esc(nomeRecorte()) + '</h2><button class="btn sm" data-act="csv-eq">Baixar CSV</button></div><p class="desc">Ligue as camadas de equipamentos no estúdio para ver os pontos no mapa.</p><label class="sr" for="busca-eq">Buscar equipamento</label><input id="busca-eq" class="in" type="search" placeholder="Buscar por nome, tipo ou rua" value="' + esc(ST.buscaEq) + '" data-input="buscaEq" style="max-width:420px">'
    + '<div class="tab-wrap"><table><thead><tr><th>Nome</th><th>Tipo</th><th>Município</th><th>Endereço</th><th>Telefone</th></tr></thead><tbody>' + lista.slice(0, 300).map(e => '<tr><td>' + iconeLeg(e.cat) + ' ' + esc(e.nome) + '</td><td>' + esc(e.ofertas.join(', ')) + '</td><td>' + esc(MUN[e.mun].nome) + '</td><td>' + esc(e.end) + '</td><td>' + (e.tel ? '<a href="tel:' + esc(e.tel.replace(/\D/g, '')) + '">' + esc(e.tel) + '</a>' : '') + '</td></tr>').join('') + '</tbody></table></div>'
    + (lista.length > 300 ? '<p class="small muted">Mostrando 300 de ' + lista.length + '. Use a busca ou baixe o CSV.</p>' : '') + '</section>';
}
function csvMapa() {
  const cam = camadaPara(1); if (!cam || cam.setor) { if (cam && cam.setor) baixar('setores-' + ST.recorte + '.csv', [['setor', 'municipio', 'situacao', 'moradores', 'domicilios', 'renda_media_responsavel', 'renda_mediana_responsavel']].concat(ST.set.setores.filter(s => ST.recorte === 'pajeu' || codsRecorte().includes(s.m)).map(s => [s.c, MUN[s.m].nome, s.s === 'U' ? 'urbano' : 'rural', s.pop, s.dom, numCSV(s.rm), numCSV(s.rmd)]))); return; }
  baixar(nomeArquivo({ _info: { titulo: cam.titulo } }) + '.csv', [['codigo_ibge', 'municipio', cam.titulo + ' (' + cam.ind.unidade + ')', 'periodo', 'fonte']].concat(ST.d.municipios.map(x => [x.codigo, x.nome, numCSV(cam.vals[x.codigo]), cam.sub, cam.fonte]), [['26', 'Pernambuco', numCSV(cam.ref), cam.sub, '']]));
}
async function carregarSetores() {
  ST.setCarregando = true;
  try { const r = await fetch('territorio/pajeu-setores.json'); if (!r.ok) throw new Error(r.status); ST.set = await r.json(); }
  catch (e) { ST.mp.setores = false; if (ST.mp.fonte === 'setor') ST.mp.fonte = 'ind'; aviso('Não foi possível carregar os setores censitários agora.'); }
  ST.setCarregando = false; if (ST.aba === 'mapa') render();
}
function abrirNoMapa(parcial) { Object.assign(ST.mp, parcial); ir({ aba: 'mapa' }); }

/* miniaturas: o mesmo indicador nos 17 municípios, em SVG (para comparar vários de uma vez) */
function miniMapa(slug, paleta) {
  const ind = IND[slug]; if (!ind) return '';
  const V = ST.d.valores[slug] || {}, P = projecao(), cs = codsRecorte();
  const vals = ST.d.municipios.map(m => V[m.codigo]), br = quebras(vals, 4), cor = rampa(PALETAS[paleta || 'rosa'][1], br.length + 1), T = TINTA();
  let s = '<svg viewBox="-10 -10 ' + (P.W + 20) + ' ' + (P.H + 20) + '" role="img" aria-label="' + esc(ind.curto) + ' nos 17 municípios">';
  ST.d.municipios.forEach(m => { const c = classeDe(V[m.codigo], br); s += '<path d="' + caminho(m.geom) + '" fill="' + (c < 0 ? T.sem : cor[c]) + '" stroke="' + (cs.includes(m.codigo) ? T.destaque : T.contorno) + '" stroke-width="' + (cs.includes(m.codigo) ? 5 : 1.5) + '" stroke-linejoin="round" data-dica="' + esc(m.nome + ': ' + fmt(ind, V[m.codigo]) + ' ' + ind.unidade) + '"/>'; });
  s += '</svg>';
  const a = agregar(ind, cs);
  return '<figure class="mini"><button class="linkbtn" data-act="mapa-ind" data-v="' + slug + '"><b>' + esc(ind.curto) + '</b></button><div class="tem-dica">' + s + '<div class="dica" role="status"></div></div>'
    + '<figcaption class="small"><span class="faixinha">' + cor.map(c => '<i style="background:' + c + '"></i>').join('') + '</span> ' + (br.length ? 'de ' + fmt(ind, Math.min(...vals.filter(v => v != null))) + ' a ' + fmt(ind, Math.max(...vals.filter(v => v != null))) : '') + '<br>' + esc(nomeRecorte()) + ': <b>' + fmt(ind, a.v) + '</b> · ' + esc(ind.unidade) + ', ' + esc(ind.ano) + '</figcaption></figure>';
}

/* ---------------------------------------------------------------- dados > clima e adaptação (AdaptaBrasil) */
function aggAd(vals, cs) {
  const ok = cs.filter(c => vals[c] != null); if (!ok.length) return null;
  let s = 0, w = 0; ok.forEach(c => { const p = MUN[c].peso || 1; s += vals[c] * p; w += p; }); return s / w;
}
function rotuloClasse(n, v) { if (v == null || !n || !n.legenda) return ''; const l = n.legenda.find(x => v >= x[2] - 1e-9 && v <= x[3] + 0.0049) || n.legenda[n.legenda.length - 1]; return l ? l[0] : ''; }
function subAdapta() {
  if (!ST.ad) { carregarAdapta(); return '<section class="bloco"><h2>Clima e adaptação (AdaptaBrasil)</h2><p class="vazio">Carregando os índices de risco climático…</p></section>'; }
  const cs = codsRecorte(), A = ST.ad;
  const ind = ST.d.indicadores.filter(i => i.tema === 'adapta');
  const PER = ['2030|49', '2030|50', '2050|49', '2050|50'];
  const linhas = ind.map(i => { const n = A.no[i.adapta_id], p = ST.d.projecoes[i.slug] || {}, a = agregar(i, cs).v;
    return '<tr><td><button class="linkbtn" data-act="adno" data-v="' + i.adapta_id + '">' + esc(i.curto) + '</button><br><span class="small muted">' + esc(A.setores[n.setor] || '') + '</span></td><td class="n">' + fmt(i, a) + '<br><span class="small muted">' + esc(rotuloClasse(n, a)) + ' · ' + i.ano + '</span></td>'
      + PER.map(k => { const v = p[k] ? aggAd(p[k], cs) : null; return '<td class="n">' + (v == null ? '—' : fmt(i, v) + '<br><span class="small muted">' + esc(rotuloClasse(n, v)) + '</span>') + '</td>'; }).join('')
      + '<td class="n">' + fmt(i, (ST.d.referencias[i.slug] || {}).PE) + '</td></tr>'; }).join('');
  const no = A.no[ST.adNo] || null;
  return '<section class="bloco"><div class="cab"><h2>Clima e adaptação (AdaptaBrasil)</h2><a class="btn sm" href="' + esc(A.url) + '" target="_blank" rel="noopener">Abrir o AdaptaBrasil</a></div>'
    + '<p class="desc">O AdaptaBrasil, do Ministério da Ciência, Tecnologia e Inovação, calcula para cada município o risco de impacto das mudanças do clima em vários setores: água, alimentos, energia, saúde, desastres e biodiversidade. O risco junta a ameaça do clima, a exposição e a vulnerabilidade. Os índices vão de 0 a 1: quanto mais perto de 1, maior o risco. Esta sala traz ' + Object.keys(A.dados).length + ' índices e indicadores com dado para o Pajeú.</p>'
    + '<div class="grade g4">' + ind.map(i => cartaoInd(i, cs)).join('') + '</div></section>'
    + '<section class="bloco"><h2>O risco hoje e nas projeções</h2><p class="desc">Valor de ' + esc(nomeRecorte()) + (cs.length > 1 ? ' (média ponderada pela população)' : '') + ' no presente e nos cenários do clima para 2030 e 2050. Otimista: emissões controladas (SSP2-4.5); pessimista: emissões altas (SSP5-8.5). Nem todo índice tem projeção.</p>'
    + '<div class="tab-wrap"><table><thead><tr><th>Índice</th><th class="n">Presente</th><th class="n">2030 otimista</th><th class="n">2030 pessimista</th><th class="n">2050 otimista</th><th class="n">2050 pessimista</th><th class="n">PE hoje</th></tr></thead><tbody>' + linhas + '</tbody></table></div></section>'
    + explorarAdapta(no, cs);
}
function explorarAdapta(no, cs) {
  const A = ST.ad;
  if (!no) return '<section class="bloco"><h2>Explorar um índice por dentro</h2><p class="desc">Toque no nome de um índice na tabela acima para ver do que ele é feito (ameaça, exposição, sensibilidade, capacidade de adaptação) e os valores de cada parte.</p></section>';
  const trilha = []; let x = no; while (x) { trilha.unshift(x); x = A.no[x.pai]; }
  const filhos = A.arvore.filter(n => n.pai === no.id && (n.cenarios.length || A.arvore.some(f => f.pai === n.id)));
  const per = n => (n.cenarios.includes(ST.adPer) ? ST.adPer : perPresente(n));
  const cols = cs.length <= 3 ? cs : [];
  const linha = (n, raiz) => { const p = per(n), V = (A.dados[n.id] || {})[p] || {}, pe = A.pe[n.id + '|' + p], a = aggAd(V, cs);
    const ind = { unidade: 'índice', origem: 'adapta' };
    return '<tr' + (raiz ? ' class="dest"' : '') + '><td>' + (raiz ? '' : (A.arvore.some(f => f.pai === n.id) ? '<button class="linkbtn" data-act="adno" data-v="' + n.id + '">' + esc(n.nome) + '</button>' : esc(n.nome))) + (raiz ? esc(n.nome) : '') + '<br><span class="small muted">' + esc(n.desc).slice(0, 180) + '</span></td>'
      + (cols.length ? cols.map(c => '<td class="n">' + fmt(ind, V[c]) + '<br><span class="small muted">' + esc(((A.classes[n.id] || {})[p] || {})[c] || '') + '</span></td>').join('') : '<td class="n">' + fmt(ind, a) + '</td>')
      + '<td class="n">' + (pe ? fmt(ind, pe[0]) : '—') + '</td><td class="small">' + (p ? esc(perNome(p)) : '—') + '</td><td>' + (n.cenarios.length ? '<button class="btn sm" data-act="mapa-ad" data-v="' + n.id + '|' + (p || '') + '">Mapa</button>' : '') + '</td></tr>'; };
  const pers = no.cenarios || [];
  return '<section class="bloco"><div class="cab"><h2>Explorar: ' + esc(no.nome) + '</h2><button class="btn sm" data-act="adno" data-v="">Fechar</button></div>'
    + '<p class="small">' + trilha.map((n, i) => i < trilha.length - 1 ? '<button class="linkbtn" data-act="adno" data-v="' + n.id + '">' + esc(n.nome) + '</button> › ' : '<b>' + esc(n.nome) + '</b>').join('') + '</p>'
    + '<p class="desc">' + esc(no.desc) + (no.pessimista === 1 ? ' Quanto mais perto de 1, pior.' : no.pessimista === 0 ? ' Quanto mais perto de 1, melhor.' : '') + '</p>'
    + (pers.length > 1 ? '<div class="ferr" role="group" aria-label="Período">' + pers.map(p => '<button class="chip" data-act="adper" data-v="' + p + '" aria-pressed="' + (per(no) === p) + '">' + esc(perNome(p)) + '</button>').join('') + '</div>' : '')
    + '<div class="tab-wrap"><table><thead><tr><th>Parte do índice</th>' + (cols.length ? cols.map(c => '<th class="n">' + esc(MUN[c].nome) + '</th>').join('') : '<th class="n">' + esc(nomeRecorte()) + '</th>') + '<th class="n">PE (média)</th><th>Período</th><th></th></tr></thead><tbody>'
    + linha(no, true) + filhos.map(f => linha(f)).join('') + '</tbody></table></div>'
    + (filhos.length ? '' : '<p class="small muted">Este é um indicador de base: não se divide em outras partes.</p>') + '</section>';
}

/* ---------------------------------------------------------------- Sala Pajeú Mulher */
const SUBS_M = [['painel', 'Painel da mulher'], ['vida', 'Ciclo de vida'], ['renda', 'Trabalho, renda e autonomia'], ['educacao', 'Educação'], ['saude', 'Saúde da mulher'],
  ['violencia', 'Violência e rede de proteção'], ['clima', 'Clima e cuidado'], ['escuta', 'A escuta no território'], ['mapas', 'Mapas da mulher'], ['notas', 'Fontes e lacunas']];
const RX_GENERO = /mulher|mulheres|g[êe]nero|femin|maria da penha|gestante|gravidez|matern|\bm[ãa]es?\b|creche|cuidador|lgbt|meninas|viol[êe]ncia (dom|contra|sexual)|igualdade/i;
const popM = cs => cs.reduce((a, c) => a + (((ST.d.mulher.pop || {})[c] || {}).M || 0), 0);
const somaAux = (k, cs) => cs.reduce((a, c) => a + ((ST.d.valores[k] || {})[c] || 0), 0);
function cartoes(slugs, cs) { return '<div class="grade g4">' + slugs.filter(s => IND[s]).map(s => cartaoInd(IND[s], cs)).join('') + '</div>'; }
function faixaMulher(cs) {
  const pm = popM(cs), pt = cs.reduce((a, c) => a + (MUN[c].pop2022 || 0), 0), chef = somaAux('_n_mulher_pct_chefia', cs);
  return '<section class="faixa faixa-m" aria-label="Sala de Cooperação Social do Pajeú Mulher"><div><h2>Sala de Cooperação Social do Pajeú Mulher</h2><p class="sub">O território visto pela vida das mulheres de ' + esc(nomeRecorte()) + ': quantas são, como vivem, trabalham e estudam, como adoecem, a violência que sofrem e o que a comunidade propõe.</p></div>'
    + '<dl><div><dt>Mulheres (Censo 2022)</dt><dd class="num">' + fmtN(pm) + '</dd></div><div><dt>Da população</dt><dd class="num">' + fmtN(pt ? 100 * pm / pt : null, 1) + '%</dd></div>'
    + '<div><dt>Casas chefiadas por mulheres</dt><dd class="num">' + fmtN(chef) + '</dd></div></dl></section>';
}
function viewMulher() {
  const cs = codsRecorte();
  const nav = '<nav class="subnav" aria-label="Sala Pajeú Mulher">' + SUBS_M.map(s => '<button data-act="subm" data-v="' + s[0] + '"' + (ST.subM === s[0] ? ' aria-current="page"' : '') + '>' + s[1] + '</button>').join('') + '</nav>';
  const f = { painel: mPainel, vida: mVida, renda: mRenda, educacao: mEducacao, saude: mSaude, violencia: mViolencia, clima: mClima, escuta: mEscuta, mapas: mMapas, notas: mNotas }[ST.subM] || mPainel;
  return faixaMulher(cs) + '<div class="dados">' + nav + '<div class="conteudo">' + f(cs) + '</div></div>';
}
function valMH(par, cs, sexo) {
  const V = par[sexo], ok = cs.filter(c => V[c] != null); if (!ok.length) return null;
  let s = 0, w = 0; ok.forEach(c => { const p = ((ST.d.mulher.pop || {})[c] || {})[sexo] || 1; s += V[c] * p; w += p; }); return s / w;
}
function halteres(cs, filtro) {
  const pares = (ST.d.mulher.pares || []).filter((p, i) => !filtro || filtro.includes(i));
  if (!pares.length) return '';
  const f1 = (n, v) => v == null ? '—' : /R\$/.test(n) ? 'R$ ' + fmtN(v) : fmtN(v, /anos de estudo/i.test(n) ? 1 : 1) + (/\(%\)/.test(n) ? '%' : '');
  return '<div class="legenda"><span><i class="bola-h"></i>Homens</span><span><i class="bola-m"></i>Mulheres</span><span><i class="tracejado"></i>Mulheres em Pernambuco</span></div><div class="halteres">'
    + pares.map(p => { const m = valMH(p, cs, 'M'), h = valMH(p, cs, 'H'), pe = p.M.PE, mx = Math.max(m || 0, h || 0, pe || 0) * 1.12 || 1;
      const X = v => (100 * v / mx).toFixed(1) + '%', dif = m != null && h != null ? m - h : null;
      return '<div class="hal" data-dica="' + esc(p.nome + ' · mulheres ' + f1(p.nome, m) + ', homens ' + f1(p.nome, h) + (pe != null ? ', mulheres em PE ' + f1(p.nome, pe) : '')) + '"><span class="nm">' + esc(p.nome) + '</span><span class="tr">'
        + (m != null && h != null ? '<span class="liga" style="left:' + X(Math.min(m, h)) + ';width:calc(' + X(Math.max(m, h)) + ' - ' + X(Math.min(m, h)) + ')"></span>' : '')
        + (pe != null ? '<span class="ref" style="left:' + X(pe) + '"></span>' : '') + (h != null ? '<span class="bola h" style="left:' + X(h) + '"></span>' : '') + (m != null ? '<span class="bola m" style="left:' + X(m) + '"></span>' : '') + '</span>'
        + '<span class="vv"><b>' + f1(p.nome, m) + '</b> <span class="muted">vs ' + f1(p.nome, h) + '</span>' + (dif != null && Math.abs(dif) > 0.05 ? '<br><span class="small muted">' + (dif > 0 ? 'mulheres ' + f1(p.nome, Math.abs(dif)).replace('%', ' p.p.') + ' acima' : 'mulheres ' + f1(p.nome, Math.abs(dif)).replace('%', ' p.p.') + ' abaixo') + '</span>' : '') + '</span></div>'; }).join('')
    + '</div><p class="small muted">Fonte: IBGE, Censo 2022. Com mais de um município, média ponderada pela população de cada sexo.</p>';
}
function sinaisMulher(cs) {
  const l = ST.d.indicadores.filter(i => i.tema === 'mulher' && i.sentido && (ST.d.referencias[i.slug] || {}).PE != null).map(i => {
    const v = agregar(i, cs).v, pe = ST.d.referencias[i.slug].PE; if (v == null) return null;
    const d = (v - pe) / (Math.abs(pe) || 1) * i.sentido; return { i, v, pe, d };
  }).filter(Boolean).sort((a, b) => a.d - b.d);
  const pior = l.filter(x => x.d < -0.05), melhor = l.filter(x => x.d > 0.05).reverse();
  const it = x => '<li><button class="linkbtn" data-act="ind" data-v="' + x.i.slug + '">' + esc(x.i.curto) + '</button>: ' + fmt(x.i, x.v) + ' (PE ' + fmt(x.i, x.pe) + ')</li>';
  return '<div class="grade g2"><div><h3><span class="marca-cmp pior">▼ pior que Pernambuco</span></h3><ul class="small">' + (pior.map(it).join('') || '<li>Nenhum indicador muito pior que PE.</li>') + '</ul></div>'
    + '<div><h3><span class="marca-cmp melhor">▲ melhor que Pernambuco</span></h3><ul class="small">' + (melhor.map(it).join('') || '<li>Nenhum indicador muito melhor que PE.</li>') + '</ul></div></div>';
}
function acoesGenero(ts) {
  const out = []; ts.forEach(t => t.plano.forEach(p => { if (p.ods === 5 || RX_GENERO.test(p.fator + ' ' + p.acao + ' ' + p.responsavel)) out.push(Object.assign({ cidade: t.nome }, p)); })); return out;
}
function mPainel(cs) {
  const ts = territoriosRecorte(), ag = acoesGenero(ts), c = contagens(cs), V = ST.d.mulher.violencia;
  const vd = IND.mulher_vd_vitimas ? agregar(IND.mulher_vd_vitimas, cs).v : null;
  return '<section class="bloco"><h2>Números das mulheres</h2><div class="contas">'
    + conta(fmtN(popM(cs)), 'mulheres (Censo 2022)', 'var(--rosa)') + conta(fmtN(somaAux('_n_mulher_pct_chefia', cs)), 'casas com uma mulher como responsável', 'var(--rosa)')
    + conta(fmtN(somaAux('_n_mulher_pct_mae_solo', cs)), 'mães solo responsáveis pela casa', 'var(--ocre)') + conta(fmtN(vd), 'vítimas de violência doméstica registradas em ' + (V ? V.ano_cheio : ''), 'var(--telha)')
    + conta(c.assistencia, 'CRAS e CREAS', 'var(--agua)') + conta(ag.length, 'ações do plano popular com recorte de gênero', 'var(--anil)') + '</div></section>'
    + '<section class="bloco"><h2>Indicadores-chave das mulheres</h2><p class="desc">Valor de ' + esc(nomeRecorte()) + ' comparado com Pernambuco e o Brasil. Toque num cartão para ver os 17 municípios.</p>' + cartoes(ST.d.padrao_mulher || [], cs) + '</section>'
    + '<section class="bloco"><h2>Onde ' + esc(nomeRecorte()) + ' está pior e melhor que Pernambuco</h2><p class="desc">Indicadores das mulheres com diferença de mais de 5% em relação ao estado.</p>' + sinaisMulher(cs) + '</section>'
    + '<section class="bloco"><h2>Mulheres e homens</h2><p class="desc">A mesma medida para elas e para eles. Onde os pontos se afastam, há desigualdade.</p><div class="tem-dica">' + halteres(cs) + '<div class="dica" role="status"></div></div></section>';
}
function piramide(cs) {
  const P = ST.d.mulher.piramide; if (!P) return '';
  const soma = (ks, s) => P.grupos.map((g, i) => ks.reduce((a, k) => a + ((P.dados[k] || {})[s] || [])[i] || 0, 0));
  const junta = a => a.slice(0, 16).concat([a.slice(16).reduce((x, y) => x + y, 0)]);
  const G = P.grupos.slice(0, 16).concat(['80 ou mais']);
  const H = junta(soma(cs.map(String), 'H')), M = junta(soma(cs.map(String), 'M')), tot = H.concat(M).reduce((a, b) => a + b, 0) || 1;
  const HP = junta(soma(['PE'], 'H')), MP_ = junta(soma(['PE'], 'M')), totP = HP.concat(MP_).reduce((a, b) => a + b, 0) || 1;
  const pc = (v, t) => 100 * v / t, mx = Math.max(...H.map(v => pc(v, tot)), ...M.map(v => pc(v, tot)), ...HP.map(v => pc(v, totP)), ...MP_.map(v => pc(v, totP))) * 1.08;
  const W = 640, g = 64, lado = (W - g) / 2 - 10, rh = 17, T0 = 8, Hh = G.length * rh + T0 + 30;
  const xs = v => lado * v / mx;
  let s = '<svg viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="Pirâmide etária de ' + esc(nomeRecorte()) + '">';
  G.forEach((nome, k) => { const i = G.length - 1 - k, y = T0 + k * rh, hh = rh - 3;
    const wh = xs(pc(H[i], tot)), wm = xs(pc(M[i], tot)), ph = xs(pc(HP[i], totP)), pm = xs(pc(MP_[i], totP)), cx = W / 2;
    s += '<rect x="' + (cx - g / 2 - wh).toFixed(1) + '" y="' + y + '" width="' + wh.toFixed(1) + '" height="' + hh + '" rx="3" fill="var(--k-educacao)" data-dica="' + esc('Homens, ' + nome + ' anos: ' + fmtN(H[i]) + ' (' + fmtN(pc(H[i], tot), 1) + '% da população)') + '"/>'
      + '<rect x="' + (cx + g / 2).toFixed(1) + '" y="' + y + '" width="' + wm.toFixed(1) + '" height="' + hh + '" rx="3" fill="var(--k-saude)" data-dica="' + esc('Mulheres, ' + nome + ' anos: ' + fmtN(M[i]) + ' (' + fmtN(pc(M[i], tot), 1) + '% da população)') + '"/>'
      + '<line x1="' + (cx - g / 2 - ph).toFixed(1) + '" x2="' + (cx - g / 2 - ph).toFixed(1) + '" y1="' + (y - 1) + '" y2="' + (y + hh + 1) + '" stroke="var(--fg)" stroke-width="2"/>'
      + '<line x1="' + (cx + g / 2 + pm).toFixed(1) + '" x2="' + (cx + g / 2 + pm).toFixed(1) + '" y1="' + (y - 1) + '" y2="' + (y + hh + 1) + '" stroke="var(--fg)" stroke-width="2"/>'
      + '<text x="' + cx + '" y="' + (y + hh - 3) + '" text-anchor="middle" class="eixo">' + esc(nome) + '</text>'; });
  const yb = T0 + G.length * rh + 16;
  s += '<text x="' + (W / 2 - g / 2 - 4) + '" y="' + yb + '" text-anchor="end" class="rotl">Homens ' + fmtN(H.reduce((a, b) => a + b, 0)) + '</text><text x="' + (W / 2 + g / 2 + 4) + '" y="' + yb + '" class="rotl">Mulheres ' + fmtN(M.reduce((a, b) => a + b, 0)) + '</text></svg>';
  return '<div class="legenda"><span><i style="background:var(--k-educacao)"></i>Homens</span><span><i style="background:var(--k-saude)"></i>Mulheres</span><span><i class="tracejado" style="border-left-style:solid"></i>Pernambuco (mesma escala, em % da população)</span></div><div class="grafico tem-dica">' + s + '<div class="dica" role="status"></div></div>'
    + '<p class="small muted">Cada barra é a parte da população naquela idade e sexo. Fonte: ' + esc(P.fonte) + '.</p>';
}
function mVida(cs) {
  const P = ST.d.mulher.piramide, soma = (i0, i1) => cs.reduce((a, c) => a + (((P.dados[String(c)] || {}).M || []).slice(i0, i1).reduce((x, y) => x + y, 0)), 0);
  return '<section class="bloco"><h2>Ciclo de vida</h2><p class="desc">Quantas são as mulheres em cada idade em ' + esc(nomeRecorte()) + ', comparado com Pernambuco.</p><div class="contas">'
    + conta(fmtN(soma(0, 3)), 'meninas de 0 a 14 anos', 'var(--rosa)') + conta(fmtN(soma(3, 4)), 'adolescentes de 15 a 19 anos', 'var(--rosa)') + conta(fmtN(soma(2, 10)), 'mulheres de 10 a 49 anos (idade fértil)', 'var(--ocre)') + conta(fmtN(soma(12, 21)), 'mulheres de 60 anos ou mais', 'var(--agua)') + '</div>'
    + piramide(cs) + '</section>'
    + '<section class="bloco"><h2>Quem são e como vivem</h2>' + cartoes(['censo22_pct_mulheres', 'sidra_razao_sexo', 'mulher_negras', 'mulher_deficiencia', 'mulher_pct_chefia', 'mulher_pct_mae_solo', 'sidra_idade_mediana', 'sidra_indice_envelhecimento'], cs) + '</section>';
}
function mRenda(cs) {
  return '<section class="bloco"><h2>Trabalho, renda e autonomia</h2><p class="desc">Renda própria e trabalho com direitos dão às mulheres condição de decidir sobre a própria vida, inclusive de sair de uma relação violenta.</p>'
    + cartoes(['mulher_rend_trab', 'mulher_rend_trab_razao', 'mulher_ocupacao', 'mulher_gap_ocupacao', 'mulher_previdencia', 'mulher_ate_1sm', 'mulher_pobreza', 'mulher_extrema_pobreza', 'mulher_renda_pc', 'mulher_roca'], cs) + '</section>'
    + '<section class="bloco"><h2>Mulheres e homens no trabalho</h2><div class="tem-dica">' + halteres(cs, [0, 1, 2, 3]) + '<div class="dica" role="status"></div></div>'
    + '<p class="small muted">O Censo não mede o trabalho doméstico e de cuidado sem pagamento, que cabe sobretudo às mulheres. O indicador de trabalho na roça para a casa mostra uma parte dele.</p></section>';
}
function mEducacao(cs) {
  return '<section class="bloco"><h2>Educação</h2>' + cartoes(['mulher_alfab', 'mulher_anos_estudo', 'mulher_superior', 'censo22_pct_alfabetizados', 'ideb', 'ideb_finais'], cs) + '</section>'
    + '<section class="bloco"><h2>Mulheres e homens na escola</h2><div class="tem-dica">' + halteres(cs, [4, 5, 6]) + '<div class="dica" role="status"></div></div></section>';
}
function mSaude(cs) {
  const c = contagens(cs);
  return '<section class="bloco"><h2>Saúde da mulher</h2><p class="desc">Gravidez na adolescência, óbitos de mulheres em idade fértil e mortes por causas não naturais, do Registro Civil do IBGE, junto com a rede de saúde do território.</p>'
    + cartoes(['mulher_maes_adolescentes', 'mulher_maes_menos15', 'mulher_obitos_fertil', 'mulher_obitos_nao_naturais', 'sidra_nascidos_vivos', 'sim_taxa_mortalidade_infantil', 'sinasc_pct_baixo_peso', 'cobertura_esf'], cs)
    + '<div class="contas">' + conta(c.saude, 'unidades de saúde no território', 'var(--k-saude)') + '</div></section>'
    + '<section class="bloco">' + graficoSerie(IND.mulher_maes_adolescentes, cs).replace('<h3>Série anual</h3>', '<h2>Nascidos vivos de mães com menos de 20 anos (%)</h2>') + '</section>'
    + '<section class="bloco">' + graficoSerie(IND.mulher_obitos_fertil, cs).replace('<h3>Série anual</h3>', '<h2>Óbitos de mulheres de 10 a 49 anos</h2>') + '<p class="small muted">Todo óbito de mulher em idade fértil deve ser investigado pela vigilância do município, para saber se foi morte materna.</p></section>';
}
function barrasConta(obj, ordem, suprimir) {
  const ks = ordem ? ordem.filter(k => obj[k] != null) : Object.keys(obj).sort((a, b) => obj[b] - obj[a]);
  const mx = Math.max(...ks.map(k => obj[k]), 1), tot = ks.reduce((a, k) => a + obj[k], 0);
  return '<div class="barras">' + ks.map(k => { const v = obj[k], pequeno = suprimir && v > 0 && v < 5;
    return '<div class="barra on"><span class="nm">' + esc(k) + '</span><span class="tr"><i style="width:' + (pequeno ? 3 : 100 * v / mx).toFixed(1) + '%"></i></span><span class="vv">' + (pequeno ? 'menos de 5' : fmtN(v) + (tot ? ' <span class="muted small">' + fmtN(100 * v / tot, 0) + '%</span>' : '')) + '</span></div>'; }).join('') + '</div>';
}
function somaPor(obj, cs) { const o = {}; cs.forEach(c => Object.entries(obj[String(c)] || {}).forEach(([k, v]) => { o[k] = (o[k] || 0) + v; })); return o; }
function mViolencia(cs) {
  const V = ST.d.mulher.violencia; if (!V) return '<section class="bloco"><h2>Violência e rede de proteção</h2><p class="vazio">Sem dados de violência nesta versão.</p></section>';
  const ate = dataBR(V.ultimo_fato).slice(3);
  const eq = ST.d.equipamentos.filter(e => cs.includes(e.mun) && e.cat === 'assistencia');
  return '<section class="bloco"><h2>Violência contra a mulher</h2><p class="desc">Registros policiais da Secretaria de Defesa Social de Pernambuco, pelo município onde o fato aconteceu. Só vítimas do sexo feminino, contadas uma vez por ocorrência (vítimas distintas, como nas planilhas oficiais da SDS-PE). Mede o que chega à polícia: onde há mais confiança e mais serviço, aparecem mais registros.</p>'
    + cartoes(['mulher_vd_taxa', 'mulher_vd_vitimas', 'mulher_estupro', 'mulher_mvi', 'mulher_maes_menos15', 'mulher_obitos_nao_naturais'], cs) + '</section>'
    + '<section class="bloco">' + graficoSerie(IND.mulher_vd_taxa, cs).replace('<h3>Série anual</h3>', '<h2>Violência doméstica e familiar: vítimas por 10 mil mulheres</h2>') + '<p class="small muted">Taxa calculada com a população feminina do Censo 2022 em todos os anos. ' + V.ano_cheio + ' é o último ano completo.</p></section>'
    + '<div class="grade g2"><section class="bloco"><h2>Tipo de violência doméstica</h2><p class="desc">Registros dos microdados de ' + V.desde.vd_natureza + ' até ' + esc(ate) + ', em ' + esc(nomeRecorte()) + '. Aqui a mesma mulher aparece uma vez por crime (ameaça e lesão no mesmo boletim contam duas vezes), por isso a soma passa do número de vítimas.</p>' + barrasConta(somaPor(V.vd_natureza, cs)) + '</section>'
    + '<section class="bloco"><h2>Idade das vítimas</h2><p class="desc">Violência doméstica, registros dos microdados de ' + V.desde.vd_idade + ' até ' + esc(ate) + '. Números de 1 a 4 aparecem como "menos de 5" para proteger as vítimas.</p>' + barrasConta(somaPor(V.vd_idade, cs), ['0 a 11', '12 a 17', '18 a 24', '25 a 34', '35 a 64', '65 ou mais', 'Não informada'], true) + '</section></div>'
    + '<div class="grade g2"><section class="bloco"><h2>Estupro</h2><p class="desc">Vítimas de ' + V.desde.estupro_tipo + ' até ' + esc(ate) + '. Estupro de vulnerável é contra menores de 14 anos ou pessoas sem condição de resistir.</p>' + barrasConta(somaPor(V.estupro_tipo, cs), ['Estupro de vulnerável', 'Estupro'], true) + '</section>'
    + '<section class="bloco"><h2>Mortes violentas de mulheres</h2><p class="desc">Vítimas de ' + V.desde.mvi_tipo + ' até ' + esc(ate) + '. Feminicídio é o assassinato de uma mulher por ser mulher, como na violência doméstica.</p>' + barrasConta(somaPor(V.mvi_tipo, cs), ['Feminicídio', 'Homicídio', 'Outras mortes violentas intencionais']) + '</section></div>'
    + '<section class="bloco"><h2>Onde buscar ajuda</h2><div class="contas">' + conta('180', 'Central de Atendimento à Mulher (24 horas, grátis)', 'var(--rosa)') + conta('190', 'Polícia Militar, em emergência', 'var(--telha)') + conta('192', 'SAMU', 'var(--telha)') + conta('100', 'Disque Direitos Humanos', 'var(--anil)') + '</div>'
    + '<h3>CRAS e CREAS em ' + esc(nomeRecorte()) + '</h3>' + (eq.length ? '<div class="tab-wrap"><table><thead><tr><th>Serviço</th><th>Município</th><th>Endereço</th><th>Telefone</th></tr></thead><tbody>' + eq.map(e => '<tr><td>' + esc(e.nome) + '<br><span class="small muted">' + esc(e.ofertas.join(', ')) + '</span></td><td>' + esc(MUN[e.mun].nome) + '</td><td>' + esc(e.end) + '</td><td>' + (e.tel ? '<a href="tel:' + esc(e.tel.replace(/\D/g, '')) + '">' + esc(e.tel) + '</a>' : '') + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="vazio">Nenhum CRAS ou CREAS no cadastro deste recorte.</p>')
    + '<p class="small muted">O cadastro desta sala ainda não traz delegacias, salas de atendimento à mulher nem a patrulha Maria da Penha. O CREAS acompanha mulheres em situação de violência; o CRAS orienta e encaminha.</p></section>';
}
function mClima(cs) {
  const cols = ['adapta_2', 'adapta_50076', 'mulher_pct_chefia', 'mulher_pct_mae_solo', 'mulher_extrema_pobreza', 'mulher_roca'].filter(s => IND[s]);
  const lin = ST.d.municipios.map(m => '<tr' + (cs.includes(m.codigo) ? ' class="dest"' : '') + '><td>' + esc(m.nome) + '</td>' + cols.map(s => '<td class="n">' + fmt(IND[s], (ST.d.valores[s] || {})[m.codigo]) + '</td>').join('') + '</tr>').join('');
  return '<section class="bloco"><h2>Clima e cuidado</h2><p class="desc">No semiárido, a falta de água e as doenças levadas por mosquitos pesam mais sobre quem cuida da casa e da família. Cruzar o risco climático do AdaptaBrasil com os indicadores das mulheres mostra onde a adaptação ao clima precisa chegar primeiro às mulheres.</p>'
    + '<div class="botoes"><button class="btn sm primario" data-act="mapa-biv" data-v="adapta_2|mulher_pct_chefia">Mapa: estresse hídrico e casas chefiadas por mulheres</button><button class="btn sm" data-act="mapa-biv" data-v="adapta_50076|mulher_extrema_pobreza">Mapa: arboviroses e extrema pobreza das mulheres</button><button class="btn sm" data-act="sub" data-v="adapta">Ver todos os índices do AdaptaBrasil</button></div>'
    + '<div class="tab-wrap"><table><thead><tr><th>Município</th>' + cols.map(s => '<th class="n">' + esc(IND[s].curto) + '</th>').join('') + '</tr></thead><tbody>' + lin + '</tbody></table></div>'
    + '<p class="small muted">Risco: AdaptaBrasil MCTI (índice de 0 a 1). Mulheres: IBGE, Censo 2022.</p></section>';
}
function mEscuta(cs) {
  const ts = territoriosRecorte();
  if (!ts.length) return semPlano('A escuta no território');
  const ag = acoesGenero(ts);
  const trechos = []; ts.forEach(t => t.diagnostico.forEach(d => d.paragrafos.forEach(p => { if (/mulher/i.test(p)) trechos.push({ cidade: t.nome, titulo: d.titulo, p }); })));
  const sint = []; ts.forEach(t => t.resultados.forEach(r => { if (r.ods.includes(5) || RX_GENERO.test(r.titulo + ' ' + r.texto.join(' '))) sint.push(Object.assign({ cidade: t.nome }, r)); }));
  return '<section class="bloco"><h2>A escuta no território</h2><p class="desc">O que a cartografia social e o plano popular de ' + esc(ts.map(t => t.nome).join(' e ')) + ' dizem sobre as mulheres: fatores e ações que citam mulheres, gênero, violência, maternidade e cuidado, ou o ODS 5 (igualdade de gênero).</p>'
    + '<div class="contas">' + conta(ag.length, 'ações do plano com recorte de gênero', 'var(--rosa)') + conta(ag.filter(a => a.categoria === 'ameaca').length, 'ameaças', 'var(--c-ameaca)') + conta(ag.filter(a => a.categoria === 'vulnerabilidade').length, 'vulnerabilidades', 'var(--c-vulnerabilidade)') + conta(ag.filter(a => a.categoria === 'resiliencia').length, 'resiliências', 'var(--c-resiliencia)') + '</div>'
    + '<div class="lista">' + ag.map(i => '<details class="it"><summary><span><b>' + esc(i.fator) + '</b><br><span class="small muted">' + esc(i.cidade) + (i.ods ? ' · ODS ' + i.ods : '') + (i.nota != null ? ' · nota ' + i.nota : '') + '</span></span><span class="cat ' + i.categoria + '">' + CAT[i.categoria] + '</span></summary><div class="corpo">' + acaoHtml(i) + '</div></details>').join('') + '</div></section>'
    + (sint.length ? '<section class="bloco"><h2>Nas sínteses do plano</h2><div class="lista">' + sint.map(r => '<details class="it"><summary><span><span class="cat ' + r.categoria + '">' + CAT[r.categoria] + '</span> <span class="small muted">' + esc(r.cidade) + '</span><br><b>' + esc(r.titulo) + '</b></span></summary><div class="corpo prosa">' + r.texto.map(p => '<p>' + esc(p) + '</p>').join('') + (r.propostas.length ? '<b>Propostas</b><ul>' + r.propostas.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>' : '') + '</div></details>').join('') + '</div></section>' : '')
    + (trechos.length ? '<section class="bloco"><h2>No diagnóstico</h2><div class="prosa">' + trechos.slice(0, 12).map(t => '<p><span class="tag">' + esc(t.cidade) + ' · ' + esc(t.titulo) + '</span> ' + esc(t.p) + '</p>').join('') + '</div></section>' : '');
}
function mMapas(cs) {
  const l = ['mulher_pct_chefia', 'mulher_pct_mae_solo', 'mulher_rend_trab_razao', 'mulher_ocupacao', 'mulher_previdencia', 'mulher_pobreza', 'mulher_extrema_pobreza', 'mulher_alfab', 'mulher_maes_adolescentes', 'mulher_vd_taxa', 'mulher_roca', 'mulher_negras'];
  return '<section class="bloco"><div class="cab"><h2>Mapas da mulher</h2><button class="btn sm primario" data-act="mapa-ind" data-v="mulher_vd_taxa">Abrir no estúdio de mapas</button></div><p class="desc">Doze indicadores das mulheres nos 17 municípios, lado a lado, com a mesma regra de cores: quanto mais escuro, maior o valor. O contorno forte marca ' + esc(nomeRecorte()) + '. Toque no nome para abrir o mapa grande, com mapa de fundo, outras cores e download.</p>'
    + '<div class="minis">' + l.map(s => miniMapa(s, 'rosa')).join('') + '</div></section>';
}
function mNotas() {
  const l = ST.d.indicadores.filter(i => i.tema === 'mulher');
  return '<section class="bloco"><div class="cab"><h2>Fontes e lacunas</h2><button class="btn sm" data-act="csv-tema" data-v="mulher">Baixar indicadores da mulher (CSV)</button></div><div class="tab-wrap"><table><thead><tr><th>Indicador</th><th>Ano</th><th>Fonte</th></tr></thead><tbody>'
    + l.map(i => '<tr><td><button class="linkbtn" data-act="ind" data-v="' + i.slug + '">' + esc(i.curto) + '</button></td><td>' + esc(i.ano) + '</td><td>' + (i.url ? '<a href="' + esc(i.url) + '" target="_blank" rel="noopener">' + esc(i.fonte) + '</a>' : esc(i.fonte)) + '</td></tr>').join('') + '</tbody></table></div>'
    + '<h3>O que ainda falta</h3><ul class="prosa small"><li>Notificações de violência interpessoal e autoprovocada do SINAN por município e sexo (Ministério da Saúde).</li><li>Mortalidade materna por município: números muito pequenos; o acompanhamento é pela investigação dos óbitos em idade fértil.</li><li>Exames preventivos (citopatológico e mamografia) por município, do SISCAN.</li><li>Endereços de delegacias, salas de atendimento e da patrulha Maria da Penha no Pajeú.</li><li>Trabalho de cuidado sem pagamento: o Censo não mede; a PNAD mede só para o estado.</li></ul>'
    + '<p class="small muted">Os registros policiais e os registros civis dependem de a ocorrência chegar ao serviço. Números pequenos mudam muito de um ano para outro: olhe a série e mais de um município antes de concluir.</p></section>';
}

/* logos de quem realiza e da plataforma de origem dos dados (rodapé) */
const PARCEIROS = '<section class="parceiros" aria-label="Realização e plataforma">'
  + '<div class="grupo-p"><span class="rot-p">Realização</span><div class="logos-p">'
  + '<a href="https://agora.fiocruz.br/picaps" target="_blank" rel="noopener" class="lk-p" aria-label="PICAPS, Plataforma de Inteligência Cooperativa com a Atenção Primária à Saúde (abre em nova aba)"><img src="img/parceiros/picaps_logo.png" alt="" class="lg-picaps" width="592" height="341"></a>'
  + '<a href="https://www.fiocruzbrasilia.fiocruz.br/" target="_blank" rel="noopener" class="lk-p" aria-label="Fiocruz (abre em nova aba)"><img src="img/parceiros/fiocruz_logo.png" alt="" class="lg-fiocruz" width="900" height="254"></a></div></div>'
  + '<div class="grupo-p"><span class="rot-p">Plataforma</span><div class="logos-p"><a href="https://agora.fiocruz.br/" target="_blank" rel="noopener" class="lk-p" aria-label="Plataforma Ágora, da Fiocruz (abre em nova aba)"><img src="img/parceiros/agora_logo.png" alt="" class="lg-agora" width="900" height="152"></a></div></div></section>';

/* ---------------------------------------------------------------- linha do tempo */
const COR_TIPO = { historia: 'var(--line-strong)', agua: 'var(--anil)', mulheres: 'var(--rosa)', ambiente: 'var(--agua)', dados: 'var(--fg)', moradia: 'var(--ocre)', participacao: 'var(--agua)', clima: 'var(--telha)' };
function viewTempo() {
  const cs = codsRecorte();
  const ev = ST.d.linha_tempo.filter(e => !e.municipios.length || e.municipios.some(c => cs.includes(c)));
  const dt = s => { const p = s.split('-'); const M = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']; return p.length === 3 ? +p[2] + ' ' + M[+p[1] - 1] + ' ' + p[0] : p.length === 2 ? M[+p[1] - 1] + ' ' + p[0] : p[0]; };
  return '<section class="bloco"><h2>Linha do tempo</h2><p class="desc">Fatos que marcam ' + esc(nomeRecorte()) + ' e a região, do mais antigo ao mais recente.</p><div class="tempo">'
    + ev.map(e => '<article class="ev" style="--k:' + (COR_TIPO[e.tipo] || 'var(--anil)') + '"><time datetime="' + esc(e.data) + '">' + dt(e.data) + '</time><h3>' + esc(e.titulo) + '</h3><p>' + esc(e.texto) + '</p>' + (e.fonte ? '<p class="small"><a href="' + esc(e.fonte) + '" target="_blank" rel="noopener">Fonte</a></p>' : '') + '</article>').join('') + '</div></section>';
}

/* ---------------------------------------------------------------- ciclo: sinais, resposta, ciclo */
function viewSinais() {
  const ts = territoriosRecorte();
  if (!ts.length) return semPlano('Sinais');
  return '<section class="bloco"><h2>O que a comunidade sinalizou</h2><p class="desc">Os fatores apontados na cartografia social, com a nota de importância (0 a 10). Os mais importantes primeiro.</p><div class="legenda">' + ['ameaca', 'vulnerabilidade', 'resiliencia'].map(k => '<span class="cat ' + k + '">' + CAT[k] + '</span>').join('') + '</div></section>'
    + '<div class="grade g2">' + ts.map(t => '<section class="bloco"><h2>' + esc(t.nome) + '</h2>' + ['ameaca', 'vulnerabilidade', 'resiliencia'].map(k => {
      const l = t.plano.filter(p => p.categoria === k).sort((a, b) => (b.nota || 0) - (a.nota || 0));
      return l.length ? '<h3><span class="cat ' + k + '">' + CAT[k] + 's (' + l.length + ')</span></h3><div>' + l.map(p => '<div class="nota ' + k + '"><span>' + esc(p.fator) + '</span><span class="tr" aria-hidden="true"><i style="width:' + ((p.nota || 0) * 10) + '%"></i></span><b class="num">' + (p.nota != null ? p.nota : '—') + '</b></div>').join('') + '</div>' : '';
    }).join('') + '</section>').join('') + '</div>'
    + '<div class="info">Os sinais acima vêm da oficina de cartografia social de 2025. Esta sala só exibe dados: novos sinais entram pela atualização da base, feita pela equipe de desenvolvimento.</div>';
}
function statusAcao(p) {
  if (!p.limite) return ['sem', 'Sem prazo definido'];
  const hoje = new Date().toISOString().slice(0, 7);
  if (p.inicio) return p.limite <= hoje ? ['curso', 'Deveria ter começado'] : ['prazo', 'Começa em ' + dataBR(p.limite)];
  if (p.limite < hoje) return ['passou', 'Prazo passou (' + dataBR(p.limite) + ')'];
  if (p.limite.slice(0, 4) === hoje.slice(0, 4)) return ['curso', 'Prazo neste ano'];
  return ['prazo', 'Até ' + dataBR(p.limite)];
}
function viewResposta() {
  const ts = territoriosRecorte();
  if (!ts.length) return semPlano('Resposta');
  const todas = []; ts.forEach(t => t.plano.forEach(p => { if (p.acao) todas.push(Object.assign({ cidade: t.nome, status: statusAcao(p) }, p)); }));
  const cont = {}; todas.forEach(a => { cont[a.status[0]] = (cont[a.status[0]] || 0) + 1; });
  const ROT = { passou: 'Prazo passou', curso: 'Em curso ou deveria ter começado', prazo: 'Dentro do prazo', sem: 'Sem prazo definido' };
  const lista = todas.filter(a => !ST.statusResp || a.status[0] === ST.statusResp);
  return '<section class="bloco"><h2>Resposta: as ações e os prazos</h2><p class="desc">Cada ação do plano popular com o prazo que foi combinado. O status compara o prazo com a data de hoje: ele não diz se a ação foi feita. A devolutiva de cada ação entra na sala quando a equipe de desenvolvimento atualiza a base.</p>'
    + '<div class="ferr" role="group" aria-label="Filtrar por situação do prazo"><button class="chip" data-act="statusresp" data-v="" aria-pressed="' + !ST.statusResp + '">Todas <span class="n">' + todas.length + '</span></button>' + Object.keys(ROT).filter(k => cont[k]).map(k => '<button class="chip" data-act="statusresp" data-v="' + k + '" aria-pressed="' + (ST.statusResp === k) + '">' + ROT[k] + ' <span class="n">' + cont[k] + '</span></button>').join('') + '</div>'
    + '<div class="tab-wrap"><table><thead><tr><th>Ação</th><th>Fator</th><th>Cidade</th><th>Quem se envolve</th><th>Prazo</th><th>Situação do prazo</th></tr></thead><tbody>'
    + lista.map(a => '<tr><td>' + esc(a.acao.length > 220 ? a.acao.slice(0, 217) + '…' : a.acao) + '</td><td>' + esc(a.fator) + '<br><span class="cat ' + a.categoria + '">' + CAT[a.categoria] + '</span></td><td>' + esc(a.cidade) + '</td><td>' + esc(a.responsavel) + '</td><td>' + esc(a.prazo || '—') + '</td><td><span class="st ' + a.status[0] + '">' + esc(a.status[1]) + '</span></td></tr>').join('')
    + '</tbody></table></div></section>';
}
function viewCiclo() {
  const cs = codsRecorte(), ts = territoriosRecorte();
  const f = funilDados(ts);
  const passos = [['Sinal', 'a comunidade aponta', f[0][1]], ['Plano', 'vira ação proposta', f[1][1]], ['Encaminhamento', 'tem quem deve agir', f[2][1]], ['Resposta', 'tem prazo combinado', f[3][1]], ['Devolutiva', 'volta para a comunidade', '—']];
  return '<section class="bloco"><h2>O ciclo do sinal à resposta</h2><p class="desc">Como uma preocupação da comunidade vira ação pública e volta para ela como devolutiva. Os números são de ' + esc(nomeRecorte()) + '.</p><div class="ciclo">' + passos.map(p => '<div class="et"><b class="num">' + p[2] + '</b><span>' + p[0] + '</span><div class="small">' + p[1] + '</div></div>').join('') + '</div>'
    + (ts.length ? '' : '<p class="vazio">Este território ainda não começou o ciclo.</p>') + '</section>'
    + '<section class="bloco"><h2>Trilha da metodologia</h2>' + trilha(cs) + '</section>'
    + '<section class="bloco"><h2>Como participar</h2><div class="prosa"><p>As ações do plano popular são levadas às reuniões das associações, aos conselhos municipais, às secretarias e à câmara. Para saber onde está cada uma, procure a associação da sua comunidade, o CRAS ou a secretaria citada como responsável.</p><p>Esta sala é só de consulta: não recebe cadastro, relato nem dado pessoal. As informações são atualizadas pela equipe de desenvolvimento, a partir das fontes listadas em Fontes e proveniência. Para falar com a equipe de saúde, use o <a href="./">Conecta Pajeú Mulher</a>.</p></div></section>';
}

/* ---------------------------------------------------------------- CSV */
function baixar(nome, linhas) {
  const csv = '﻿' + linhas.map(l => l.map(c => { const s = c == null ? '' : String(c); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = nome; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
const numCSV = v => v == null ? '' : String(Math.round(v * 10000) / 10000).replace('.', ',');
function csvInd(slug) {
  const i = IND[slug], V = ST.d.valores[slug] || {}, r = ST.d.referencias[slug] || {};
  baixar('pajeu-' + slug + '.csv', [['codigo_ibge', 'municipio', i.curto + ' (' + i.unidade + ')', 'ano', 'fonte']].concat(ST.d.municipios.map(m => [m.codigo, m.nome, numCSV(V[m.codigo]), i.ano, i.fonte]), [['26', 'Pernambuco', numCSV(r.PE), i.ano, ''], ['1', 'Brasil', numCSV(r.BR), i.ano, '']]));
}
function csvTodos(tema) {
  const l = ST.d.indicadores.filter(i => !tema || i.tema === tema);
  const cab = ['codigo_ibge', 'municipio'].concat(l.map(i => i.slug));
  baixar('pajeu-indicadores' + (tema ? '-' + tema : '') + '.csv', [cab, ['', 'unidade'].concat(l.map(i => i.unidade + ' (' + i.ano + ')'))].concat(ST.d.municipios.map(m => [m.codigo, m.nome].concat(l.map(i => numCSV((ST.d.valores[i.slug] || {})[m.codigo]))))));
}
function csvPlano() {
  const l = [['cidade', 'estrategia', 'fator', 'ods', 'eixo', 'nota', 'acao', 'prazo', 'quem_se_envolve']];
  territoriosRecorte().forEach(t => t.plano.forEach(p => l.push([t.nome, CAT[p.categoria], p.fator, p.ods || '', p.eixo ? ST.d.eixos[p.eixo - 1].nome : '', p.nota == null ? '' : p.nota, p.acao, p.prazo, p.responsavel])));
  baixar('plano-popular-' + ST.recorte + '.csv', l);
}
function csvEq() {
  const cs = codsRecorte();
  baixar('equipamentos-' + ST.recorte + '.csv', [['municipio', 'nome', 'tipo', 'endereco', 'telefone', 'longitude', 'latitude']].concat(ST.d.equipamentos.filter(e => cs.includes(e.mun)).map(e => [MUN[e.mun].nome, e.nome, e.ofertas.join(', '), e.end, e.tel, e.x, e.y])));
}

/* ---------------------------------------------------------------- escolher indicadores */
function abrirEscolha() {
  let dlg = $('#dlg-ind');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'dlg-ind'; document.body.appendChild(dlg); }
  dlg.innerHTML = '<form method="dialog" class="dl" id="form-ind"><h2>Escolher até 8 indicadores</h2><p class="small muted">A escolha fica guardada neste aparelho.</p><div class="opcs">'
    + ST.d.temas.map(t => { const l = ST.d.indicadores.filter(i => i.tema === t.chave); return l.length ? '<b class="small" style="padding:6px">' + esc(t.nome) + '</b>' + l.map(i => '<label><input type="checkbox" name="ind" value="' + i.slug + '"' + (ST.indKey.includes(i.slug) ? ' checked' : '') + '>' + esc(i.curto) + ' <span class="small muted">' + esc(i.ano) + '</span></label>').join('') : ''; }).join('')
    + '</div><p class="small" id="ind-conta" role="status"></p><div class="botoes"><button class="btn primario" value="ok">Usar estes</button><button class="btn" value="padrao">Voltar ao padrão</button><button class="btn" value="cancelar">Cancelar</button></div></form>';
  const atualizar = () => { const n = dlg.querySelectorAll('input:checked').length; $('#ind-conta').textContent = n + ' de 8 escolhidos'; dlg.querySelectorAll('input:not(:checked)').forEach(x => { x.disabled = n >= 8; }); };
  dlg.addEventListener('change', atualizar); atualizar();
  dlg.onclose = () => {
    if (dlg.returnValue === 'ok') { const v = [...dlg.querySelectorAll('input:checked')].map(x => x.value); if (v.length) ST.indKey = v; }
    else if (dlg.returnValue === 'padrao') ST.indKey = ST.d.padrao.slice();
    lsSet('cpm-sala-ind', ST.indKey); render();
  };
  dlg.showModal();
}

/* ---------------------------------------------------------------- render e eventos */
function aviso(t) { const el = document.createElement('div'); el.className = 'aviso'; el.setAttribute('role', 'status'); el.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:30'; el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 4000); }
function render() {
  const app = $('#app');
  if (ST.erro) { app.innerHTML = topo() + '<main><div class="aviso">' + esc(ST.erro) + '</div></main>'; return; }
  if (!ST.d) return;
  if (ST.aba !== 'mapa' && ST.mp.max) { ST.mp.max = false; document.documentElement.classList.remove('mapa-max'); }
  const foco = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.input : null;
  const corpo = { painel: viewPainel, dados: viewDados, mapa: viewMapa, tempo: viewTempo, sinais: viewSinais, resposta: viewResposta, ciclo: viewCiclo, mulher: viewMulher }[ST.aba]();
  app.innerHTML = topo() + '<main id="conteudo"><section class="abertura"><h1>Sala de Cooperação Social do Pajeú</h1><p class="lead">O que se sabe sobre o Pajeú, reunido em um lugar só, para a comunidade e a gestão decidirem juntas.</p></section>'
    + filtroCidades() + faixaRecorte() + abas() + '<div id="aba" class="conteudo">' + corpo + '</div></main>'
    + PARCEIROS + '<footer class="pe">Conecta Pajeú Mulher · Sala de Cooperação Social do Pajeú · página só de consulta, com dados públicos; as atualizações são feitas pela equipe de desenvolvimento. <a href="./">Página inicial</a><br>Desenvolvido por: Fernanda Machiner, Maria Eduarda Silva, Jeferson Martins de Castro</footer>';
  document.title = (ST.aba === 'mulher' ? 'Sala de Cooperação Social do Pajeú Mulher · ' : 'Sala de Cooperação Social do Pajeú · ') + nomeRecorte();
  if (ST.aba === 'mapa') montarEstudio();
  if (foco) { const el = document.querySelector('[data-input="' + foco + '"]'); if (el) { el.focus(); if (el.setSelectionRange && el.type === 'search') { const n = el.value.length; el.setSelectionRange(n, n); } } }
  if (ST.rolar) { ST.rolar = false; const a = $('nav.abas'); if (a && a.getBoundingClientRect().top < 0) a.scrollIntoView({ block: 'start' }); }
  const sel = document.querySelector('.fach[aria-pressed="true"]'); if (sel && sel.scrollIntoView && !ST.rolouRua) { ST.rolouRua = true; const f = $('.fachadas'); if (f) f.scrollLeft = Math.max(0, sel.offsetLeft - 20); }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, v = b.dataset.v;
  if (a === 'recorte') { e.preventDefault(); ST.rolouRua = true; ST.eixo = 0; ir({ recorte: v, item: ST.aba === 'dados' && ST.sub === 'indicadores' ? ST.item : '' }, true); }
  else if (a === 'aba') ir({ aba: v });
  else if (a === 'sub') ir({ aba: 'dados', sub: v });
  else if (a === 'ind') ir({ aba: 'dados', sub: 'indicadores', item: v });
  else if (a === 'tema') { ST.tema = v; render(); }
  else if (a === 'eixo') { ST.eixo = ST.eixo === +v ? 0 : +v; render(); }
  else if (a === 'catplano') { ST.catPlano = v; render(); }
  else if (a === 'statusresp') { ST.statusResp = v; render(); }
  else if (a === 'escolher') abrirEscolha();
  else if (a === 'subm') ir({ aba: 'mulher', subM: v });
  else if (a === 'adno') { ST.adNo = v ? +v : null; ST.adPer = ''; render(); }
  else if (a === 'adper') { ST.adPer = v; render(); }
  else if (a === 'mapa-ind') abrirNoMapa({ fonte: 'ind', ind: v, tipo: ST.mp.tipo === 'biv' || ST.mp.tipo === 'lado' ? 'coro' : ST.mp.tipo });
  else if (a === 'mapa-ad') { const [id, per] = v.split('|'); abrirNoMapa({ fonte: 'adapta', ad: +id, adPer: per ? per + '|' + (v.split('|')[2] || '') : '', tipo: 'coro', classif: 'fonte' }); }
  else if (a === 'mapa-biv') { const [x, y] = v.split('|'); abrirNoMapa({ fonte: 'ind', ind: x, ind2: y, tipo: 'biv' }); }
  else if (a === 'mapa-png') baixarPNG(1);
  else if (a === 'mapa-svg') baixarSVG(1);
  else if (a === 'mapa-geojson') baixarGeoJSON();
  else if (a === 'mapa-csv') csvMapa();
  else if (a === 'csv-tema') csvTodos(v);
  else if (a === 'csv-ind') csvInd(v);
  else if (a === 'csv-todos') csvTodos('');
  else if (a === 'csv-plano') csvPlano();
  else if (a === 'csv-eq') csvEq();
  else if (a === 'imprimir') window.print();
  else if (a === 'mapa-max-sair') maximizarMapa(false);
  else if (a === 'modo-tema') { if (window.TEMA) TEMA.alternar(); }
  else if (a === 'letra') { const g = document.documentElement.dataset.letra === 'grande'; if (g) delete document.documentElement.dataset.letra; else document.documentElement.dataset.letra = 'grande'; try { localStorage.setItem('cpm-letra', g ? 'normal' : 'grande'); } catch (x) {} render(); }
});
let tBusca = null;
document.addEventListener('input', e => {
  const k = e.target.dataset.input;
  if (k) { ST[k] = e.target.value; clearTimeout(tBusca); tBusca = setTimeout(render, e.target.tagName === 'SELECT' ? 0 : 250); }
});
document.addEventListener('change', e => {
  const c = e.target.dataset.camada;
  if (c) { ST.camadas[c] = e.target.checked; render(); return; }
  const k = e.target.dataset.mp;
  if (!k) return;
  const mp = ST.mp, t = e.target;
  if (k === 'adSetor') { const n = ST.ad.arvore.find(x => x.nivel === 2 && x.setor === +t.value && x.cenarios.length); if (n) { mp.ad = n.id; mp.adPer = ''; } }
  else if (k === 'ad') { mp.ad = +t.value; mp.adPer = ''; const n = ST.ad.no[mp.ad]; if (n && !n.cenarios.includes(mp.adPer2)) mp.adPer2 = n.cenarios[n.cenarios.length - 1]; }
  else mp[k] = t.type === 'checkbox' ? t.checked : (k === 'n' || k === 'opac') ? +t.value : t.value;
  if (k === 'fonte') { if (t.value === 'setor') mp.tipo = 'coro'; if (t.value === 'adapta' && mp.paleta === 'auto') mp.classif = 'fonte'; if (t.value !== 'adapta' && mp.classif === 'fonte') mp.classif = 'quantis'; }
  if (k === 'tipo' && t.value === 'lado' && mp.fonte === 'adapta' && ST.ad) { const n = ST.ad.no[mp.ad]; if (n && !n.cenarios.includes(mp.adPer2)) mp.adPer2 = n.cenarios[n.cenarios.length - 1]; }
  render();
});
// dica ao passar sobre o mapa e as barras
function dica(e) {
  const cont = e.target.closest && e.target.closest('.tem-dica');
  document.querySelectorAll('.tem-dica .dica').forEach(b => { if (!cont || b.parentNode !== cont) b.style.display = 'none'; });
  if (!cont) return;
  const alvo = e.target.closest('[data-dica]'), box = cont.querySelector('.dica');
  if (!box) return;
  if (!alvo) { box.style.display = 'none'; return; }
  const m = cont.getBoundingClientRect();
  box.textContent = alvo.dataset.dica; box.style.display = 'block';
  const x = (e.clientX || m.left + 20) - m.left, y = (e.clientY || m.top + 20) - m.top;
  box.style.left = Math.min(x + 14, m.width - box.offsetWidth - 6) + 'px'; box.style.top = Math.max(6, y - box.offsetHeight - 12) + 'px';
}
document.addEventListener('pointermove', dica);
document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') dica(e); });
document.addEventListener('mouseover', e => { const b = e.target.closest && e.target.closest('.barra[data-dica]'); if (b) b.title = b.dataset.dica; });
window.addEventListener('hashchange', () => { lerRota(); render(); });

// tema claro/escuro: redesenha (os mapas e gráficos usam as cores do tema)
window.addEventListener('temamudou', () => { if (ST.d) render(); });
try { if (localStorage.getItem('cpm-letra') === 'grande') document.documentElement.dataset.letra = 'grande'; } catch (e) {}
fetch('territorio/pajeu.json').then(r => { if (!r.ok) throw new Error('Erro ' + r.status); return r.json(); })
  .then(d => { ST.d = d; preparar(d); lerRota(); render(); })
  .catch(() => { ST.erro = 'Não foi possível carregar os dados da sala. Confira a conexão e recarregue a página.'; render(); });
})();
