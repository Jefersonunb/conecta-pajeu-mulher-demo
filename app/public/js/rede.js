'use strict';
/* Conecta Pajeú Mulher — rede de proteção, cidadania e participação social (v1.15).
   Lado público e Portal: "Direitos e rede de proteção" (qual porta procurar e serviços), "Participe"
   (consultas, avaliação dos serviços, propostas com devolutiva, agenda dos conselhos) e, para a mulher
   logada, os encaminhamentos dela com a opção de retirar a autorização.
   Equipe: encaminhamento ao CRAS/CREAS com consentimento, comunicação à autoridade policial (Lei 13.931/2019),
   rede de serviços, participação (moderação) e relatório agregado. CRAS/CREAS: encaminhamentos recebidos. */
const RD = { sv: null, svTodos: null, enc: null, encPac: {}, com: null, comPac: {}, pend: null, rel: null, part: null, partG: null, meus: null };
const RD_TIPOS_TEL = s => [s.tel, s.whatsapp ? 'WhatsApp ' + s.whatsapp : ''].filter(Boolean).join(' · ');
const rdTel = t => { const d = String(t || '').split('/')[0].replace(/\D/g, ''); return d.length >= 3 ? 'tel:' + d : null; };
const RD_ST = { enviado: ['t-alta', 'Aguardando o serviço'], orientado: ['t-baixa', 'Orientada'], recebido: ['t-agendado', 'Recebido'], acompanhamento: ['t-pec', 'Em acompanhamento'], concluido: ['t-pec', 'Concluído'], nao_localizada: ['t-media', 'Sem contato'], recusado: ['t-baixa', 'Não quis'], revogado: ['t-baixa', 'Autorização retirada'], cancelado: ['t-baixa', 'Cancelado'] };
const rdTag = st => { const x = RD_ST[st] || ['t-baixa', st]; return '<span class="tag ' + x[0] + '">' + esc(x[1]) + '</span>'; };
const rdMunNome = cod => { const u = Object.values(typeof UNIDADES !== 'undefined' ? UNIDADES : {}).find(x => x.ibge === String(cod)); return u ? u.municipio : (RD_MUN[String(cod)] || ''); };
const RD_MUN = { '2600104': 'Afogados da Ingazeira', '2602506': 'Brejinho', '2603405': 'Calumbi', '2603900': 'Carnaíba', '2605608': 'Flores', '2606903': 'Iguaracy', '2607109': 'Ingazeira', '2607703': 'Itapetim', '2611533': 'Quixaba', '2612471': 'Santa Cruz da Baixa Verde', '2612802': 'Santa Terezinha', '2613602': 'São José do Egito', '2613909': 'Serra Talhada', '2614402': 'Solidão', '2614600': 'Tabira', '2615706': 'Triunfo', '2615904': 'Tuparetama' };
const rdErro = e => '<div class="banner warn" role="alert">' + esc(msgErro(e)) + '</div>';
const rdD = (k, ini) => (UI.draft[k] = UI.draft[k] || ini());

/* ---------- carregamento ---------- */
async function rdCarregar(chave, caminho, depois) {
  if (RD['_c_' + chave]) return; RD['_c_' + chave] = true;
  try { RD[chave] = await api('GET', caminho); if (depois) depois(RD[chave]); } catch (e) { RD[chave] = { erro: msgErro(e) }; }
  RD['_c_' + chave] = false; scheduleRender();
}
const rdServicos = () => { if (!RD.sv) rdCarregar('sv', 'rede/servicos'); return RD.sv && !RD.sv.erro ? RD.sv : null; };
function rdRecarregar(...chaves) { for (const k of chaves) RD[k] = null; RD.encPac = {}; RD.comPac = {}; render(); }
setInterval(() => { if (S.eu && S.eu.perfil !== 'cidada' && S.online && rolesPermitidos().includes('rede')) { RD.pend = null; rdCarregar('pend', 'rede/pendencias'); } }, 120000);

