'use strict';
/* Conecta Pajeú Mulher — Sala de Situação Territorial - Pajeú (página pública).
   Tudo o que se sabe sobre os 17 municípios do Sertão do Pajeú, em um lugar só:
   indicadores, mapa, diagnóstico, cartografia social e plano popular (Tabira e Solidão).
   Os dados vêm de territorio/pajeu.json (montado por ferramentas/sala-situacao/montar.py);
   os setores censitários, mais pesados, só são baixados quando o mapa precisa deles. */
(function () {
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TABIRA = 2614600, SOLIDAO = 2614402;
const MARK = '<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="11" fill="#23409A"/><path d="M9 40V22h4v-5h5v-5h12v5h5v5h4v18z" fill="#fff"/><path d="M19.5 40v-8a4.5 4.5 0 0 1 9 0v8z" fill="#E77F9A"/><rect x="12.5" y="26" width="4" height="5" rx="1" fill="#E9A72B"/><rect x="31.5" y="26" width="4" height="5" rx="1" fill="#4FB39E"/></svg>';
const CORES = ['anil', 'rosa', 'agua', 'ocre'], FORMAS = ['stp', 'arc', 'tri'];
const CAT = { resiliencia: 'Resiliência', ameaca: 'Ameaça', vulnerabilidade: 'Vulnerabilidade', incerteza: 'Incerteza' };
const CATS_EQ = [['saude', 'Saúde'], ['educacao', 'Educação'], ['assistencia', 'Assistência social'], ['cultura', 'Biblioteca'], ['superior', 'Ensino superior']];
const ABAS = [['Situação', [['painel', 'Painel'], ['dados', 'Dados e inteligência'], ['mapa', 'Mapa'], ['tempo', 'Linha do tempo']]], ['Ciclo', [['sinais', 'Sinais'], ['resposta', 'Resposta'], ['ciclo', 'Ciclo']]]];
const SUBS = [['onde', 'Onde estamos'], ['fatores', 'Fatores (6 eixos)'], ['indicadores', 'Indicadores territoriais'], ['diagnostico', 'Diagnóstico'], ['cartografia', 'Cartografia social'],
  ['primarios', 'Dados primários'], ['plano', 'Plano popular'], ['estudos', 'Estudos e documentos'], ['contexto', 'Contexto regional'], ['fontes', 'Fontes e proveniência'], ['conferencia', 'Conferência dos dados'], ['exportar', 'Exportar']];
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

const ST = { d: null, set: null, setCarregando: false, erro: '', recorte: 'tabira-solidao', aba: 'painel', sub: 'onde', item: '',
  tema: '', busca: '', eixo: 0, catPlano: '', buscaPlano: '', buscaEq: '', mapaInd: 'ips', mapaSet: 'rm', mapaTudo: false,
  camadas: { saude: true, educacao: true, assistencia: true, cultura: true, superior: true, setores: true }, statusResp: '' };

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
  ST.item = p[3] || '';
}
function ir(parcial, semRolar) {
  const n = Object.assign({ recorte: ST.recorte, aba: ST.aba, sub: ST.sub, item: '' }, parcial);
  let h = '#/' + n.recorte + '/' + n.aba;
  if (n.aba === 'dados') h += '/' + n.sub + (n.item ? '/' + encodeURIComponent(n.item) : '');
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
  return '<div class="util"><div class="util-in"><span><a href="tel:192">SAMU <b>192</b></a><a href="tel:180">Central da Mulher <b>180</b></a><a href="tel:190">Polícia <b>190</b></a></span><span>Página pública, sem cadastro</span></div></div>'
    + rua(44, 8, 'rua-m') + rua(52, 18, 'rua-d')
    + '<header class="topo"><div class="topo-in"><a class="brand" href="./" title="Ir para o Conecta Pajeú Mulher">' + MARK + '<div><b>Conecta Pajeú Mulher</b><span>Sala de Situação Territorial</span></div></a>'
    + '<button class="btn sm letra" data-act="letra" aria-pressed="' + grande + '" aria-label="Letra maior">A+</button><a class="btn sm" href="./">Voltar ao Conecta</a></div></header>';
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
    + g[1].map(a => '<button class="aba" data-act="aba" data-v="' + a[0] + '"' + (ST.aba === a[0] ? ' aria-current="page"' : '') + '>' + a[1] + '</button>').join('') + '</div></div>').join('') + '</nav>';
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
const VERIF = { conferido: ['✓', 'Conferido', 'melhor'], 'conferido internamente': ['✓', 'Conferido na base', 'igual'], corrigido: ['↺', 'Corrigido', 'aviso-c'], oficial: ['✓', 'Fonte oficial', 'melhor'], nao_conferido: ['?', 'Não conferido', 'igual'], retirado: ['×', 'Retirado', 'pior'] };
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
  const linhas = cs.length <= 3 ? cs.map((c, i) => ({ nome: MUN[c].nome, pts: serieDe(ind, String(c)), cor: cores[i] })).filter(l => l.pts) : [];
  const pe = serieDe(ind, 'PE'); if (pe && ind.agregacao !== 'extensivo') linhas.push({ nome: 'Pernambuco', pts: pe, cor: 'var(--fg)', tracejado: true });
  if (!linhas.length) return '<p class="small muted">Há série anual por município: escolha um município ou Tabira e Solidão para ver as linhas.</p>';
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
  return '<div class="pilulas">' + pil(ts.length, 'Cartografia social') + pil(ts.length, 'Diagnóstico participativo') + pil(ts.length, 'Plano popular') + pil(true, Object.keys(ST.d.valores).length + ' indicadores') + pil(true, 'Mapa com setores censitários') + pil(est.length, est.length + ' estudos e documentos') + '</div>'
    + '<div class="botoes">' + ts.map(t => '<a class="btn sm" href="' + esc(t.documento) + '" target="_blank" rel="noopener">Plano popular de ' + esc(t.nome) + ' (PDF)</a>').join('')
    + '<button class="btn sm" data-act="sub" data-v="estudos">Estudos e documentos</button><button class="btn sm" data-act="aba" data-v="mapa">Abrir o mapa</button></div>';
}
function viewPainel() {
  const cs = codsRecorte(), c = contagens(cs);
  const niveis = ['Normalidade', 'Informação', 'Atenção', 'Alerta', 'Emergência'];
  const cards = ST.indKey.map(s => IND[s]).filter(Boolean).map(i => cartaoInd(i, cs)).join('');
  return '<section class="bloco"><div class="cab"><h2>Como o território se organiza</h2></div><p class="desc">O caminho que a comunidade e a gestão percorrem juntas, do encontro até a mobilização.' + (c.ts.length ? '' : ' Em ' + esc(nomeRecorte()) + ' a cartografia social ainda não foi feita: hoje ela existe para Tabira e Solidão.') + '</p>' + trilha(cs) + '</section>'
    + '<div class="grade g2"><section class="bloco"><h2>Alertas</h2><div class="semaforo" role="img" aria-label="Nível atual: Normalidade">' + niveis.map((n, i) => '<span class="nivel' + (i === 0 ? ' atual' : '') + '">' + n + '</span>').join('') + '</div>'
    + '<p class="small">Nenhum alerta em vigor foi lançado nesta sala. Avisos oficiais de chuva e seca são da <a href="https://www.apac.pe.gov.br/" target="_blank" rel="noopener">APAC</a>; em desastre, Defesa Civil <a href="tel:199">199</a>.</p>'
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
  const n = { indicadores: ST.d.indicadores.length, estudos: ST.d.estudos.length };
  const nav = '<nav class="subnav" aria-label="Dados e inteligência">' + SUBS.map(s => '<button data-act="sub" data-v="' + s[0] + '"' + (ST.sub === s[0] ? ' aria-current="page"' : '') + '>' + s[1] + (n[s[0]] ? '<span class="n">' + n[s[0]] + '</span>' : '') + '</button>').join('') + '</nav>';
  const f = { onde: subOnde, fatores: subFatores, indicadores: subIndicadores, diagnostico: subDiagnostico, cartografia: subCartografia, primarios: subPrimarios, plano: subPlano, estudos: subEstudos, contexto: subContexto, fontes: subFontes, conferencia: subConferencia, exportar: subExportar }[ST.sub] || subOnde;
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
    + '<div class="info">Sinais de vigilância comunitária (relatos de agravos, rumores, demandas) ainda não são coletados nesta sala. Quando a equipe começar, eles aparecem na aba Sinais, sem identificar quem relatou.</div></section>'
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
  const ordem = ['corrigido', 'conferido', 'oficial', 'conferido internamente', 'nao_conferido'];
  const TIT = { corrigido: 'Corrigidos com a fonte oficial', conferido: 'Conferidos com uma segunda fonte', oficial: 'Baixados direto da fonte oficial', 'conferido internamente': 'Conferidos na própria base (contas refeitas)', nao_conferido: 'Ainda não conferidos' };
  const grupo = st => { const l = ST.d.indicadores.filter(i => (i.verificacao || {}).status === st); return l.length ? '<details class="it"' + (st === 'corrigido' ? ' open' : '') + '><summary><span><b>' + TIT[st] + '</b> <span class="muted">(' + l.length + ')</span></span>' + seloVerif(l[0]) + '</summary><div class="corpo"><div class="tab-wrap"><table><thead><tr><th>Indicador</th><th>Tabira</th><th>Solidão</th><th>O que foi feito</th></tr></thead><tbody>'
    + l.map(i => '<tr><td><button class="linkbtn" data-act="ind" data-v="' + i.slug + '">' + esc(i.curto) + '</button><br><span class="small muted">' + esc(i.ano) + ' · ' + esc(i.fonte) + '</span></td><td class="n">' + fmt(i, (ST.d.valores[i.slug] || {})[TABIRA]) + '</td><td class="n">' + fmt(i, (ST.d.valores[i.slug] || {})[SOLIDAO]) + '</td><td class="small">' + esc(i.verificacao.texto) + '</td></tr>').join('') + '</tbody></table></div></div></details>' : ''; };
  return '<section class="bloco"><h2>Conferência dos dados</h2><p class="desc">Cada indicador foi comparado com a fonte oficial (IBGE, INEP, Ministério da Saúde) ou teve as contas refeitas a partir dos números de origem. Onde havia diferença, vale a fonte oficial. Conferência feita em ' + dataBR(c.feita_em) + '.</p>'
    + '<div class="contas">' + conta(n.corrigido || 0, 'corrigidos', 'var(--ocre)') + conta((n.conferido || 0) + (n.oficial || 0), 'conferidos ou oficiais', 'var(--agua)') + conta(n['conferido internamente'] || 0, 'com as contas refeitas', 'var(--anil)') + conta(n.nao_conferido || 0, 'ainda não conferidos', 'var(--line-strong)') + '</div>'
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

/* ---------------------------------------------------------------- mapa */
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
function quebras(vals, n) {
  const v = vals.filter(x => x != null).sort((a, b) => a - b);
  if (!v.length) return [];
  const q = []; for (let i = 1; i < n; i++) q.push(v[Math.min(v.length - 1, Math.floor(i * v.length / n))]);
  return [...new Set(q)];
}
const classe = (v, q) => { if (v == null) return 0; let i = 0; while (i < q.length && v >= q[i]) i++; return i + 1; };
const SIMB = { saude: 'c', educacao: 'q', assistencia: 'd', cultura: 't', superior: 'e' };
function simbolo(tipo, x, y, r) {
  if (tipo === 'q') return '<rect x="' + (x - r) + '" y="' + (y - r) + '" width="' + 2 * r + '" height="' + 2 * r + '"';
  if (tipo === 'd') return '<path d="M' + x + ' ' + (y - r * 1.3) + 'L' + (x + r * 1.3) + ' ' + y + 'L' + x + ' ' + (y + r * 1.3) + 'L' + (x - r * 1.3) + ' ' + y + 'Z"';
  if (tipo === 't') return '<path d="M' + x + ' ' + (y - r * 1.3) + 'L' + (x + r * 1.2) + ' ' + (y + r) + 'L' + (x - r * 1.2) + ' ' + (y + r) + 'Z"';
  if (tipo === 'e') return '<path d="M' + (x - r) + ' ' + (y - r) + 'L' + (x + r) + ' ' + (y + r) + 'M' + (x + r) + ' ' + (y - r) + 'L' + (x - r) + ' ' + (y + r) + '" stroke-width="3" style="stroke:var(--k)"';
  return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"';
}
const iconeLeg = (cat) => { const t = SIMB[cat]; return '<svg class="forma" viewBox="0 0 14 14" aria-hidden="true" style="--k:var(--k-' + cat + ')">' + simbolo(t, 7, 7, 5) + ' fill="var(--k-' + cat + ')"/></svg>'; };
function viewMapa() {
  const cs = codsRecorte(), P = projecao();
  const ind = IND[ST.mapaInd] || IND.ips, V = ST.d.valores[ind.slug] || {};
  const q = quebras(ST.d.municipios.map(m => V[m.codigo]), 5);
  const usarSet = ST.camadas.setores && ST.recorte !== 'pajeu';
  if (usarSet && !ST.set && !ST.setCarregando) carregarSetores();
  // enquadramento
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  (ST.mapaTudo ? ST.d.municipios : cs.map(c => MUN[c])).forEach(m => m.geom.forEach(a => a.forEach(([x, y]) => { const [px, py] = P.p(x, y); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); })));
  const pad = Math.max(x1 - x0, y1 - y0) * 0.06, vb = [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad];
  // proporção entre 2:1 e 5:4, para o mapa caber na tela sem sobra
  if (vb[3] > vb[2] * 0.8) { const w = vb[3] / 0.8; vb[0] -= (w - vb[2]) / 2; vb[2] = w; }
  if (vb[3] < vb[2] * 0.5) { const h = vb[2] * 0.5; vb[1] -= (h - vb[3]) / 2; vb[3] = h; }
  const px = vb[2] / Math.max(300, Math.min(820, (window.innerWidth || 1000) - (window.innerWidth >= 960 ? 420 : 34))); // unidades do mapa por pixel de tela
  let svg = '<svg viewBox="' + vb.map(v => v.toFixed(1)).join(' ') + '" role="img" aria-label="Mapa de ' + esc(nomeRecorte()) + '">';
  ST.d.municipios.forEach(m => {
    const c = usarSet ? (cs.includes(m.codigo) ? 'var(--surface)' : 'var(--surface-2)') : V[m.codigo] == null ? 'var(--surface-2)' : 'var(--q' + Math.max(1, classe(V[m.codigo], q)) + ')';
    svg += '<path class="mun' + (cs.includes(m.codigo) ? ' sel' : '') + '" d="' + caminho(m.geom) + '" style="fill:' + c + '" data-act="recorte" data-v="' + m.slug + '" data-dica="' + esc(m.nome + ': ' + ind.curto + ' ' + fmt(ind, V[m.codigo])) + '"><title>' + esc(m.nome) + '</title></path>';
  });
  let qs = [];
  if (usarSet && ST.set) {
    const campo = ST.mapaSet, ss = ST.set.setores.filter(s => cs.includes(s.m));
    const val = s => campo === 'dens' ? (s.pop && s.dom ? s.pop / s.dom : null) : s[campo];
    qs = quebras(ss.map(val), 5);
    ss.forEach(s => { const v = val(s); svg += '<path class="set" d="' + caminho(s.g) + '" style="fill:' + (v == null ? 'var(--surface-2)' : 'var(--q' + classe(v, qs) + ')') + '" data-dica="' + esc('Setor ' + s.c + ' (' + (s.s === 'U' ? 'urbano' : 'rural') + ') · ' + fmtN(s.pop) + ' moradores · ' + fmtN(s.dom) + ' domicílios' + (s.rm != null ? ' · renda média do responsável R$ ' + fmtN(s.rm) : '')) + '"/>'; });
    ST.d.municipios.filter(m => cs.includes(m.codigo)).forEach(m => { svg += '<path d="' + caminho(m.geom) + '" fill="none" style="stroke:var(--fg);stroke-width:2.4;vector-effect:non-scaling-stroke;pointer-events:none"/>'; });
  }
  const eq = ST.d.equipamentos.filter(e => ST.camadas[e.cat] && (ST.recorte === 'pajeu' || cs.includes(e.mun)));
  const r = (ST.recorte === 'pajeu' || ST.mapaTudo ? 3.2 : 5.5) * px;
  eq.forEach(e => { const [x, y] = P.p(e.x, e.y); svg += simbolo(SIMB[e.cat], +x.toFixed(1), +y.toFixed(1), +r.toFixed(2)) + ' class="pt" style="fill:var(--k-' + e.cat + ');--k:var(--k-' + e.cat + ')" data-dica="' + esc(e.nome + ' · ' + e.ofertas.join(', ') + (e.end ? ' · ' + e.end : '') + (e.tel ? ' · ' + e.tel : '') + (e.aprox ? ' · localização aproximada: o ponto do cadastro cai fora do município' : '')) + '"/>'; });
  ST.d.municipios.forEach(m => { const [x, y] = P.p(m.centro[0], m.centro[1]); if (x < vb[0] || x > vb[0] + vb[2] || y < vb[1] || y > vb[1] + vb[3]) return; svg += '<text class="rot' + (m.destaque ? ' dest' : '') + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="middle" style="font-size:' + ((m.destaque ? 14 : 12) * px).toFixed(2) + 'px;stroke-width:' + (3 * px).toFixed(2) + 'px">' + esc(m.nome) + '</text>'; });
  svg += '</svg>';
  const escala = (lista, rot, fmtv) => '<div class="escala">' + rot + [0, ...lista].map((v, i) => '<div><i style="background:var(--q' + (i + 1) + ')"></i>' + (i === 0 ? 'até ' + fmtv(lista[0]) : i === lista.length ? fmtv(v) + ' ou mais' : fmtv(v) + ' a ' + fmtv(lista[i])) + '</div>').join('') + '</div>';
  const indSel = '<label class="sr" for="mapa-ind">Indicador dos municípios</label><select id="mapa-ind" class="in" data-input="mapaInd">' + ST.d.temas.map(t => '<optgroup label="' + esc(t.nome) + '">' + ST.d.indicadores.filter(i => i.tema === t.chave).map(i => '<option value="' + i.slug + '"' + (i.slug === ind.slug ? ' selected' : '') + '>' + esc(i.curto) + '</option>').join('') + '</optgroup>').join('') + '</select>';
  const camadas = CATS_EQ.map(([k, n]) => '<label><input type="checkbox" data-camada="' + k + '"' + (ST.camadas[k] ? ' checked' : '') + '>' + iconeLeg(k) + n + ' <span class="muted small">' + ST.d.equipamentos.filter(e => e.cat === k && (ST.recorte === 'pajeu' || cs.includes(e.mun))).length + '</span></label>').join('');
  const setSel = '<label class="sr" for="mapa-set">Variável dos setores</label><select id="mapa-set" class="in" data-input="mapaSet"><option value="rm"' + (ST.mapaSet === 'rm' ? ' selected' : '') + '>Renda média do responsável</option><option value="rmd"' + (ST.mapaSet === 'rmd' ? ' selected' : '') + '>Renda mediana do responsável</option><option value="pop"' + (ST.mapaSet === 'pop' ? ' selected' : '') + '>Moradores</option><option value="dom"' + (ST.mapaSet === 'dom' ? ' selected' : '') + '>Domicílios</option><option value="dens"' + (ST.mapaSet === 'dens' ? ' selected' : '') + '>Moradores por domicílio</option></select>';
  const fmtSet = v => ST.mapaSet === 'dens' ? fmtN(v, 1) : (ST.mapaSet[0] === 'r' ? 'R$ ' : '') + fmtN(v);
  const lista = eq.filter(e => !ST.buscaEq || (e.nome + ' ' + e.ofertas.join(' ') + ' ' + e.end).toLowerCase().includes(ST.buscaEq.toLowerCase()));
  return '<div class="mapa-wrap"><div class="mapa tem-dica" id="mapa">' + svg + '<div class="dica" role="status"></div>' + (usarSet && !ST.set ? '<p class="small muted" style="position:absolute;left:12px;bottom:8px;margin:0">Carregando setores censitários…</p>' : '') + '</div>'
    + '<div class="painel-mapa"><fieldset><legend>Municípios</legend>' + (usarSet ? '<p class="small muted" style="margin:0">Com os setores ligados, a cor do mapa mostra os setores. Desligue para colorir os municípios por indicador.</p>' : indSel + escala(q, '', v => fmt(ind, v))) + (usarSet ? '' : '<span class="small muted">' + esc(ind.unidade) + ', ' + esc(ind.ano) + ' · ' + esc(ind.fonte) + '</span>') + '</fieldset>'
    + (ST.recorte !== 'pajeu' ? '<fieldset><legend>Setores censitários</legend><label><input type="checkbox" data-camada="setores"' + (ST.camadas.setores ? ' checked' : '') + '>Mostrar setores (Censo 2022)</label>' + (ST.camadas.setores ? setSel + (qs.length ? escala(qs, '', fmtSet) : '') : '') + '</fieldset>' : '')
    + '<fieldset><legend>Equipamentos públicos</legend>' + camadas + '</fieldset>'
    + '<button class="btn sm" data-act="mapa-tudo">' + (ST.mapaTudo ? 'Aproximar de ' + esc(nomeRecorte()) : 'Ver o Pajeú inteiro') + '</button>'
    + '<p class="small muted">Toque num município para escolhê-lo. Passe o dedo ou o mouse sobre os pontos para ver endereço e telefone.</p></div></div>'
    + '<section class="bloco"><div class="cab"><h2>Equipamentos em ' + esc(nomeRecorte()) + '</h2><button class="btn sm" data-act="csv-eq">Baixar CSV</button></div><label class="sr" for="busca-eq">Buscar equipamento</label><input id="busca-eq" class="in" type="search" placeholder="Buscar por nome, tipo ou rua" value="' + esc(ST.buscaEq) + '" data-input="buscaEq" style="max-width:420px">'
    + '<div class="tab-wrap"><table><thead><tr><th>Nome</th><th>Tipo</th><th>Município</th><th>Endereço</th><th>Telefone</th></tr></thead><tbody>' + lista.slice(0, 300).map(e => '<tr><td>' + iconeLeg(e.cat) + ' ' + esc(e.nome) + '</td><td>' + esc(e.ofertas.join(', ')) + '</td><td>' + esc(MUN[e.mun].nome) + '</td><td>' + esc(e.end) + '</td><td>' + (e.tel ? '<a href="tel:' + esc(e.tel.replace(/\D/g, '')) + '">' + esc(e.tel) + '</a>' : '') + '</td></tr>').join('') + '</tbody></table></div>'
    + (lista.length > 300 ? '<p class="small muted">Mostrando 300 de ' + lista.length + '. Use a busca ou baixe o CSV.</p>' : '') + '</section>'
    + '<section class="bloco"><h2>Tabela do mapa</h2><div class="tab-wrap"><table><thead><tr><th>Município</th><th class="n">' + esc(ind.curto) + '</th></tr></thead><tbody>' + ST.d.municipios.map(m => '<tr' + (cs.includes(m.codigo) ? ' class="dest"' : '') + '><td>' + esc(m.nome) + '</td><td class="n">' + fmt(ind, V[m.codigo]) + '</td></tr>').join('') + '</tbody></table></div></section>';
}
async function carregarSetores() {
  ST.setCarregando = true;
  try { const r = await fetch('territorio/pajeu-setores.json'); if (!r.ok) throw new Error(r.status); ST.set = await r.json(); }
  catch (e) { ST.camadas.setores = false; aviso('Não foi possível carregar os setores censitários agora.'); }
  ST.setCarregando = false; if (ST.aba === 'mapa') render();
}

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
    + '<div class="info">Sinais de vigilância comunitária ainda não são coletados nesta sala. Os sinais acima vêm da oficina de cartografia social de 2025.</div>';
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
  return '<section class="bloco"><h2>Resposta: as ações e os prazos</h2><p class="desc">Cada ação do plano popular com o prazo que foi combinado. O status compara o prazo com a data de hoje: ele não diz se a ação foi feita. Quem acompanha o plano pode trazer a devolutiva para a próxima carga desta sala.</p>'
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
    + '<section class="bloco"><h2>Como participar</h2><div class="prosa"><p>As ações do plano popular são levadas às reuniões das associações, aos conselhos municipais, às secretarias e à câmara. Para saber onde está cada uma, procure a associação da sua comunidade, o CRAS ou a secretaria citada como responsável.</p><p>Nesta sala nenhum dado pessoal é coletado. Para falar com a equipe de saúde, use o <a href="./">Conecta Pajeú Mulher</a>.</p></div></section>';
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
function csvTodos() {
  const cab = ['codigo_ibge', 'municipio'].concat(ST.d.indicadores.map(i => i.slug));
  baixar('pajeu-indicadores.csv', [cab, ['', 'unidade'].concat(ST.d.indicadores.map(i => i.unidade + ' (' + i.ano + ')'))].concat(ST.d.municipios.map(m => [m.codigo, m.nome].concat(ST.d.indicadores.map(i => numCSV((ST.d.valores[i.slug] || {})[m.codigo]))))));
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
  const foco = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.input : null;
  const corpo = { painel: viewPainel, dados: viewDados, mapa: viewMapa, tempo: viewTempo, sinais: viewSinais, resposta: viewResposta, ciclo: viewCiclo }[ST.aba]();
  app.innerHTML = topo() + '<main id="conteudo"><section class="abertura"><h1>Sala de Situação Territorial - Pajeú</h1><p class="lead">O que se sabe sobre o Pajeú, reunido em um lugar só, para a comunidade e a gestão decidirem juntas.</p></section>'
    + filtroCidades() + faixaRecorte() + abas() + '<div id="aba" class="conteudo">' + corpo + '</div></main>'
    + '<footer class="pe">Conecta Pajeú Mulher · Sala de Situação Territorial · dados públicos, sem coleta de dados pessoais. <a href="./">Página inicial</a></footer>';
  document.title = 'Sala de Situação Territorial - Pajeú · ' + nomeRecorte();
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
  else if (a === 'mapa-tudo') { ST.mapaTudo = !ST.mapaTudo; render(); }
  else if (a === 'csv-ind') csvInd(v);
  else if (a === 'csv-todos') csvTodos();
  else if (a === 'csv-plano') csvPlano();
  else if (a === 'csv-eq') csvEq();
  else if (a === 'imprimir') window.print();
  else if (a === 'letra') { const g = document.documentElement.dataset.letra === 'grande'; if (g) delete document.documentElement.dataset.letra; else document.documentElement.dataset.letra = 'grande'; try { localStorage.setItem('cpm-letra', g ? 'normal' : 'grande'); } catch (x) {} render(); }
});
let tBusca = null;
document.addEventListener('input', e => {
  const k = e.target.dataset.input;
  if (k) { ST[k] = e.target.value; clearTimeout(tBusca); tBusca = setTimeout(render, e.target.tagName === 'SELECT' ? 0 : 250); }
});
document.addEventListener('change', e => {
  const c = e.target.dataset.camada;
  if (c) { ST.camadas[c] = e.target.checked; render(); }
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

try { if (localStorage.getItem('cpm-letra') === 'grande') document.documentElement.dataset.letra = 'grande'; } catch (e) {}
fetch('territorio/pajeu.json').then(r => { if (!r.ok) throw new Error('Erro ' + r.status); return r.json(); })
  .then(d => { ST.d = d; preparar(d); lerRota(); render(); })
  .catch(() => { ST.erro = 'Não foi possível carregar os dados da sala. Confira a conexão e recarregue a página.'; render(); });
})();