/* ---------- cartão de serviço e guia "qual porta procurar" ---------- */
function rdCartaoServico(s, tipos) {
  const t = (tipos || {})[s.tipo] || {};
  const tel = rdTel(s.tel);
  return '<div class="item rd-sv"><div class="grow stack" style="gap:2px"><div class="t">' + esc(s.nome) + '</div>'
    + '<div class="small muted">' + esc(t.longo || t.nome || '') + (s.abrange ? ' · atende ' + esc(s.abrange) : s.mun ? ' · ' + esc(rdMunNome(s.mun)) : '') + '</div>'
    + (s.end ? '<div class="small">' + esc(s.end) + '</div>' : '')
    + (s.tel && String(s.tel).includes('/') ? '<div class="small num">Telefones: ' + esc(s.tel) + '</div>' : '')
    + (s.horario ? '<div class="small">' + esc(s.horario) + '</div>' : '')
    + (s.obs ? '<div class="small muted">' + esc(s.obs) + '</div>' : '')
    + (s.conferir && !s.tel ? '<div class="small muted">Telefone a confirmar com a prefeitura.</div>' : '')
    + '</div><div class="rd-sv-acoes">'
    + (tel ? '<a class="btn primary sm" href="' + tel + '" aria-label="Ligar para ' + esc(s.nome) + '">' + ico('telefone', 16) + ' ' + esc(String(s.tel).split('/')[0].trim()) + '</a>' : '')
    + (s.whatsapp ? '<a class="btn ghost sm" href="https://wa.me/55' + esc(String(s.whatsapp).replace(/\D/g, '')) + '" target="_blank" rel="noopener">' + ico('whatsapp', 16) + ' WhatsApp</a>' : '')
    + (s.site ? '<a class="btn ghost sm" href="' + esc(s.site) + '" target="_blank" rel="noopener">Site</a>' : '')
    + (s.lat && s.lon ? '<a class="btn ghost sm" href="https://www.openstreetmap.org/?mlat=' + s.lat + '&mlon=' + s.lon + '#map=17/' + s.lat + '/' + s.lon + '" target="_blank" rel="noopener">Como chegar</a>' : '')
    + '</div></div>';
}
function rdFiltrarMun(lista, mun) { return lista.filter(s => !s.mun || s.mun === mun || (s.abrange && s.tipo !== 'cras' && s.tipo !== 'creas' && s.tipo !== 'conselho_tutelar')); }
function viewRedeDireitos(logada) {
  const R = rdServicos();
  const d = rdD('rdGuia', () => ({ porta: '', mun: '2614600' }));
  let h = '<div class="stack"><h1 class="ola">Direitos e rede de proteção</h1><p class="muted" style="margin:0">Onde buscar ajuda em Tabira, Solidão e no Pajeú: assistência social, delegacia, Defensoria, Ministério Público e canais nacionais. Os serviços são gratuitos.</p></div>';
  if (!R) return h + (RD.sv && RD.sv.erro ? rdErro(RD.sv.erro) : '<div class="loading" role="status">Carregando…</div>');
  if (logada) h += rdMeusEncaminhamentos();
  h += '<section class="card stack"><h2>O que você precisa?</h2><div class="rd-portas">' + R.portas.map(p => '<button type="button" class="rd-porta' + (d.porta === p.id ? ' on' : '') + (p.id === 'perigo' ? ' urg' : '') + '" data-act="rd-porta" data-v="' + p.id + '" aria-pressed="' + (d.porta === p.id) + '">' + esc(p.titulo) + '</button>').join('') + '</div>'
    + '<label class="f" style="max-width:340px">Sua cidade<select class="in" data-bind="rdGuia.mun" data-act="rerender">' + Object.entries(RD_MUN).sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => '<option value="' + k + '"' + (k === d.mun ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label></section>';
  const lista = rdFiltrarMun(R.servicos, d.mun);
  if (d.porta) {
    const p = R.portas.find(x => x.id === d.porta);
    const svs = p.tipos.flatMap(t => lista.filter(s => s.tipo === t));
    h += '<section class="card stack" aria-live="polite"><h2>' + esc(p.titulo) + '</h2><p style="margin:0">' + esc(p.texto) + '</p><div class="list">' + svs.map(s => rdCartaoServico(s, R.tipos)).join('') + '</div></section>';
  } else {
    const grupos = ['emergencia', 'cras', 'creas', 'deam', 'delegacia', 'defensoria', 'mp', 'judiciario', 'conselho_tutelar', 'linha', 'ouvidoria'];
    h += grupos.map(g => { const svs = lista.filter(s => s.tipo === g); return svs.length ? '<section class="card stack"><h2>' + esc((R.tipos[g] || {}).longo || (R.tipos[g] || {}).nome || g) + '</h2><p class="small muted" style="margin:0">' + esc((R.tipos[g] || {}).oque || '') + '</p><div class="list">' + svs.map(s => rdCartaoServico(s, R.tipos)).join('') + '</div></section>' : ''; }).join('');
  }
  h += '<p class="small muted">Endereços e telefones conferidos em 30/11/2026. Os serviços marcados "a confirmar" ainda estão sendo checados com as prefeituras. <button class="linkbtn" data-act="' + (logada ? 'portal-aba' : 'login-modo') + '" data-v="saiba">Leia: medida protetiva e CadÚnico</button></p>';
  return h;
}
function rdMeusEncaminhamentos() {
  if (!RD.meus) { rdCarregar('meus', 'portal/rede'); return ''; }
  if (RD.meus.erro) return rdErro(RD.meus.erro);
  const l = RD.meus.encaminhamentos || [];
  if (!l.length) return '';
  return '<section class="card stack"><h2>Meus encaminhamentos</h2><p class="small muted" style="margin:0">A sua unidade de saúde encaminhou você a estes serviços. Você pode retirar a autorização a qualquer momento: os seus dados de contato saem do registro do serviço.</p><div class="list">'
    + l.map(e => '<div class="item"><div class="grow"><div class="t">' + esc(e.servicoNome) + '</div><div class="small muted">' + esc(e.categoriaNome || '') + ' · ' + fmtD(e.criado) + '</div>'
      + (e.modo === 'enviado' ? '<div class="small">Dados enviados: ' + [e.compartilhado.nome ? 'nome' : '', e.compartilhado.telefone ? 'telefone e melhor horário' : ''].filter(Boolean).join(' e ') + (e.compartilhado.nome || e.compartilhado.telefone ? '' : 'nenhum') + '</div>' : '<div class="small">Só orientação: nenhum dado foi enviado.</div>') + '</div>'
      + '<div class="stack" style="gap:6px;align-items:flex-end">' + rdTag(e.status) + (e.podeRevogar ? (RD.confRev === e.id ? '<button class="btn danger sm" data-act="rd-revogar" data-id="' + e.id + '">Confirmar: retirar</button>' : '<button class="btn ghost sm" data-act="rd-revogar-p" data-id="' + e.id + '">Retirar autorização</button>') : '') + '</div></div>').join('') + '</div></section>';
}

/* ---------- participação social (público e Portal) ---------- */
const rdAparelho = () => { let a = lsGet('cpm-aparelho', null); if (!a) { a = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); lsSet('cpm-aparelho', a); } return a; };
function viewParticipe() {
  if (!RD.part) rdCarregar('part', 'participe');
  const R = rdServicos(); const P = RD.part && !RD.part.erro ? RD.part : null;
  let h = '<div class="stack"><h1 class="ola">Participe</h1><p class="muted" style="margin:0">Dê a sua opinião sobre os serviços, mande propostas e acompanhe as respostas da gestão. Não escreva nomes, telefones ou endereços: textos com dados pessoais têm esses trechos apagados, e tudo passa por moderação antes de aparecer aqui.</p></div>';
  if (RD.part && RD.part.erro) return h + rdErro(RD.part.erro);
  if (!P) return h + '<div class="loading" role="status">Carregando…</div>';
  const votos = lsGet('cpm-votos', {});
  // consultas públicas
  const abertas = P.consultas.filter(c => c.aberta), fechadas = P.consultas.filter(c => !c.aberta);
  if (abertas.length) h += abertas.map(c => {
    const d = rdD('rdVoto', () => ({}))[c.id] || (UI.draft.rdVoto[c.id] = { opcao: '', texto: '' });
    const res = RD['res_' + c.id];
    return '<section class="card stack"><span class="eyebrow">Consulta pública' + (c.municipio ? ' · ' + esc(rdMunNome(c.municipio)) : '') + (c.fecha ? ' · até ' + fmtD(c.fecha) : '') + '</span><h2>' + esc(c.titulo) + '</h2><p style="margin:0">' + esc(c.pergunta) + '</p>'
      + (votos[c.id] || res ? rdResultado(res || c, true) : '<form class="stack" data-form="rd-voto" data-id="' + c.id + '"><fieldset class="stack" style="border:0;padding:0;margin:0;gap:6px"><legend class="sr">Opções</legend>' + c.opcoes.map((o, i) => '<label class="rd-op"><input type="radio" name="op-' + c.id + '" value="' + i + '"' + (String(d.opcao) === String(i) ? ' checked' : '') + ' data-bind="rdVoto.' + c.id + '.opcao"> ' + esc(o) + '</label>').join('') + '</fieldset>'
        + '<label class="f">Quer explicar? (opcional)<textarea class="in" rows="2" maxlength="600" data-bind="rdVoto.' + c.id + '.texto">' + esc(d.texto) + '</textarea></label><input type="text" name="site" class="rd-armadilha" tabindex="-1" autocomplete="off" aria-hidden="true"><div><button class="btn primary" type="submit">Votar</button></div></form>') + '</section>';
  }).join('');
  // avaliação
  const av = rdD('rdAval', () => ({ servico: '', nota: '', texto: '', ok: false, erro: '' }));
  const opcoesSv = (R ? R.servicos.filter(s => ['cras', 'creas', 'deam', 'delegacia', 'defensoria', 'mp', 'judiciario', 'conselho_tutelar'].includes(s.tipo)) : []).map(s => [s.id, s.nome + (s.mun ? ' (' + rdMunNome(s.mun) + ')' : '')])
    .concat(Object.entries(typeof UNIDADES !== 'undefined' ? UNIDADES : {}).map(([k, u]) => [k, u.ubs + ' (' + u.municipio + ')']))
    .concat(((S.publico && S.publico.unidades) || []).map(u => [u.id, u.nome + ' (' + u.municipio + ')']));
  const vistos = new Set(); const ops = opcoesSv.filter(([k]) => !vistos.has(k) && vistos.add(k)).sort((a, b) => a[1].localeCompare(b[1]));
  h += '<section class="card stack"><h2>Avalie um serviço</h2>' + (av.ok ? '<div class="banner info" role="status">Obrigada! A sua avaliação foi registrada.</div><div><button class="btn ghost sm" data-act="rd-aval-nova">Avaliar outro serviço</button></div>'
    : '<form class="stack" data-form="rd-aval"><label class="f">Serviço<select class="in" data-bind="rdAval.servico" required><option value="">Escolha…</option>' + ops.map(([k, n]) => '<option value="' + esc(k) + '"' + (k === av.servico ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label>'
      + '<fieldset class="rd-notas" style="border:0;padding:0;margin:0"><legend class="small">Como foi o atendimento?</legend>' + [[1, 'Muito ruim'], [2, 'Ruim'], [3, 'Mais ou menos'], [4, 'Bom'], [5, 'Muito bom']].map(([n, l]) => '<label class="rd-nota"><input type="radio" name="nota" value="' + n + '"' + (String(av.nota) === String(n) ? ' checked' : '') + ' data-bind="rdAval.nota"><span>' + n + '</span><small>' + l + '</small></label>').join('') + '</fieldset>'
      + '<label class="f">Comentário (opcional)<textarea class="in" rows="2" maxlength="600" data-bind="rdAval.texto">' + esc(av.texto) + '</textarea></label><input type="text" name="site" class="rd-armadilha" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="erro" role="alert">' + esc(av.erro) + '</div><div><button class="btn primary" type="submit">Enviar avaliação</button></div></form>') + '</section>';
  if (P.notas.length) h += '<section class="card stack"><h2>Notas dos serviços</h2><p class="small muted" style="margin:0">Só aparecem serviços com 5 avaliações ou mais.</p><div class="list">' + P.notas.map(n => '<div class="item"><div class="grow t">' + esc(n.nome) + '</div><b class="num">' + String(n.media).replace('.', ',') + '</b><span class="small muted">&nbsp;de 5 (' + n.n + ')</span></div>').join('') + '</div></section>';
  // proposta
  const pr = rdD('rdProp', () => ({ tema: 'saude', municipio: '2614600', texto: '', ok: false, erro: '' }));
  h += '<section class="card stack"><h2>Mande uma proposta</h2><p class="small muted" style="margin:0">A gestão lê, publica e responde. As propostas também podem ser levadas aos conselhos municipais.</p>' + (pr.ok ? '<div class="banner info" role="status">Proposta recebida. Ela aparece aqui depois da moderação, com a resposta da gestão.</div><div><button class="btn ghost sm" data-act="rd-prop-nova">Mandar outra</button></div>'
    : '<form class="stack" data-form="rd-prop"><div class="grid g2" style="gap:10px"><label class="f">Tema<select class="in" data-bind="rdProp.tema">' + Object.entries(P.temas).map(([k, n]) => '<option value="' + k + '"' + (k === pr.tema ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label>'
      + '<label class="f">Cidade<select class="in" data-bind="rdProp.municipio">' + Object.entries(RD_MUN).sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => '<option value="' + k + '"' + (k === pr.municipio ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label></div>'
      + '<label class="f">Sua proposta<textarea class="in" rows="4" maxlength="1500" data-bind="rdProp.texto" required>' + esc(pr.texto) + '</textarea></label><input type="text" name="site" class="rd-armadilha" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="erro" role="alert">' + esc(pr.erro) + '</div><div><button class="btn primary" type="submit">Enviar proposta</button></div></form>') + '</section>';
  if (P.propostas.length) h += '<section class="card stack"><h2>Você disse, a gestão respondeu</h2><div class="list">' + P.propostas.map(p => '<div class="item stack" style="align-items:stretch;gap:6px"><div class="small muted">' + esc(p.tema) + (p.municipio ? ' · ' + esc(p.municipio) : '') + ' · ' + fmtD(p.at) + '</div><div>' + esc(p.texto) + '</div>' + (p.resposta ? '<div class="rd-resposta"><b>Resposta da gestão' + (p.respostaEm ? ' (' + fmtD(p.respostaEm) + ')' : '') + ':</b> ' + esc(p.resposta) + '</div>' : '<div class="small muted">Aguardando resposta.</div>') + '</div>').join('') + '</div></section>';
  if (P.comentarios.length) h += '<section class="card stack"><h2>O que disseram dos serviços</h2><div class="list">' + P.comentarios.map(c => '<div class="item stack" style="align-items:stretch;gap:4px"><div class="small muted">' + esc(c.servico) + ' · nota ' + c.nota + ' · ' + fmtD(c.at) + '</div><div>' + esc(c.texto) + '</div>' + (c.resposta ? '<div class="rd-resposta"><b>Resposta:</b> ' + esc(c.resposta) + '</div>' : '') + '</div>').join('') + '</div></section>';
  if (fechadas.length) h += '<section class="card stack"><h2>Consultas encerradas</h2>' + fechadas.map(c => '<div class="stack" style="gap:4px"><b>' + esc(c.titulo) + '</b><span class="small">' + esc(c.pergunta) + '</span>' + rdResultado(c, false) + (c.devolutiva ? '<div class="rd-resposta"><b>O que a gestão fez com o resultado:</b> ' + esc(c.devolutiva) + '</div>' : '') + '</div>').join('<hr>') + '</section>';
  h += '<section class="card stack"><h2>Agenda dos conselhos e conferências</h2>' + (P.agenda.length ? '<div class="list">' + P.agenda.map(a => '<div class="item"><div class="grow"><div class="t">' + esc(a.titulo) + '</div><div class="small">' + esc(fmtDH(a.quando)) + (a.local ? ' · ' + esc(a.local) : '') + (a.municipio ? ' · ' + esc(a.municipio) : '') + '</div>' + (a.pauta ? '<div class="small muted">' + esc(a.pauta) + '</div>' : '') + '</div></div>').join('') + '</div>' : '<p class="small muted" style="margin:0">Nenhuma reunião marcada por enquanto. As reuniões dos conselhos municipais de Saúde, de Assistência Social e dos Direitos da Mulher são abertas ao público.</p>') + '</section>';
  h += '<section class="card stack"><h2>Ouvidorias</h2><p class="small muted" style="margin:0">Para reclamações e denúncias formais, que geram protocolo.</p><div class="list">' + (R ? R.servicos.filter(s => s.tipo === 'ouvidoria').map(s => rdCartaoServico(s, R.tipos)).join('') : '') + '</div></section>';
  return h;
}
function rdResultado(c, meu) {
  const tot = c.total || (c.resultado || []).reduce((a, b) => a + b, 0);
  if (!c.resultado) return '<p class="small">Voto registrado. Obrigada!</p>';
  return (meu ? '<p class="small" style="margin:0">Voto registrado. Obrigada! Resultado parcial:</p>' : '') + '<div class="rd-barras">' + c.opcoes.map((o, i) => { const n = c.resultado[i] || 0, pc = tot ? Math.round(100 * n / tot) : 0; return '<div class="rd-barra"><span>' + esc(o) + '</span><span class="rd-trilho"><span style="width:' + pc + '%"></span></span><b class="num">' + pc + '%</b></div>'; }).join('') + '</div><p class="small muted" style="margin:0">' + tot + ' participação' + (tot === 1 ? '' : 'ões') + '</p>';
}

/* ---------- equipe: área "Rede de proteção" ---------- */
const rdEhAssist = () => !!S.eu && S.eu.perfil === 'assistencia';
const rdEhGestor = () => !!S.eu && ['admin', 'gestao', 'secretario'].includes(S.eu.perfil);
const rdComunica = () => !!S.eu && !['acs', 'recepcao', 'ace', 'regulacao', 'especialista', 'assistencia', 'cidada'].includes(S.eu.perfil);
const rdEncaminha = () => !!S.eu && !['ace', 'regulacao', 'especialista', 'assistencia', 'cidada'].includes(S.eu.perfil);
function rdViewsDe(vs) {
  if (rdEhAssist()) return [['recebidos', 'Encaminhamentos'], ['servicos', 'Rede de serviços']];
  return vs.filter(([v]) => v !== 'recebidos' && (v !== 'comunicacoes' || rdComunica()) && (v !== 'encaminhamentos' || rdEncaminha()) && (!['participacao', 'relatorio'].includes(v) || rdEhGestor()));
}
function viewRede() {
  if (!RD.pend) rdCarregar('pend', 'rede/pendencias');
  const titulos = { recebidos: 'Encaminhamentos recebidos', encaminhamentos: 'Encaminhamentos à rede', comunicacoes: 'Comunicação à autoridade policial', servicos: 'Rede de serviços', participacao: 'Participação social', relatorio: 'Relatório da rede' };
  const sub = { recebidos: 'Mulheres que a saúde encaminhou ao seu serviço, com autorização delas. Você vê só o necessário para o contato; o prontuário fica na saúde.', encaminhamentos: 'Encaminhamentos feitos pela sua equipe ao CRAS, ao CREAS e a outros serviços. Para encaminhar, abra a ficha da mulher.', comunicacoes: 'Lei 10.778/2003, art. 1º, § 4º (Lei 13.931/2019): casos com indícios ou confirmação de violência contra a mulher são comunicados à autoridade policial em até 24 horas. Sem identificação nominal, salvo a exceção do art. 3º.', servicos: 'Endereços, telefones e horários que aparecem para a população. Complete o que está "a confirmar".', participacao: 'Moderação, respostas, consultas públicas e agenda dos conselhos.', relatorio: 'Números agregados, sem nomes, para o Ministério Público, os conselhos e a gestão.' };
  const head = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">Rede de proteção e cidadania</span><h1>' + esc(titulos[UI.view] || 'Rede') + '</h1><p>' + esc(sub[UI.view] || '') + '</p></div></div>';
  const corpo = { recebidos: rdRecebidos, encaminhamentos: rdEncaminhamentos, comunicacoes: rdComunicacoes, servicos: rdServicosGestao, participacao: rdParticipacaoGestao, relatorio: rdRelatorio }[UI.view] || rdEncaminhamentos;
  return head + corpo();
}
function rdRecebidos() {
  if (!RD.enc) { rdCarregar('enc', 'rede/encaminhamentos'); return '<div class="loading" role="status">Carregando…</div>'; }
  if (RD.enc.erro) return rdErro(RD.enc.erro);
  const sv = RD.enc.servico; const l = RD.enc.encaminhamentos;
  const abertos = l.filter(e => !['concluido', 'nao_localizada', 'recusado', 'revogado', 'cancelado'].includes(e.status));
  let h = sv ? '<p class="small muted">Serviço: <b>' + esc(sv.nome) + '</b></p>' : '';
  if (!l.length) return h + vazio('Nenhum encaminhamento', 'Quando uma unidade de saúde encaminhar uma mulher ao seu serviço, com a autorização dela, ele aparece aqui.');
  const cartao = e => {
    const cr = rdD('rdCr', () => ({})); const t = cr[e.id] || '';
    const venc = e.status === 'enviado' && now() > e.prazo;
    return '<section class="card stack' + (venc ? ' rd-vencido' : '') + '"><div class="row between"><div class="stack" style="gap:2px"><b>' + esc(e.contato && e.contato.nome ? e.contato.nome : 'Mulher encaminhada (nome não compartilhado)') + '</b><span class="small muted">' + esc(e.categoriaNome) + ' · de ' + esc(e.origem.unidade) + ', ' + esc(e.origem.municipio) + ' · ' + fmtD(e.criado) + '</span></div>' + rdTag(e.status) + '</div>'
      + (venc ? '<div class="banner warn small">Encaminhado há mais de 7 dias sem confirmação de recebimento.</div>' : '')
      + '<p style="margin:0"><b>Motivo:</b> ' + esc(e.motivo || '') + '</p>'
      + (e.contato ? '<div class="rd-contato">' + (e.contato.telefone ? '<div><b>Telefone autorizado:</b> <a href="tel:' + esc(e.contato.telefone.replace(/\D/g, '')) + '">' + esc(fmtTel(e.contato.telefone)) + '</a>' + (e.contato.horario ? ' · ' + esc(e.contato.horario) : '') + '</div>' : '<div class="small">Sem telefone autorizado: combine o contato com a unidade de saúde' + (e.origem.telefone ? ' (' + esc(e.origem.telefone) + ')' : '') + '.</div>') + (e.contato.seguranca ? '<div class="banner warn small"><b>Segurança:</b>&nbsp;' + esc(e.contato.seguranca) + '</div>' : '') + '</div>' : (e.status === 'revogado' ? '<div class="small muted">A mulher retirou a autorização: os dados de contato foram apagados.</div>' : ''))
      + (abertos.includes(e) ? '<label class="f">Retorno para a saúde (contrarreferência), sem detalhes que a exponham<textarea class="in" rows="2" maxlength="800" data-bind="rdCr.' + e.id + '">' + esc(t) + '</textarea></label><div class="row">'
        + (e.status === 'enviado' ? '<button class="btn primary sm" data-act="rd-enc-st" data-id="' + e.id + '" data-v="recebido">Recebi</button>' : '')
        + (e.status !== 'acompanhamento' ? '<button class="btn ghost sm" data-act="rd-enc-st" data-id="' + e.id + '" data-v="acompanhamento">Em acompanhamento</button>' : '<button class="btn ghost sm" data-act="rd-enc-st" data-id="' + e.id + '" data-v="acompanhamento">Enviar retorno</button>')
        + '<button class="btn ghost sm" data-act="rd-enc-st" data-id="' + e.id + '" data-v="concluido">Concluir</button><button class="btn ghost sm" data-act="rd-enc-st" data-id="' + e.id + '" data-v="nao_localizada">Sem contato</button><button class="btn ghost sm" data-act="rd-enc-st" data-id="' + e.id + '" data-v="recusado">Ela não quis</button></div>' : (e.contrarreferencia ? '<p class="small" style="margin:0"><b>Retorno enviado:</b> ' + esc(e.contrarreferencia) + '</p>' : ''))
      + '</section>';
  };
  return h + abertos.map(cartao).join('') + (l.length > abertos.length ? '<h2 style="margin-top:12px">Encerrados</h2>' + l.filter(e => !abertos.includes(e)).map(cartao).join('') : '');
}
function rdLinhaEnc(e, comPac) {
  return '<div class="item"><div class="grow"><div class="t">' + esc(e.servicoNome) + (comPac ? ' · <span class="muted">' + esc(e.pacNome) + '</span>' : '') + '</div><div class="small muted">' + esc(e.categoriaNome) + ' · ' + fmtD(e.criado) + (e.por ? ' · por ' + esc(e.por) : '') + (e.modo === 'orientado' ? ' · só orientação' : '') + '</div>'
    + (e.contrarreferencia ? '<div class="small"><b>Retorno do serviço:</b> ' + esc(e.contrarreferencia) + '</div>' : '') + '</div><div class="stack" style="gap:6px;align-items:flex-end">' + rdTag(e.status)
    + (['enviado', 'recebido', 'acompanhamento'].includes(e.status) ? '<button class="btn ghost sm" data-act="rd-enc-cancelar" data-id="' + e.id + '"' + (comPac ? '' : ' data-pac="' + esc(e.pac) + '"') + '>' + (RD.confCanc === e.id ? 'Confirmar cancelamento' : 'Cancelar') + '</button>' : '') + (comPac ? '<button class="btn ghost sm" data-act="rd-abrir-pac" data-id="' + esc(e.pac) + '">Abrir ficha</button>' : '') + '</div></div>';
}
function rdEncaminhamentos() {
  if (!RD.enc) { rdCarregar('enc', 'rede/encaminhamentos'); return '<div class="loading" role="status">Carregando…</div>'; }
  if (RD.enc.erro) return rdErro(RD.enc.erro);
  const l = RD.enc.encaminhamentos;
  if (!l.length) return vazio('Nenhum encaminhamento ainda', 'Abra a ficha de uma mulher e use "Encaminhar à rede". Para o CRAS e o CREAS, o envio de dados só acontece com a autorização dela.');
  const parados = l.filter(e => e.status === 'enviado' && now() - e.criado > 7 * 864e5);
  return (parados.length ? '<div class="banner warn">' + parados.length + ' encaminhamento(s) sem confirmação do serviço há mais de 7 dias. Ligue para o serviço.</div>' : '') + '<div class="list">' + l.map(e => rdLinhaEnc(e, true)).join('') + '</div>';
}
function rdComunicacoes() {
  if (!RD.com) { rdCarregar('com', 'rede/comunicacoes'); return '<div class="loading" role="status">Carregando…</div>'; }
  if (RD.com.erro) return rdErro(RD.com.erro);
  const l = RD.com.comunicacoes;
  if (!l.length) return vazio('Nenhuma comunicação registrada', 'Ao atender um caso com indícios de violência, abra a ficha da mulher e registre a comunicação. O prazo é de 24 horas.');
  return '<div class="list">' + l.map(c => rdLinhaCom(c, true)).join('') + '</div>';
}
function rdLinhaCom(c, comPac) {
  const falta = c.prazo - now();
  const st = c.status === 'enviada' ? '<span class="tag t-pec">Enviada</span>' : c.atrasada ? '<span class="tag t-alta">Prazo vencido</span>' : '<span class="tag t-media">Pendente: faltam ' + Math.max(1, Math.round(falta / 3600e3)) + ' h</span>';
  const d = rdD('rdEnv', () => ({}))[c.id] || (UI.draft.rdEnv[c.id] = { meio: 'Ofício entregue na delegacia', protocolo: '' });
  return '<div class="item stack" style="align-items:stretch"><div class="row between"><div><div class="t">' + (comPac ? esc(c.pacNome) + ' · ' : '') + 'Violência ' + esc(c.tipos.map(t => ({ fisica: 'física', psicologica: 'psicológica', sexual: 'sexual', patrimonial: 'patrimonial', moral: 'moral', outra: 'outra' }[t])).join(', ')) + '</div><div class="small muted">Atendimento em ' + esc(fmtDH(c.atendidaEm)) + ' · ' + esc(c.unNome) + (c.identificacao === 'excepcional' ? ' · <b>identificação excepcional</b>' : ' · sem identificação nominal') + (c.enviadaEm ? ' · enviada em ' + esc(fmtDH(c.enviadaEm)) + ' (' + esc(c.meio) + (c.protocolo ? ', ' + esc(c.protocolo) : '') + ')' : '') + '</div></div>' + st + '</div>'
    + '<div class="row"><button class="btn ghost sm" data-act="rd-oficio" data-id="' + c.id + '">Ver e imprimir o ofício</button>' + (comPac ? '<button class="btn ghost sm" data-act="rd-abrir-pac" data-id="' + esc(c.pac) + '">Abrir ficha</button>' : '') + '</div>'
    + (c.status === 'pendente' ? '<form class="row" data-form="rd-env" data-id="' + c.id + '" style="align-items:flex-end"><label class="f" style="flex:1;min-width:200px">Como foi enviada<input class="in" data-bind="rdEnv.' + c.id + '.meio" value="' + esc(d.meio) + '"></label><label class="f" style="min-width:140px">Protocolo (se houver)<input class="in" data-bind="rdEnv.' + c.id + '.protocolo" value="' + esc(d.protocolo) + '"></label><button class="btn primary sm" type="submit">Registrar envio</button></form>' : '') + '</div>';
}

/* ---------- ficha da mulher: encaminhar e comunicar ---------- */
function blocoRedePaciente(p) {
  if (!S.eu || (!rdEncaminha() && !rdComunica())) return '';
  const pid = p.id;
  if (!RD.encPac[pid]) { RD.encPac[pid] = { carregando: true }; api('GET', 'rede/encaminhamentos?pac=' + encodeURIComponent(pid)).then(r => { RD.encPac[pid] = r; scheduleRender(); }).catch(e => { RD.encPac[pid] = { erro: msgErro(e) }; scheduleRender(); }); }
  if (rdComunica() && !RD.comPac[pid]) { RD.comPac[pid] = { carregando: true }; api('GET', 'rede/comunicacoes?pac=' + encodeURIComponent(pid)).then(r => { RD.comPac[pid] = r; scheduleRender(); }).catch(e => { RD.comPac[pid] = { erro: msgErro(e) }; scheduleRender(); }); }
  const E = RD.encPac[pid], C = RD.comPac[pid];
  const fe = UI.draft.rdEnc && UI.draft.rdEnc.pac === pid ? UI.draft.rdEnc : null, fc = UI.draft.rdCom && UI.draft.rdCom.pac === pid ? UI.draft.rdCom : null;
  let h = '<section class="card stack"><div class="row between"><h2>Rede de proteção</h2><div class="row">' + (rdEncaminha() && !fe ? '<button class="btn ghost sm" data-act="rd-enc-novo" data-id="' + esc(pid) + '">Encaminhar à rede</button>' : '') + (rdComunica() && !fc ? '<button class="btn ghost sm" data-act="rd-com-novo" data-id="' + esc(pid) + '">Comunicação à polícia (Lei 13.931)</button>' : '') + '</div></div>';
  if (fe) h += rdFormEnc(p, fe);
  if (fc) h += rdFormCom(p, fc);
  if (E && E.encaminhamentos && E.encaminhamentos.length) h += '<div class="list">' + E.encaminhamentos.map(e => rdLinhaEnc(e, false)).join('') + '</div>';
  if (C && C.comunicacoes && C.comunicacoes.length) h += '<div class="list">' + C.comunicacoes.map(c => rdLinhaCom(c, false)).join('') + '</div>';
  if (E && !E.carregando && !E.erro && !(E.encaminhamentos || []).length && !(C && (C.comunicacoes || []).length) && !fe && !fc) h += '<p class="small muted" style="margin:0">Nenhum encaminhamento. CRAS: CadÚnico, benefícios e acompanhamento da família. CREAS: violência e outros direitos violados.</p>';
  return h + '</section>';
}
function rdFormEnc(p, d) {
  const R = rdServicos(); if (!R) return '<div class="loading" role="status">Carregando a rede…</div>';
  const mun = (UNIDADES[p.un] || {}).ibge || '2614600';
  const svs = R.servicos.filter(s => ['cras', 'creas', 'defensoria', 'deam', 'delegacia', 'mp', 'conselho_tutelar', 'judiciario'].includes(s.tipo) && (!s.mun || s.mun === mun || s.abrange)).sort((a, b) => ['cras', 'creas'].indexOf(b.tipo) - ['cras', 'creas'].indexOf(a.tipo) || a.nome.localeCompare(b.nome));
  const sv = R.servicos.find(s => s.id === d.servico); const envia = sv && ['cras', 'creas'].includes(sv.tipo);
  const cats = { violencia: 'Violência doméstica ou familiar', protecao_social: 'Vulnerabilidade social (renda, alimentação, moradia)', beneficios: 'CadÚnico, Bolsa Família ou BPC', crianca: 'Criança ou adolescente com direitos ameaçados', cuidado: 'Pessoa idosa ou com deficiência, ou cuidadora sobrecarregada', outro: 'Outro motivo' };
  return '<form class="stack rd-form" data-form="rd-enc"><h3 style="margin:0">Encaminhar ' + esc(primeiroNome(p.nome)) + ' à rede</h3>'
    + '<div class="grid g2" style="gap:10px"><label class="f">Serviço<select class="in" data-bind="rdEnc.servico" data-act="rerender" required><option value="">Escolha…</option>' + svs.map(s => '<option value="' + esc(s.id) + '"' + (s.id === d.servico ? ' selected' : '') + '>' + esc(s.nome) + (s.mun && s.mun !== mun ? ' (' + esc(rdMunNome(s.mun)) + ')' : '') + '</option>').join('') + '</select></label>'
    + '<label class="f">Motivo<select class="in" data-bind="rdEnc.categoria" required><option value="">Escolha…</option>' + Object.entries(cats).map(([k, n]) => '<option value="' + k + '"' + (k === d.categoria ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label></div>'
    + (sv && !envia ? '<div class="banner info small">Este serviço não recebe dados pelo sistema. Fica registrado que a mulher foi orientada a procurá-lo; entregue a ela o endereço e o telefone.' + (sv.tel ? ' Telefone: <b>' + esc(sv.tel) + '</b>.' : '') + '</div>' : '')
    + '<label class="f">Em poucas palavras, o que ela precisa (sem diagnóstico nem detalhes clínicos)<textarea class="in" rows="2" maxlength="400" data-bind="rdEnc.motivo">' + esc(d.motivo || '') + '</textarea></label>'
    + (envia ? '<fieldset class="stack rd-consent" style="gap:8px"><legend>O que vai para o ' + esc(sv.tipo.toUpperCase()) + '</legend>'
      + '<label class="row" style="gap:8px"><input type="checkbox" data-bind="rdEnc.nome"' + (d.nome !== false ? ' checked' : '') + '> Nome</label>'
      + '<label class="row" style="gap:8px"><input type="checkbox" data-bind="rdEnc.telefone"' + (d.telefone ? ' checked' : '') + '> Telefone para contato</label>'
      + (d.telefone ? '<div class="grid g2" style="gap:10px"><label class="f">Telefone que ela autorizou<input class="in num" data-bind="rdEnc.tel" value="' + esc(d.tel || fmtTel(p.tel || '')) + '"></label><label class="f">Melhor horário<input class="in" data-bind="rdEnc.horario" value="' + esc(d.horario || '') + '" placeholder="manhã, antes das 10h"></label></div>' : '')
      + '<label class="f">Cuidado de segurança (opcional)<input class="in" maxlength="200" data-bind="rdEnc.seguranca" value="' + esc(d.seguranca || '') + '" placeholder="Ex.: não deixar recado; só ligar no horário combinado"></label>'
      + '<label class="row rd-aut" style="gap:8px;align-items:flex-start"><input type="checkbox" data-bind="rdEnc.consentimento"' + (d.consentimento ? ' checked' : '') + '> <span><b>' + esc(primeiroNome(p.nome)) + ' foi informada e autorizou</b> o envio destes dados ao serviço. Ela pode retirar a autorização no Portal ou na unidade.</span></label></fieldset>' : '')
    + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div><div class="row"><button class="btn primary" type="submit">' + (envia ? 'Enviar encaminhamento' : 'Registrar orientação') + '</button><button class="btn ghost" type="button" data-act="rd-enc-fechar">Cancelar</button></div></form>';
}
function rdFormCom(p, d) {
  const R = rdServicos(); const destinos = R ? R.servicos.filter(s => ['deam', 'delegacia'].includes(s.tipo)) : [];
  const tipos = { fisica: 'Física', psicologica: 'Psicológica', sexual: 'Sexual', patrimonial: 'Patrimonial', moral: 'Moral', outra: 'Outra' };
  return '<form class="stack rd-form" data-form="rd-com"><h3 style="margin:0">Comunicação à autoridade policial</h3>'
    + '<p class="small muted" style="margin:0">Obrigatória em até 24 horas quando há indícios ou confirmação de violência (Lei 10.778/2003, art. 1º, § 4º). Por padrão vai <b>sem o nome da mulher</b>: a identificação fora da saúde é exceção (art. 3º), só com risco à mulher ou à comunidade, decisão da autoridade sanitária e aviso prévio a ela. Notifique também no Sinan.</p>'
    + '<div class="grid g2" style="gap:10px"><label class="f">Data e hora do atendimento<input class="in" type="datetime-local" data-bind="rdCom.quando" value="' + esc(d.quando) + '"></label>'
    + '<label class="f">Enviar para<select class="in" data-bind="rdCom.destino">' + destinos.map(s => '<option value="' + esc(s.id) + '"' + (s.id === d.destino ? ' selected' : '') + '>' + esc(s.nome) + '</option>').join('') + '</select></label></div>'
    + '<fieldset class="row" style="gap:12px;border:0;padding:0;margin:0"><legend class="small" style="width:100%">Tipo de violência</legend>' + Object.entries(tipos).map(([k, n]) => '<label class="row" style="gap:6px"><input type="checkbox" data-act="rd-com-tipo" data-v="' + k + '"' + ((d.tipos || []).includes(k) ? ' checked' : '') + '> ' + n + '</label>').join('') + '</fieldset>'
    + '<div class="grid g2" style="gap:10px"><label class="f">Número da notificação no Sinan (se já tiver)<input class="in num" data-bind="rdCom.sinan" value="' + esc(d.sinan || '') + '"></label>'
    + '<label class="f">Identificação<select class="in" data-bind="rdCom.identificacao" data-act="rerender"><option value="sem"' + (d.identificacao !== 'excepcional' ? ' selected' : '') + '>Sem identificação nominal (padrão)</option><option value="excepcional"' + (d.identificacao === 'excepcional' ? ' selected' : '') + '>Identificação excepcional (art. 3º)</option></select></label></div>'
    + (d.identificacao === 'excepcional' ? '<div class="banner warn small stack" style="align-items:stretch;gap:8px"><label class="f">Qual é o risco à mulher ou à comunidade<textarea class="in" rows="2" data-bind="rdCom.justificativa">' + esc(d.justificativa || '') + '</textarea></label><label class="f">Autoridade sanitária que decidiu (nome e cargo)<input class="in" data-bind="rdCom.autoridade" value="' + esc(d.autoridade || '') + '"></label><label class="row" style="gap:8px"><input type="checkbox" data-bind="rdCom.ciencia"' + (d.ciencia ? ' checked' : '') + '> A mulher foi avisada antes da identificação</label></div>' : '')
    + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div><div class="row"><button class="btn primary" type="submit">Registrar comunicação</button><button class="btn ghost" type="button" data-act="rd-com-fechar">Cancelar</button></div></form>';
}
function rdOficioHtml(c) {
  const R = rdServicos(); const dest = R && R.servicos.find(s => s.id === c.destino);
  const tipos = c.tipos.map(t => ({ fisica: 'física', psicologica: 'psicológica', sexual: 'sexual', patrimonial: 'patrimonial', moral: 'moral', outra: 'outra' }[t])).join(', ');
  return '<div class="rd-oficio" id="rd-oficio"><p><b>' + esc(c.unNome) + '</b> · ' + esc(c.municipio) + ' (PE)</p>'
    + '<p>A ' + esc(dest ? dest.nome : 'Autoridade Policial') + '</p>'
    + '<p><b>Assunto:</b> comunicação de caso com indícios ou confirmação de violência contra a mulher (Lei nº 10.778/2003, art. 1º, § 4º, incluído pela Lei nº 13.931/2019).</p>'
    + '<p>Comunicamos que, em ' + esc(fmtDH(c.atendidaEm)) + ', esta unidade de saúde atendeu mulher com indícios ou confirmação de violência do(s) tipo(s): ' + esc(tipos) + '.' + (c.sinan ? ' Notificação no Sinan nº ' + esc(c.sinan) + '.' : '') + '</p>'
    + (c.identificacao === 'excepcional' ? '<p><b>Identificação (caráter excepcional, art. 3º da Lei nº 10.778/2003):</b> ' + esc(c.pacNome) + '. Motivo: ' + esc(c.justificativa || '') + '. Decisão da autoridade sanitária: ' + esc(c.autoridade || '') + '. A mulher foi informada previamente.</p>'
      : '<p>Em observância ao art. 3º da Lei nº 10.778/2003, a identificação da mulher não é feita nesta comunicação. A unidade permanece à disposição e orientou a mulher sobre os seus direitos, inclusive o de pedir medida protetiva de urgência.</p>')
    + '<p>' + esc(c.municipio) + ', ' + esc(fmtD(now())) + '.</p><p style="margin-top:36px">______________________________<br>' + esc(c.porNome || '') + '<br>' + esc(c.unNome) + '</p></div>';
}

/* ---------- gestão: serviços, participação, relatório ---------- */
function rdServicosGestao() {
  if (!RD.svTodos) { rdCarregar('svTodos', 'rede/servicos/todos'); return '<div class="loading" role="status">Carregando…</div>'; }
  if (RD.svTodos.erro) return rdErro(RD.svTodos.erro);
  const pode = rdEhGestor(); const meuMun = S.eu.perfil === 'secretario' ? S.eu.municipio : null;
  const f = rdD('rdSvF', () => ({ mun: meuMun || '2614600' }));
  const lista = RD.svTodos.servicos.filter(s => !s.mun || s.mun === f.mun);
  const ed = UI.draft.rdSv;
  let h = '<div class="row"><label class="f" style="max-width:320px">Município<select class="in" data-bind="rdSvF.mun" data-act="rerender">' + Object.entries(RD_MUN).sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => '<option value="' + k + '"' + (k === f.mun ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label></div>';
  h += '<div class="tablebox"><table><thead><tr><th>Serviço</th><th>Endereço</th><th>Telefone</th><th>Horário</th><th></th></tr></thead><tbody>' + lista.map(s => {
    if (ed && ed.id === s.id) return '<tr><td colspan="5"><form class="stack" data-form="rd-sv"><b>' + esc(s.nome) + '</b><div class="grid g2" style="gap:8px">' + ['end:Endereço', 'tel:Telefone', 'whatsapp:WhatsApp', 'horario:Horário', 'email:E-mail', 'obs:Observação'].map(x => { const [k, l] = x.split(':'); return '<label class="f">' + l + '<input class="in" data-bind="rdSv.' + k + '" value="' + esc(ed[k] || '') + '"></label>'; }).join('') + '</div><label class="row" style="gap:8px"><input type="checkbox" data-bind="rdSv.conferido"' + (ed.conferido ? ' checked' : '') + '> Conferido com o serviço</label><div class="erro" role="alert">' + esc(ed.erro || '') + '</div><div class="row"><button class="btn primary sm" type="submit">Salvar</button><button class="btn ghost sm" type="button" data-act="rd-sv-fechar">Cancelar</button></div></form></td></tr>';
    const podeEste = pode && (!meuMun || s.mun === meuMun);
    return '<tr><td><b>' + esc(s.nome) + '</b><div class="small muted">' + esc((RD.svTodos.tipos[s.tipo] || {}).nome || s.tipo) + (s.conferir ? ' · <span class="tag t-media">a confirmar</span>' : '') + '</div></td><td class="small">' + esc(s.end || '—') + '</td><td class="small num">' + esc(RD_TIPOS_TEL(s) || '—') + '</td><td class="small">' + esc(s.horario || '—') + '</td><td>' + (podeEste ? '<button class="btn ghost sm" data-act="rd-sv-editar" data-id="' + esc(s.id) + '">Editar</button>' : '') + '</td></tr>';
  }).join('') + '</tbody></table></div>';
  return h + '<p class="small muted">Os CRAS e CREAS vêm do Censo SUAS. Para dar acesso à equipe de um CRAS ou CREAS, cadastre o profissional em Gestão &gt; Usuários com o perfil "Assistência social (CRAS/CREAS)". Delegacia, Ministério Público e Defensoria não têm conta: recebem orientação, ofício ou o relatório agregado.</p>';
}
function rdParticipacaoGestao() {
  if (!RD.partG) { rdCarregar('partG', 'participe/gestao'); return '<div class="loading" role="status">Carregando…</div>'; }
  if (RD.partG.erro) return rdErro(RD.partG.erro);
  const G = RD.partG; const mod = rdD('rdMod', () => ({}));
  const novas = G.manifestacoes.filter(m => m.status === 'nova');
  let h = '<section class="card stack"><h2>Para moderar (' + novas.length + ')</h2>' + (novas.length ? '<div class="list">' + novas.map(m => { const d = mod[m.id] || (mod[m.id] = { texto: m.texto, resposta: '' }); return '<div class="item stack" style="align-items:stretch;gap:6px"><div class="small muted">' + (m.tipo === 'proposta' ? 'Proposta · ' + esc(G.temas[m.tema] || m.tema) + (m.municipioNome ? ' · ' + esc(m.municipioNome) : '') : 'Avaliação · ' + esc(m.servicoNome) + ' · nota ' + m.nota) + ' · ' + fmtDH(m.at) + '</div>'
    + '<label class="f">Texto (retire o que identifica pessoas)<textarea class="in" rows="2" data-bind="rdMod.' + m.id + '.texto">' + esc(d.texto) + '</textarea></label><label class="f">Resposta da gestão (aparece junto)<textarea class="in" rows="2" data-bind="rdMod.' + m.id + '.resposta">' + esc(d.resposta) + '</textarea></label>'
    + '<div class="row"><button class="btn primary sm" data-act="rd-mod" data-id="' + m.id + '" data-v="publicada">Publicar</button><button class="btn ghost sm" data-act="rd-mod" data-id="' + m.id + '" data-v="arquivada">Não publicar</button></div></div>'; }).join('') + '</div>' : '<p class="small muted" style="margin:0">Nada novo.</p>') + '</section>';
  const pubs = G.manifestacoes.filter(m => m.status === 'publicada' && m.tipo === 'proposta' && !m.resposta);
  if (pubs.length) h += '<section class="card stack"><h2>Propostas publicadas sem resposta (' + pubs.length + ')</h2>' + pubs.map(m => { const d = mod[m.id] || (mod[m.id] = { texto: m.texto, resposta: '' }); return '<div class="stack" style="gap:6px"><div>' + esc(m.texto) + '</div><label class="f">Resposta<textarea class="in" rows="2" data-bind="rdMod.' + m.id + '.resposta">' + esc(d.resposta) + '</textarea></label><div><button class="btn primary sm" data-act="rd-mod" data-id="' + m.id + '" data-v="publicada">Responder</button></div></div>'; }).join('<hr>') + '</section>';
  const cs = rdD('rdCs', () => ({ titulo: '', pergunta: '', opcoes: '', fecha: '', municipio: S.eu.perfil === 'secretario' ? S.eu.municipio : '', erro: '' }));
  h += '<section class="card stack"><h2>Consultas públicas</h2>' + (G.consultas.length ? '<div class="list">' + G.consultas.map(c => '<div class="item stack" style="align-items:stretch;gap:6px"><div class="row between"><b>' + esc(c.titulo) + '</b><span class="tag ' + (c.status === 'aberta' ? 't-pec' : 't-baixa') + '">' + esc({ rascunho: 'Rascunho', aberta: 'Aberta', encerrada: 'Encerrada' }[c.status] || c.status) + '</span></div><div class="small">' + esc(c.pergunta) + '</div>' + rdResultado(c, false)
    + (c.comentarios && c.comentarios.length ? '<details><summary class="small">' + c.comentarios.length + ' comentário(s)</summary><ul class="small">' + c.comentarios.map(x => '<li>' + esc(x.texto) + '</li>').join('') + '</ul></details>' : '')
    + '<div class="row">' + (c.status !== 'aberta' ? '<button class="btn ghost sm" data-act="rd-cs-st" data-id="' + c.id + '" data-v="aberta">Abrir</button>' : '<button class="btn ghost sm" data-act="rd-cs-st" data-id="' + c.id + '" data-v="encerrada">Encerrar</button>') + '</div>'
    + (c.status === 'encerrada' ? '<label class="f">O que a gestão fez com o resultado (devolutiva pública)<textarea class="in" rows="2" data-bind="rdDev.' + c.id + '">' + esc((UI.draft.rdDev || {})[c.id] ?? c.devolutiva ?? '') + '</textarea></label><div><button class="btn ghost sm" data-act="rd-cs-dev" data-id="' + c.id + '">Publicar devolutiva</button></div>' : '') + '</div>').join('') + '</div>' : '')
    + '<form class="stack" data-form="rd-cs"><h3 style="margin:0">Nova consulta</h3><div class="grid g2" style="gap:10px"><label class="f">Título<input class="in" data-bind="rdCs.titulo" value="' + esc(cs.titulo) + '" maxlength="120"></label><label class="f">Encerra em (opcional)<input class="in" type="date" data-bind="rdCs.fecha" value="' + esc(cs.fecha) + '"></label></div>'
    + '<label class="f">Pergunta<input class="in" data-bind="rdCs.pergunta" value="' + esc(cs.pergunta) + '" maxlength="400"></label><label class="f">Opções (uma por linha, de 2 a 8)<textarea class="in" rows="3" data-bind="rdCs.opcoes">' + esc(cs.opcoes) + '</textarea></label><div class="erro" role="alert">' + esc(cs.erro) + '</div><div class="row"><button class="btn primary sm" type="submit">Criar e abrir</button></div></form></section>';
  const ag = rdD('rdAg', () => ({ titulo: '', quando: '', local: '', pauta: '', municipio: '', erro: '' }));
  h += '<section class="card stack"><h2>Agenda dos conselhos e conferências</h2>' + (G.agenda.length ? '<div class="list">' + G.agenda.map(a => '<div class="item"><div class="grow"><div class="t">' + esc(a.titulo) + '</div><div class="small">' + esc(fmtDH(a.quando)) + (a.local ? ' · ' + esc(a.local) : '') + '</div></div><button class="btn ghost sm" data-act="rd-ag-del" data-id="' + a.id + '">Retirar</button></div>').join('') + '</div>' : '')
    + '<form class="stack" data-form="rd-ag"><div class="grid g2" style="gap:10px"><label class="f">Conselho, conferência ou audiência<input class="in" data-bind="rdAg.titulo" value="' + esc(ag.titulo) + '" placeholder="Conselho Municipal de Saúde de Tabira"></label><label class="f">Data e hora<input class="in" type="datetime-local" data-bind="rdAg.quando" value="' + esc(ag.quando) + '"></label><label class="f">Local<input class="in" data-bind="rdAg.local" value="' + esc(ag.local) + '"></label><label class="f">Cidade<input class="in" data-bind="rdAg.municipio" value="' + esc(ag.municipio) + '"></label></div><label class="f">Pauta (opcional)<textarea class="in" rows="2" data-bind="rdAg.pauta">' + esc(ag.pauta) + '</textarea></label><div class="erro" role="alert">' + esc(ag.erro) + '</div><div><button class="btn primary sm" type="submit">Publicar na agenda</button></div></form></section>';
  return h;
}
function rdRelatorio() {
  if (!RD.rel) { rdCarregar('rel', 'rede/relatorio'); return '<div class="loading" role="status">Carregando…</div>'; }
  if (RD.rel.erro) return rdErro(RD.rel.erro);
  const r = RD.rel; const e = r.encaminhamentos, c = r.comunicacoes, p = r.participacao;
  const tab = (titulo, obj) => '<section class="card stack"><h2>' + esc(titulo) + '</h2><div class="tablebox"><table><tbody>' + Object.entries(obj).map(([k, v]) => '<tr><td>' + esc(k) + '</td><td class="num"><b>' + esc(String(v)) + '</b></td></tr>').join('') + '</tbody></table></div></section>';
  const nomesTipo = { cras: 'CRAS', creas: 'CREAS', defensoria: 'Defensoria', deam: 'Delegacia da Mulher', delegacia: 'Delegacia', mp: 'Ministério Público', conselho_tutelar: 'Conselho Tutelar', judiciario: 'Justiça', outro: 'Outro' };
  return '<div class="banner info small">' + esc(r.aviso) + '</div><div class="row"><a class="btn primary sm" href="api/rede/relatorio?formato=csv" download>Baixar CSV</a><button class="btn ghost sm" data-act="rd-imprimir">Imprimir</button><span class="small muted">Gerado em ' + esc(fmtDH(r.geradoEm)) + (r.municipio ? ' · ' + esc(rdMunNome(r.municipio)) : ' · todos os municípios') + '</span></div>'
    + '<div class="grid g2">' + tab('Encaminhamentos', Object.assign({ Total: e.total, 'Sem recebimento há mais de 7 dias': e.semRecebimentoHaMaisDe7Dias, 'Mediana de dias até o serviço receber': e.medianaDiasAteRecebimento ?? 'menos de 5 casos' }, Object.fromEntries(Object.entries(e.porTipo).map(([k, v]) => ['Para ' + (nomesTipo[k] || k), v]))))
    + tab('Situação dos encaminhamentos', e.porStatus) + tab('Motivos', e.porCategoria)
    + tab('Comunicações à autoridade policial (Lei 13.931/2019)', { Total: c.total, Pendentes: c.pendentes, 'Pendentes com prazo vencido': c.atrasadas, 'Enviadas em até 24 horas': c.noPrazo, 'Enviadas depois de 24 horas': c.foraDoPrazo, 'Com identificação excepcional': c.excepcionais })
    + tab('Participação', Object.assign({ 'Propostas recebidas': p.propostas, 'Propostas publicadas': p.propostasPublicadas, 'Propostas com resposta': p.propostasRespondidas, 'Consultas públicas': p.consultas }, Object.fromEntries(p.avaliacoes.map(a => [a.servico + ' (' + a.n + ' avaliações)', a.media ?? 'menos de 5']))))
    + '</div>';
}

/* ---------- ações ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act^="rd-"]'); if (!t) return;
  const act = t.dataset.act, id = t.dataset.id, v = t.dataset.v;
  if (t.tagName === 'INPUT' && t.type === 'checkbox') return;
  try {
    if (act === 'rd-porta') { const d = rdD('rdGuia', () => ({ porta: '', mun: '2614600' })); d.porta = d.porta === v ? '' : v; render(); return; }
    if (act === 'rd-revogar-p') { RD.confRev = id; render(); return; }
    if (act === 'rd-revogar') { await api('POST', 'portal/rede/' + id + '/revogar', {}); RD.confRev = null; RD.meus = null; toast('Autorização retirada. O serviço não tem mais os seus dados de contato.'); render(); return; }
    if (act === 'rd-aval-nova') { UI.draft.rdAval = null; render(); return; }
    if (act === 'rd-prop-nova') { UI.draft.rdProp = null; render(); return; }
    if (act === 'rd-enc-st') { const cr = (UI.draft.rdCr || {})[id] || ''; await api('PUT', 'rede/encaminhamentos/' + id, { status: v, contrarreferencia: cr.trim() || undefined }); if (UI.draft.rdCr) delete UI.draft.rdCr[id]; toast('Atualizado.'); rdRecarregar('enc', 'pend'); return; }
    if (act === 'rd-enc-cancelar') { if (RD.confCanc !== id) { RD.confCanc = id; render(); return; } RD.confCanc = null; await api('PUT', 'rede/encaminhamentos/' + id, { status: 'cancelado' }); toast('Encaminhamento cancelado.'); rdRecarregar('enc'); return; }
    if (act === 'rd-abrir-pac') { const p = pacById(id); if (p) { UI.ubs = p.un; UI.sel.pac = id; go('enfermeira', 'mulheres'); } return; }
    if (act === 'rd-enc-novo') { UI.draft.rdEnc = { pac: id, servico: '', categoria: '', motivo: '', nome: true, telefone: false, consentimento: false, erro: '' }; render(); return; }
    if (act === 'rd-enc-fechar') { UI.draft.rdEnc = null; render(); return; }
    if (act === 'rd-com-novo') { UI.draft.rdCom = { pac: id, quando: dataHoraInput(now()), destino: 'deam-afogados', tipos: [], sinan: '', identificacao: 'sem', erro: '' }; render(); return; }
    if (act === 'rd-com-fechar') { UI.draft.rdCom = null; render(); return; }
    if (act === 'rd-oficio') {
      const todas = [].concat((RD.com && RD.com.comunicacoes) || [], ...Object.values(RD.comPac).map(x => x.comunicacoes || []));
      const c = todas.find(x => x.id === id); if (!c) return;
      UI.modal = { tipo: 'rd-oficio', html: rdOficioHtml(c) }; render(); return;
    }
    if (act === 'rd-print-oficio') { const el = document.getElementById('rd-oficio'); if (!el) return; const w = window.open('', '_blank', 'noopener=no'); if (!w) { window.print(); return; } w.document.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ofício</title><style>body{font:14px/1.5 serif;max-width:680px;margin:40px auto;padding:0 20px}</style></head><body>' + el.innerHTML + '</body></html>'); w.document.close(); w.focus(); w.print(); return; }
    if (act === 'rd-sv-editar') { const s = RD.svTodos.servicos.find(x => x.id === id); UI.draft.rdSv = { id, end: s.end || '', tel: s.tel || '', whatsapp: s.whatsapp || '', horario: s.horario || '', email: s.email || '', obs: s.obs || '', conferido: !s.conferir, erro: '' }; render(); return; }
    if (act === 'rd-sv-fechar') { UI.draft.rdSv = null; render(); return; }
    if (act === 'rd-mod') { const d = (UI.draft.rdMod || {})[id] || {}; await api('PUT', 'participe/manifestacoes/' + id, { status: v, texto: d.texto, resposta: (d.resposta || '').trim() || undefined }); toast(v === 'publicada' ? 'Publicado.' : 'Arquivado.'); RD.partG = null; render(); return; }
    if (act === 'rd-cs-st') { await api('PUT', 'participe/consultas/' + id, { status: v }); RD.partG = null; render(); return; }
    if (act === 'rd-cs-dev') { await api('PUT', 'participe/consultas/' + id, { devolutiva: (UI.draft.rdDev || {})[id] || '' }); toast('Devolutiva publicada.'); RD.partG = null; render(); return; }
    if (act === 'rd-ag-del') { await api('DELETE', 'participe/agenda/' + id); RD.partG = null; render(); return; }
    if (act === 'rd-imprimir') { window.print(); return; }
  } catch (er) { toast(msgErro(er)); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset && t.dataset.act === 'rd-com-tipo') { const d = UI.draft.rdCom; if (!d) return; d.tipos = t.checked ? Array.from(new Set((d.tipos || []).concat(t.dataset.v))) : (d.tipos || []).filter(x => x !== t.dataset.v); }
  if (t.type === 'radio' && t.dataset && t.dataset.bind && t.dataset.bind.startsWith('rd')) { setBind(t.dataset.bind, t.value); }
});
document.addEventListener('submit', async e => {
  const f = e.target; const k = f.dataset && f.dataset.form; if (!k || !k.startsWith('rd-')) return;
  e.preventDefault();
  const armadilha = f.querySelector('.rd-armadilha'); const site = armadilha ? armadilha.value : '';
  try {
    if (k === 'rd-voto') {
      const cid = f.dataset.id; const d = (UI.draft.rdVoto || {})[cid] || {};
      const sel = f.querySelector('input[type=radio]:checked'); if (!sel) { toast('Escolha uma opção.'); return; }
      const r = await api('POST', 'participe/consulta/' + cid, { opcao: Number(sel.value), texto: d.texto || '', aparelho: rdAparelho(), site });
      const vs = lsGet('cpm-votos', {}); vs[cid] = 1; lsSet('cpm-votos', vs); RD['res_' + cid] = r.consulta;
      toast(r.jaVotou ? 'Este aparelho já tinha votado nesta consulta.' : 'Voto registrado. Obrigada!'); render(); return;
    }
    if (k === 'rd-aval') {
      const d = UI.draft.rdAval; const sel = f.querySelector('input[name=nota]:checked'); d.erro = '';
      try { const r = await api('POST', 'participe/avaliacao', { servico: d.servico, nota: sel ? Number(sel.value) : 0, texto: d.texto, site }); d.ok = true; d.servico = ''; d.texto = ''; d.nota = ''; RD.part = null; }
      catch (er) { d.erro = msgErro(er); } render(); return;
    }
    if (k === 'rd-prop') {
      const d = UI.draft.rdProp; d.erro = '';
      try { await api('POST', 'participe/proposta', { tema: d.tema, municipio: d.municipio, municipioNome: RD_MUN[d.municipio] || '', texto: d.texto, site }); d.ok = true; d.texto = ''; }
      catch (er) { d.erro = msgErro(er); } render(); return;
    }
    if (k === 'rd-enc') {
      const d = UI.draft.rdEnc; d.erro = '';
      try {
        await api('POST', 'rede/encaminhamentos', { pac: d.pac, servico: d.servico, categoria: d.categoria, motivo: d.motivo, consentimento: !!d.consentimento, compartilhar: { nome: d.nome !== false, telefone: !!d.telefone }, telefone: d.tel, horario: d.horario, seguranca: d.seguranca });
        toast('Encaminhamento registrado.'); UI.draft.rdEnc = null; rdRecarregar('enc', 'pend');
      } catch (er) { d.erro = msgErro(er); render(); } return;
    }
    if (k === 'rd-com') {
      const d = UI.draft.rdCom; d.erro = '';
      try {
        await api('POST', 'rede/comunicacoes', { pac: d.pac, atendidaEm: d.quando ? new Date(d.quando).getTime() : now(), destino: d.destino, tipos: d.tipos, sinan: d.sinan, identificacao: d.identificacao, justificativa: d.justificativa, autoridade: d.autoridade, ciencia: !!d.ciencia });
        toast('Comunicação registrada. Prazo: 24 horas a partir do atendimento.'); UI.draft.rdCom = null; rdRecarregar('com', 'pend');
      } catch (er) { d.erro = msgErro(er); render(); } return;
    }
    if (k === 'rd-env') { const cid = f.dataset.id; const d = (UI.draft.rdEnv || {})[cid] || {}; await api('PUT', 'rede/comunicacoes/' + cid, { meio: d.meio, protocolo: d.protocolo }); toast('Envio registrado.'); rdRecarregar('com', 'pend'); return; }
    if (k === 'rd-sv') { const d = UI.draft.rdSv; d.erro = ''; try { await api('PUT', 'rede/servicos/' + d.id, { end: d.end, tel: d.tel, whatsapp: d.whatsapp, horario: d.horario, email: d.email, obs: d.obs, conferido: !!d.conferido }); UI.draft.rdSv = null; RD.svTodos = null; RD.sv = null; toast('Serviço atualizado.'); } catch (er) { d.erro = msgErro(er); } render(); return; }
    if (k === 'rd-cs') { const d = UI.draft.rdCs; d.erro = ''; try { await api('POST', 'participe/consultas', { titulo: d.titulo, pergunta: d.pergunta, opcoes: d.opcoes, status: 'aberta', municipio: d.municipio || undefined, fecha: d.fecha ? new Date(d.fecha + 'T23:59:00').getTime() : undefined }); UI.draft.rdCs = null; RD.partG = null; toast('Consulta aberta.'); } catch (er) { d.erro = msgErro(er); } render(); return; }
    if (k === 'rd-ag') { const d = UI.draft.rdAg; d.erro = ''; try { await api('POST', 'participe/agenda', { titulo: d.titulo, quando: d.quando ? new Date(d.quando).getTime() : 0, local: d.local, pauta: d.pauta, municipio: d.municipio }); UI.draft.rdAg = null; RD.partG = null; toast('Publicado na agenda.'); } catch (er) { d.erro = msgErro(er); } render(); return; }
  } catch (er) { toast(msgErro(er)); }
});
const dataHoraInput = ms => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
