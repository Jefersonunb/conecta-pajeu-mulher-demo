'use strict';
/* Conecta Pajeú Mulher — Teleconsultas e reuniões (equipe): agenda das salas, nova sala,
   gravações cifradas (assistir, baixar, apagar do servidor) e cofres de chaves. */

async function carregarCanais() { try { S.canais = await api('GET', 'canais'); } catch (e) { S.canais = S.canais || null; } scheduleRender(); }
async function carregarSalas() { try { S.salas = await api('GET', 'salas'); } catch (e) { S.salas = { erro: msgErro(e) }; } scheduleRender(); }
async function carregarGravacoes() { try { S.grav = await api('GET', 'gravacoes'); } catch (e) { S.grav = { erro: msgErro(e) }; } scheduleRender(); }
async function carregarCofre() { try { S.cofre = await api('GET', 'cofre'); } catch (e) { S.cofre = { erro: msgErro(e) }; } scheduleRender(); }
const TIPOS_SALA = { teleconsulta: 'Teleconsulta', interconsulta: 'Teleinterconsulta', reuniao: 'Reunião virtual' };
const fmtTam = b => b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const tlFmtDur = s => s ? Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s' : '';
const linkDaSala = id => 'sala.html#' + id;

function viewTeleconsultas() {
  const aba = UI.teleAba || 'agenda';
  const head = '<div class="pagehead"><div class="stack" style="gap:4px"><span class="eyebrow">Vídeo direto entre os aparelhos, cifrado de ponta a ponta</span><h1>Teleconsultas e reuniões</h1></div>'
    + '<div class="row"><button class="btn primary sm" data-act="tl-nova">' + ico('novo', 16) + ' Nova sala</button></div></div>'
    + '<div class="tabs" role="group" aria-label="Seções"><button data-act="tl-aba" data-v="agenda" aria-pressed="' + (aba === 'agenda') + '">Agenda</button><button data-act="tl-aba" data-v="gravacoes" aria-pressed="' + (aba === 'gravacoes') + '">Gravações</button><button data-act="tl-aba" data-v="cofre" aria-pressed="' + (aba === 'cofre') + '">' + (ehCoord() ? 'Cofres e custódia' : 'Meu cofre') + '</button></div>';
  return head + (aba === 'gravacoes' ? tlGravacoes() : aba === 'cofre' ? tlCofre() : tlAgenda());
}

/* ---------------- Agenda ---------------- */
function tlAgenda() {
  if (!S.salas) { carregarSalas(); return '<div class="loading" role="status">Carregando salas…</div>'; }
  if (S.salas.erro) return '<div class="banner warn">' + esc(S.salas.erro) + '</div>';
  let h = UI.draft.tl ? tlForm() : '';
  const agora = now();
  const lista = S.salas.filter(s => s.status !== 'encerrada' && s.quando + s.duracao * MIN + 3 * 3600e3 > agora).sort((a, b) => a.quando - b.quando);
  const antigas = S.salas.filter(s => !lista.includes(s)).sort((a, b) => b.quando - a.quando).slice(0, 8);
  const cartao = s => '<article class="card" style="gap:10px"><div class="row between" style="align-items:flex-start"><div style="min-width:0"><div class="row" style="gap:6px"><span class="tag t-agendado">' + esc(s.tipoNome) + '</span>' + (s.aberta ? '<span class="tag t-pec">Aberta</span>' : '') + (s.presentes ? '<span class="tag t-media">' + s.presentes + ' na sala</span>' : '') + (s.gravar ? '' : '<span class="tag t-baixa">Sem gravação</span>') + '</div>'
    + '<h2 style="margin:6px 0 2px">' + esc(s.titulo) + '</h2><div class="small muted">' + fmtDH(s.quando) + ' · ' + s.duracao + ' min' + (s.pacNome ? ' · ' + esc(s.pacNome) + (s.paciente ? ' (convidada)' : ' (na UBS)') : '') + '</div>'
    + '<div class="small muted">' + esc(s.profissionais.map(p => p.nome + (p.funcao ? ' · ' + p.funcao : '')).join(', ')) + '</div></div>'
    + '<div class="when"><b class="num">' + fmtH(s.quando) + '</b><span>' + fmtDia(s.quando) + '</span></div></div>'
    + '<div class="row" style="gap:6px"><a class="btn ' + (s.aberta ? 'primary' : 'outline') + ' sm" href="' + linkDaSala(s.id) + '" target="_blank" rel="noopener">' + ico('video', 16) + ' Entrar na sala</a>'
    + (s.paciente ? '<button class="btn outline sm" data-act="tl-convite" data-id="' + s.id + '">Reenviar convite</button>' : '')
    + (s.criadoPor === S.eu.id || ehCoord() ? '<button class="btn ghost sm" data-act="tl-cancelar" data-id="' + s.id + '">Cancelar</button>' : '') + '</div></article>';
  h += lista.length ? '<div class="grid g2">' + lista.map(cartao).join('') + '</div>' : vazio('Nenhuma sala marcada', 'Crie uma teleconsulta com uma mulher ou uma reunião com outros profissionais. As teleinterconsultas agendadas pela regulação aparecem aqui sozinhas.', '<button class="btn primary" data-act="tl-nova">Nova sala</button>');
  if (antigas.length) h += '<section class="card"><h2>Encerradas e passadas</h2><div class="list">' + antigas.map(s => '<div class="item"><div class="grow"><div class="t">' + esc(s.titulo) + '</div><div class="small muted">' + fmtDH(s.quando) + ' · ' + esc(s.tipoNome) + '</div></div></div>').join('') + '</div></section>';
  h += '<p class="small muted">A mídia vai direto entre os aparelhos (WebRTC). O servidor do Conecta só apresenta um aparelho ao outro: não vê nem ouve a consulta. Para conferir, peça à outra pessoa para ler o código de segurança da sala. No protótipo, cada sala comporta até 4 pessoas.</p>';
  return h;
}
function tlForm() {
  const d = UI.draft.tl;
  const pacs = all('pacientes').filter(p => S.eu.perfil !== 'enfermeira' || p.un === S.eu.unidade).sort((a, b) => a.nome.localeCompare(b.nome));
  const profs = Object.entries(PROF).filter(([id]) => id !== S.eu.id).sort((a, b) => a[1].nome.localeCompare(b[1].nome));
  const c = S.canais || {};
  const comPac = d.tipo !== 'reuniao' || d.pac;
  return '<section class="card"><h2>Nova sala</h2><form id="tl-form" class="stack">'
    + '<div class="tabs" role="group" aria-label="Tipo">' + Object.entries(TIPOS_SALA).filter(([k]) => k !== 'interconsulta').map(([k, l]) => '<button type="button" data-act="tl-tipo" data-v="' + k + '" aria-pressed="' + (d.tipo === k) + '">' + l + '</button>').join('') + '</div>'
    + '<div class="grid g2" style="gap:10px">'
    + '<label class="f">Mulher atendida' + (d.tipo === 'reuniao' ? ' (opcional)' : '') + '<select class="in" data-bind="tl.pac" data-act="rerender"><option value="">' + (d.tipo === 'reuniao' ? 'Nenhuma: reunião só da equipe' : 'Escolha…') + '</option>' + pacs.map(p => '<option value="' + p.id + '"' + (p.id === d.pac ? ' selected' : '') + '>' + esc(nomeDe(p)) + '</option>').join('') + '</select></label>'
    + '<label class="f">Título (opcional)<input class="in" data-bind="tl.titulo" value="' + esc(d.titulo || '') + '" maxlength="120" placeholder="' + (d.tipo === 'reuniao' ? 'Ex.: Discussão de caso, linha pré-natal' : 'Ex.: Retorno do pré-natal') + '"></label>'
    + '<label class="f">Data e hora<input class="in" type="datetime-local" data-bind="tl.quando" value="' + esc(d.quando || '') + '"></label>'
    + '<label class="f">Duração<select class="in" data-bind="tl.duracao">' + [20, 30, 40, 60, 90, 120].map(n => '<option value="' + n + '"' + (Number(d.duracao) === n ? ' selected' : '') + '>' + n + ' minutos</option>').join('') + '</select></label></div>'
    + '<fieldset class="stack" style="gap:6px;border:0;padding:0;margin:0"><legend class="small" style="font-weight:700">Profissionais convidados (até 3)</legend><div class="row" style="gap:6px 14px">' + (profs.length ? profs.map(([id, p]) => '<label class="row" style="gap:6px"><input type="checkbox" data-act="tl-prof" data-v="' + id + '"' + ((d.participantes || []).includes(id) ? ' checked' : '') + '> ' + esc(nomeDe(p)) + ' <span class="small muted">' + esc(PERFIL_NOME[p.perfil] + (p.area ? ' · ' + p.area : '')) + '</span></label>').join('') : '<span class="small muted">Nenhum outro profissional cadastrado.</span>') + '</div></fieldset>'
    + (d.pac ? '<label class="row" style="gap:8px"><input type="checkbox" data-bind="tl.paciente"' + (d.paciente !== false ? ' checked' : '') + '> Convidar a mulher para entrar de casa, pelo celular (ela recebe o aviso no Portal)</label>' : '')
    + (d.pac && d.paciente !== false ? '<div class="row" style="gap:6px 14px"><span class="small" style="font-weight:700">Avisar também por:</span>'
      + '<label class="row" style="gap:6px' + (c.sms ? '' : ';opacity:.55') + '"><input type="checkbox" data-bind="tl.sms"' + (d.sms ? ' checked' : '') + (c.sms ? '' : ' disabled') + '> SMS</label>'
      + '<label class="row" style="gap:6px' + (c.whatsapp ? '' : ';opacity:.55') + '"><input type="checkbox" data-bind="tl.whatsapp"' + (d.whatsapp ? ' checked' : '') + (c.whatsapp ? '' : ' disabled') + '> WhatsApp oficial</label>'
      + (!c.sms || !c.whatsapp ? '<span class="small muted">Os canais desligados dependem da coordenação (Gestão &gt; Integrações).</span>' : '') + '</div>' : '')
    + '<label class="row" style="gap:8px"><input type="checkbox" data-bind="tl.gravar"' + (d.gravar !== false ? ' checked' : '') + '> Permitir gravação (sempre com o consentimento de quem estiver na sala)</label>'
    + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div>'
    + '<div class="row"><button class="btn primary" type="submit">' + (comPac ? 'Agendar' : 'Agendar reunião') + '</button><button class="btn primary" type="button" data-act="tl-agora">Abrir agora</button><button class="btn ghost" type="button" data-act="tl-fechar">Cancelar</button></div></form></section>';
}
async function tlSalvar(agora) {
  const d = UI.draft.tl; d.erro = '';
  const quando = agora ? 0 : (d.quando ? new Date(d.quando).getTime() : 0);
  if (!agora && !quando) { d.erro = 'Escolha data e hora.'; render(); return; }
  try {
    const r = await api('POST', 'salas', { tipo: d.tipo, pac: d.pac || undefined, titulo: d.titulo, quando: quando || undefined, agora: !!agora, duracao: Number(d.duracao) || 30, participantes: d.participantes || [], paciente: d.paciente !== false, gravar: d.gravar !== false, avisar: { sms: !!d.sms, whatsapp: !!d.whatsapp } });
    UI.draft.tl = null; S.salas = null;
    const falhas = Object.entries(r.avisos || {}).filter(([, v]) => v && !v.ok).map(([k, v]) => k.toUpperCase() + ': ' + (v.erro || 'falhou'));
    toast(falhas.length ? 'Sala criada. Aviso não enviado (' + falhas.join('; ') + ').' : r.sala.paciente ? 'Sala criada. A mulher recebeu o aviso.' : 'Sala criada. Os profissionais foram avisados.');
    if (agora) window.open(linkDaSala(r.sala.id), '_blank', 'noopener');
  } catch (e) { d.erro = msgErro(e); }
  render();
}

/* ---------------- Gravações ---------------- */
function tlGravacoes() {
  if (!S.grav) { carregarGravacoes(); return '<div class="loading" role="status">Carregando gravações…</div>'; }
  if (S.grav.erro) return '<div class="banner warn">' + esc(S.grav.erro) + '</div>';
  const dias = S.grav.retencaoDias;
  const ativas = S.grav.gravacoes.filter(g => g.estado !== 'apagada');
  const vencidas = ativas.filter(g => g.estado === 'expirada');
  let h = '<p class="small muted" style="margin:0">Cada gravação é cifrada no navegador de quem gravou. O servidor guarda o arquivo cifrado por ' + dias + ' dias. Depois disso, só é possível baixar a cópia, e ela precisa sair do servidor. Para assistir, abra com a frase do seu cofre' + (ehCoord() ? ' ou com a frase de custódia' : '') + ': a gravação é decifrada só neste aparelho.</p>';
  if (vencidas.length) h += '<div class="banner warn"><b>' + vencidas.length + ' gravação(ões) passaram de ' + dias + ' dias.</b>&nbsp;Baixe a cópia, guarde no armazenamento do consórcio e apague do servidor. Enquanto isso, quem gravou não consegue fazer novas gravações.</div>';
  h += '<div class="row"><label class="btn outline sm">Abrir cópia baixada (.cpmgrav)<input type="file" accept=".cpmgrav,application/octet-stream" data-act="tl-abrir-arquivo" hidden></label>' + (Cofre.abertas.meu || Cofre.abertas.custodia ? '<button class="btn ghost sm" data-act="tl-trancar">Trancar o cofre neste aparelho</button>' : '') + '</div>';
  if (!ativas.length) return h + vazio('Nenhuma gravação no servidor', 'As gravações feitas nas salas aparecem aqui, cifradas.');
  h += '<div class="tablebox"><table><thead><tr><th>Gravação</th><th>Situação</th><th>Tamanho</th><th></th></tr></thead><tbody>' + ativas.map(g => {
    const restam = Math.ceil((g.expira - now()) / 864e5);
    const sit = g.estado === 'gravando' ? '<span class="tag t-media">Gravando</span>' : g.estado === 'expirada' ? '<span class="tag t-alta">Passou de ' + dias + ' dias: baixe</span>' : '<span class="tag ' + (restam <= 5 ? 't-media' : 't-pec') + '">No servidor por mais ' + restam + ' dia' + (restam === 1 ? '' : 's') + '</span>';
    const pode = g.estado === 'disponivel' || g.estado === 'expirada';
    return '<tr><td><b>' + esc(g.salaTitulo || 'Sala') + '</b><div class="small muted">' + fmtDH(g.inicio) + (g.duracao ? ' · ' + tlFmtDur(g.duracao) : '') + (g.pacNome ? ' · ' + esc(g.pacNome) : '') + (ehCoord() ? ' · gravou: ' + esc(g.porNome) : '') + '</div>'
      + '<div class="small muted">Consentimento: ' + esc((g.consentimento || []).filter(c => !c.gravou).map(c => c.nome + (c.aceitou ? ' concordou' : ' não concordou') + ' às ' + fmtH(c.at)).join('; ') || 'só a profissional estava na sala') + '</div></td>'
      + '<td>' + sit + (g.baixadaEm ? '<div class="small muted">Cópia guardada em ' + fmtD(g.baixadaEm) + '</div>' : '') + '</td><td class="num">' + fmtTam(g.tamanho) + '</td>'
      + '<td><div class="row" style="gap:6px;justify-content:flex-end">'
      + (g.estado === 'disponivel' ? '<button class="btn outline sm" data-act="tl-assistir" data-id="' + g.id + '">Assistir</button>' : '')
      + (pode ? '<button class="btn outline sm" data-act="tl-baixar-video" data-id="' + g.id + '">Baixar vídeo</button><button class="btn outline sm" data-act="tl-baixar-cifrado" data-id="' + g.id + '">Baixar cifrada</button>' : '')
      + (pode && g.baixadaEm ? '<button class="btn primary sm" data-act="tl-apagar" data-id="' + g.id + '">Apagar do servidor</button>' : '')
      + (pode && !g.baixadaEm && ehCoord() ? '<button class="btn ghost sm" data-act="tl-apagar-sem" data-id="' + g.id + '">Apagar sem cópia</button>' : '')
      + '</div></td></tr>';
  }).join('') + '</tbody></table></div>';
  return h;
}
// Pede a frase e abre a chave (do próprio cofre ou da custódia) que embrulhou esta gravação
async function chaveDaGravacao(g) {
  if (!S.cofre || S.cofre.erro) await carregarCofre();
  const minha = g.chaves.find(k => k.dono === 'u:' + S.eu.id), cust = g.chaves.find(k => k.dono === 'custodia');
  const tentar = async (qual, ch) => { if (Cofre.abertas[qual] && ch) { try { return await Cofre.abrirChaveGravacao(Cofre.abertas[qual], ch.chave); } catch (e) { return null; } } return null; };
  let k = await tentar('meu', minha) || await tentar('custodia', cust);
  if (k) return k;
  const opcoes = [];
  if (minha && S.cofre.meu) opcoes.push(['meu', 'Frase do meu cofre']);
  if (cust && S.cofre.custodia && S.cofre.custodia.privada) opcoes.push(['custodia', 'Frase de custódia (coordenação)']);
  if (!opcoes.length) throw new Error('Esta gravação não foi cifrada para o seu cofre.');
  const { qual, frase } = await pedirFrase(opcoes);
  const cofre = qual === 'meu' ? S.cofre.meu : S.cofre.custodia;
  Cofre.abertas[qual] = await Cofre.abrirCofre(cofre, frase);
  return Cofre.abrirChaveGravacao(Cofre.abertas[qual], (qual === 'meu' ? minha : cust).chave);
}
function sobreposicao(html) {
  const d = document.createElement('div'); d.className = 'modalwrap'; d.style.zIndex = 80;
  d.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
  document.body.appendChild(d); return d;
}
function pedirFrase(opcoes) {
  return new Promise((ok, falha) => {
    const d = sobreposicao('<h2>Abrir o cofre</h2><p class="small">A frase decifra a gravação só neste aparelho. Ela não vai para o servidor.</p><form class="stack" id="tl-frase">'
      + (opcoes.length > 1 ? '<label class="f">Cofre<select class="in" name="qual">' + opcoes.map(o => '<option value="' + o[0] + '">' + esc(o[1]) + '</option>').join('') + '</select></label>' : '<input type="hidden" name="qual" value="' + opcoes[0][0] + '"><p class="small"><b>' + esc(opcoes[0][1]) + '</b></p>')
      + '<label class="f">Frase<input class="in" name="frase" type="password" autocomplete="off" required></label><div class="erro" role="alert"></div><div class="row"><button class="btn primary" type="submit">Abrir</button><button class="btn ghost" type="button" data-x>Cancelar</button></div></form>');
    const f = d.querySelector('form');
    d.querySelector('[data-x]').onclick = () => { d.remove(); falha(new Error('cancelado')); };
    f.addEventListener('submit', async ev => {
      ev.preventDefault(); ev.stopPropagation();
      const qual = f.elements.qual.value, frase = f.elements.frase.value, err = f.querySelector('.erro');
      err.textContent = 'Abrindo…';
      try { await Cofre.abrirCofre(qual === 'meu' ? S.cofre.meu : S.cofre.custodia, frase); d.remove(); ok({ qual, frase }); }
      catch (e) { err.textContent = e.message; }
    }, true);
    f.elements.frase.focus();
  });
}
function progresso(texto) { const d = sobreposicao('<h2>' + esc(texto) + '</h2><p class="small muted" id="tl-prog">Preparando…</p>'); return { el: d, set: t => { const p = d.querySelector('#tl-prog'); if (p) p.textContent = t; }, fim: () => d.remove() }; }
async function baixarCifra(g, modo) {
  const r = await fetch('api/gravacoes/' + g.id + '/arquivo?modo=' + modo, { headers: { 'X-Cliente': CLIENTE } });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.erro || 'Erro ' + r.status); }
  return r.arrayBuffer();
}
async function decifrarGravacao(g, modo, pr) {
  const k = await chaveDaGravacao(g);
  pr.set('Baixando o arquivo cifrado (' + fmtTam(g.tamanho) + ')…');
  const buf = await baixarCifra(g, modo);
  pr.set('Decifrando neste aparelho…');
  const partes = await Cofre.decifrar(k, buf, f => pr.set('Decifrando neste aparelho… ' + Math.round(f * 100) + '%'));
  return new Blob(partes, { type: (g.mime || 'video/webm').split(';')[0] });
}
function tocarVideo(blob, titulo) {
  const url = URL.createObjectURL(blob);
  const d = sobreposicao('<div class="row between"><h2>' + esc(titulo) + '</h2><button class="btn ghost sm" data-x>Fechar</button></div><video controls autoplay playsinline style="width:100%;max-height:70vh;background:#000;border-radius:10px" src="' + url + '"></video><p class="small muted">Decifrada só neste aparelho. Ao fechar, a cópia aberta é descartada.</p>');
  d.querySelector('[data-x]').onclick = () => { const v = d.querySelector('video'); v.pause(); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); d.remove(); };
}
function tlSalvarArquivo(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
const nomeArquivo = (g, ext) => 'gravacao-' + new Date(g.inicio).toISOString().slice(0, 16).replace(/[:T]/g, '-') + '-' + g.id.slice(1, 7) + '.' + ext;
async function marcarBaixada(g) { try { await api('POST', 'gravacoes/' + g.id + '/baixada', {}); } catch (e) {} S.grav = null; render(); }
async function tlAcaoGravacao(act, id) {
  const g = S.grav && S.grav.gravacoes && S.grav.gravacoes.find(x => x.id === id); if (!g) return;
  if (act === 'tl-apagar' || act === 'tl-apagar-sem') {
    if (!confirm(act === 'tl-apagar' ? 'Apagar do servidor? A cópia que você baixou passa a ser a única. Confirme que ela está guardada no armazenamento do consórcio.' : 'Apagar SEM cópia? A gravação deixa de existir. Esta ação fica registrada.')) return;
    try { await api('DELETE', 'gravacoes/' + id + (act === 'tl-apagar-sem' ? '?semCopia=1' : '')); toast('Gravação apagada do servidor.'); } catch (e) { toast(msgErro(e)); }
    S.grav = null; render(); return;
  }
  let pr = null;
  try {
    if (act === 'tl-baixar-cifrado') {
      pr = progresso('Baixando a cópia cifrada');
      const buf = await baixarCifra(g, 'baixar');
      tlSalvarArquivo(Cofre.empacotar({ id: g.id, inicio: g.inicio, duracao: g.duracao, mime: g.mime, sala: g.salaTitulo, chaves: g.chaves }, buf), nomeArquivo(g, 'cpmgrav'));
      pr.fim(); toast('Cópia cifrada baixada. Ela só abre com a frase do cofre ou da custódia.'); await marcarBaixada(g); return;
    }
    pr = progresso(act === 'tl-assistir' ? 'Abrindo a gravação' : 'Preparando o vídeo');
    const blob = await decifrarGravacao(g, act === 'tl-assistir' ? 'ver' : 'baixar', pr);
    pr.fim();
    if (act === 'tl-assistir') tocarVideo(blob, g.salaTitulo || 'Gravação');
    else { tlSalvarArquivo(blob, nomeArquivo(g, (g.mime || '').includes('mp4') ? 'mp4' : 'webm')); toast('Vídeo baixado sem cifra. Guarde-o só no armazenamento protegido do consórcio.'); await marcarBaixada(g); }
  } catch (e) { if (pr) pr.fim(); if (e.message !== 'cancelado') toast(e.message); }
}
async function abrirArquivoBaixado(arquivo) {
  let pr = null;
  try {
    const { meta, quadros } = Cofre.desempacotar(await arquivo.arrayBuffer());
    pr = progresso('Abrindo a cópia baixada');
    const k = await chaveDaGravacao({ chaves: meta.chaves });
    const partes = await Cofre.decifrar(k, quadros, f => pr.set('Decifrando… ' + Math.round(f * 100) + '%'));
    pr.fim(); tocarVideo(new Blob(partes, { type: (meta.mime || 'video/webm').split(';')[0] }), (meta.sala || 'Gravação') + ' · ' + fmtDH(meta.inicio));
  } catch (e) { if (pr) pr.fim(); if (e.message !== 'cancelado') toast(e.message); }
}

/* ---------------- Cofres ---------------- */
function tlCofre() {
  if (!S.cofre) { carregarCofre(); return '<div class="loading" role="status">Carregando…</div>'; }
  if (S.cofre.erro) return '<div class="banner warn">' + esc(S.cofre.erro) + '</div>';
  const c = S.cofre, d = UI.draft.cofre || {};
  const form = (qual, titulo, texto) => '<form id="tl-cofre" data-qual="' + qual + '" class="stack" style="gap:10px"><h3 style="margin:0">' + titulo + '</h3><p class="small" style="margin:0">' + texto + '</p>'
    + '<div class="grid g2" style="gap:10px"><label class="f">Frase (mínimo 10 caracteres)<input class="in" type="password" name="f1" autocomplete="new-password" minlength="10" required></label><label class="f">Repita a frase<input class="in" type="password" name="f2" autocomplete="new-password" minlength="10" required></label></div>'
    + '<div class="erro" role="alert">' + esc(d.erro || '') + '</div><div class="row"><button class="btn primary" type="submit">Criar</button></div></form>';
  let h = '<section class="card"><h2>Meu cofre de gravações</h2>' + (c.meu ? '<p style="margin:0"><span class="tag t-pec">Criado em ' + fmtD(c.meu.criado) + '</span> As gravações que você fizer são cifradas para este cofre e para a custódia.</p><p class="small muted" style="margin:0">Esqueceu a frase? Ninguém consegue recuperá-la. A coordenação abre as gravações com a chave de custódia. Você pode criar um cofre novo: as gravações antigas continuam abrindo com a frase antiga ou pela custódia.</p><div class="row"><button class="btn ghost sm" data-act="tl-cofre-novo">Criar cofre novo</button></div>' + (d.novo ? form('meu', 'Cofre novo', 'Substitui o cofre atual para as próximas gravações.') : '')
    : form('meu', 'Crie sua frase de gravação', 'A frase cifra a chave que abre as suas gravações. Ela não sai deste aparelho e não é guardada em lugar nenhum. Use uma frase longa que você consiga lembrar.')) + '</section>';
  h += '<section class="card"><h2>Chave de custódia da coordenação</h2>'
    + (c.custodia ? '<p style="margin:0"><span class="tag t-pec">Criada em ' + fmtD(c.custodia.criado) + '</span> Toda gravação também é cifrada para esta chave. Ela garante que a coordenação abra uma gravação se a profissional sair da equipe ou esquecer a frase.</p>'
      : '<div class="banner warn">Ninguém consegue gravar enquanto a coordenação não criar a chave de custódia.</div>')
    + (ehCoord() ? (c.custodia ? '' : form('custodia', 'Criar a chave de custódia', 'Recomendado: duas pessoas da coordenação definem a frase juntas e guardam uma cópia em envelope lacrado. Quem tiver a frase abre qualquer gravação.')) : '')
    + '</section>';
  return h;
}
async function tlCriarCofre(f) {
  const d = UI.draft.cofre = UI.draft.cofre || {}; d.erro = '';
  const a = f.elements.f1.value, b = f.elements.f2.value, qual = f.dataset.qual;
  if (a.length < 10) { d.erro = 'Use pelo menos 10 caracteres.'; render(); return; }
  if (a !== b) { d.erro = 'As duas frases não são iguais.'; render(); return; }
  try {
    toast('Criando as chaves neste aparelho…');
    const cf = await Cofre.criarCofre(a);
    await api('PUT', qual === 'custodia' ? 'cofre/custodia' : 'cofre', Object.assign(cf, { substituir: !!(S.cofre && (qual === 'custodia' ? S.cofre.custodia : S.cofre.meu)) }));
    UI.draft.cofre = {}; S.cofre = null; toast(qual === 'custodia' ? 'Chave de custódia criada.' : 'Cofre criado.'); carregarCanais();
  } catch (e) { d.erro = e.status ? msgErro(e) : e.message; }
  render();
}

/* ---------------- Contato pelos canais oficiais ---------------- */
function canalModal(pac, canal) {
  const p = pacById(pac); if (!p) return;
  const n = primeiroNome(p.nome), un = UNIDADES[p.un] || {};
  const padrao = 'Olá, ' + n + '. Aqui é ' + S.eu.nome + ', da equipe de saúde' + (un.ubs ? ' da ' + un.ubs : '') + '. ';
  const d = sobreposicao('<div class="row between"><h2>' + (canal === 'sms' ? 'Enviar SMS' : 'Enviar pelo WhatsApp') + '</h2><button class="btn ghost sm" data-x>Fechar</button></div>'
    + '<p class="small">Para ' + esc(nomeDe(p)) + (p.tel ? ' · final ' + esc(String(p.tel).slice(-4)) : '') + '. ' + (canal === 'sms' ? 'O SMS não é cifrado: ' : 'O WhatsApp oficial passa pela Meta: ') + '<b>não escreva diagnóstico nem resultado</b>. Use para avisar e chamar para o Portal ou para a sala.</p>'
    + '<form class="stack"><label class="f">Mensagem<textarea class="in" name="txt" rows="4" maxlength="' + (canal === 'sms' ? 300 : 1000) + '">' + esc(padrao) + '</textarea></label><div class="erro" role="alert"></div><div class="row"><button class="btn primary" type="submit">Enviar</button></div></form>');
  d.querySelector('[data-x]').onclick = () => d.remove();
  const f = d.querySelector('form');
  f.addEventListener('submit', async ev => {
    ev.preventDefault(); ev.stopPropagation();
    const b = f.querySelector('button'); b.disabled = true;
    try { await api('POST', 'contato/' + pac + '/' + canal, { txt: f.elements.txt.value }); d.remove(); toast(canal === 'sms' ? 'SMS enviado.' : 'Mensagem enviada pelo WhatsApp.'); }
    catch (e) { f.querySelector('.erro').textContent = msgErro(e); b.disabled = false; }
  }, true);
}
async function ligarCentral(pac) {
  if (!confirm('A central telefônica vai ligar primeiro para o seu celular cadastrado. Quando você atender, ela liga para a mulher, que vê o número da unidade. Ligar?')) return;
  try { const r = await api('POST', 'contato/' + pac + '/ligar', {}); toast(r.aviso || 'Ligação iniciada.'); } catch (e) { toast(msgErro(e)); }
}

/* ---------------- Eventos ---------------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act^="tl-"],[data-act="canal-enviar"],[data-act="ligar-central"]'); if (!t) return;
  const act = t.dataset.act, id = t.dataset.id, v = t.dataset.v;
  if (t.tagName === 'INPUT' && t.type === 'file') return;
  if (act === 'tl-aba') { UI.teleAba = v; saveUI(); render(); }
  else if (act === 'tl-nova') { UI.teleAba = 'agenda'; UI.draft.tl = { tipo: 'teleconsulta', pac: '', titulo: '', quando: '', duracao: 30, participantes: [], paciente: true, gravar: true }; if (S.eu.perfil === 'especialista' || UI.view !== 'teleconsultas') { UI.view = 'teleconsultas'; } render(); window.scrollTo(0, 0); }
  else if (act === 'tl-fechar') { UI.draft.tl = null; render(); }
  else if (act === 'tl-tipo') { UI.draft.tl.tipo = v; render(); }
  else if (act === 'tl-prof') { const d = UI.draft.tl; const l = d.participantes || []; d.participantes = t.checked ? (l.length >= 3 ? (t.checked = false, toast('No protótipo, até 3 profissionais convidados.'), l) : l.concat(v)) : l.filter(x => x !== v); }
  else if (act === 'tl-agora') await tlSalvar(true);
  else if (act === 'tl-cancelar') { if (!confirm('Cancelar esta sala? Quem foi convidado recebe o aviso.')) return; try { await api('POST', 'salas/' + id + '/cancelar', {}); toast('Sala cancelada.'); } catch (er) { toast(msgErro(er)); } S.salas = null; render(); }
  else if (act === 'tl-convite') {
    const c = S.canais || {};
    const sms = c.sms && confirm('Reenviar o convite também por SMS?'), wa = c.whatsapp && confirm('Reenviar o convite também pelo WhatsApp oficial?');
    try { const r = await api('POST', 'salas/' + id + '/convite', { sms, whatsapp: wa }); toast('Convite reenviado.' + (r.linkConvite ? ' Link novo gerado.' : '')); } catch (er) { toast(msgErro(er)); }
  }
  else if (act === 'tl-cofre-novo') { UI.draft.cofre = { novo: true }; render(); }
  else if (act === 'tl-trancar') { delete Cofre.abertas.meu; delete Cofre.abertas.custodia; toast('Cofre trancado neste aparelho.'); render(); }
  else if (['tl-assistir', 'tl-baixar-video', 'tl-baixar-cifrado', 'tl-apagar', 'tl-apagar-sem'].includes(act)) await tlAcaoGravacao(act, id);
  else if (act === 'canal-enviar') canalModal(id, t.dataset.canal);
  else if (act === 'ligar-central') await ligarCentral(id);
});
document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.act === 'tl-abrir-arquivo' && t.files && t.files[0]) { abrirArquivoBaixado(t.files[0]); t.value = ''; } });
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id === 'tl-form') { e.preventDefault(); e.stopImmediatePropagation(); await tlSalvar(false); }
  else if (f.id === 'tl-cofre') { e.preventDefault(); e.stopImmediatePropagation(); await tlCriarCofre(f); }
}, true);

/* ---------------- Gestão > Integrações: canais e vídeo ---------------- */
function tlIntegracoes(c) {
  if (!c) return '';
  const res = S.tlRes || {};
  const tag = ok => ok ? '<span class="tag t-pec">Configurado</span>' : '<span class="tag t-baixa">Não configurado</span>';
  const campo = (nome, rot, valor, extra) => '<label class="f">' + rot + '<input class="in" name="' + nome + '" value="' + esc(valor || '') + '"' + (extra || '') + '></label>';
  const segredo = (nome, rot, tem) => '<label class="f">' + rot + '<input class="in" type="password" name="' + nome + '" autocomplete="new-password" placeholder="' + (tem ? 'guardado (preencha só para trocar)' : '') + '"></label>';
  const msg = k => res[k] ? '<div class="banner ' + (res[k].ok ? 'info' : 'warn') + ' small">' + esc(res[k].txt) + '</div>' : '';
  const testar = canal => '<div class="row" style="gap:6px"><input class="in" style="max-width:220px" name="tel-teste" placeholder="Celular para teste (DDD)"><button class="btn outline sm" type="button" data-act="tl-testar" data-v="' + canal + '">Testar</button></div>';
  let h = '<section class="card" id="canais"><h2>Vídeo, gravações e canais de contato</h2>'
    + '<p class="small muted">Vídeo e conversa nas salas do Conecta são de ponta a ponta. SMS, WhatsApp e ligação telefônica <b>não são</b>: servem para avisar, lembrar e ligar, sem conteúdo clínico.</p>';
  h += '<form data-form="tl-canal" data-canal="video" class="stack conn"><div class="row between"><b>Salas de vídeo (WebRTC direto entre aparelhos)</b><span class="tag t-pec">Em uso</span></div>'
    + '<div class="grid g2" style="gap:10px">' + campo('stun', 'Servidor STUN', c.ice.stun, ' placeholder="stun:stun.l.google.com:19302"') + campo('turnUrl', 'Servidor TURN (coturn)', c.ice.turnUrl, ' placeholder="turn:turn.consorcio.pe.gov.br:3478"') + segredo('turnSegredo', 'Segredo do TURN (static-auth-secret)', c.ice.turnSegredo)
    + campo('retencao', 'Dias de gravação no servidor', String(c.retencaoDias), ' type="number" min="1" max="365"') + '</div>'
    + '<p class="small muted" style="margin:0">Sem TURN, a chamada pode falhar em redes 4G que bloqueiam conexão direta. O TURN só retransmite pacotes cifrados. Custódia das gravações: ' + (c.custodia ? 'criada.' : '<b>não criada</b> (Teleconsultas &gt; Cofres e custódia).') + '</p>'
    + msg('video') + '<div><button class="btn primary sm" type="submit">Salvar</button></div></form>';
  h += '<form data-form="tl-canal" data-canal="sms" class="stack conn"><div class="row between"><b>SMS · SMS Gateway for Android (código aberto)</b>' + tag(c.sms.configurado) + '</div>'
    + '<p class="small muted" style="margin:0">Um celular Android com chip do consórcio envia os SMS. Endereço no modo local: <span class="num">http://IP-DO-CELULAR:8080/message</span>. No servidor próprio ou na nuvem: <span class="num">https://…/3rdparty/v1/messages</span>.</p>'
    + '<div class="grid g2" style="gap:10px">' + campo('url', 'Endereço de envio', c.sms.url) + campo('usuario', 'Usuário', c.sms.usuario, ' autocomplete="off"') + segredo('senha', 'Senha', c.sms.configurado) + '</div>'
    + msg('sms') + '<div class="row"><button class="btn primary sm" type="submit">Salvar</button>' + (c.sms.configurado ? testar('sms') : '') + '</div></form>';
  h += '<form data-form="tl-canal" data-canal="whatsapp" class="stack conn"><div class="row between"><b>WhatsApp Business Platform (API oficial da Meta)</b>' + tag(c.whatsapp.configurado) + '</div>'
    + '<p class="small muted" style="margin:0">Exige conta empresarial verificada (CNPJ), número exclusivo e modelo de mensagem aprovado com um parâmetro no corpo ({{1}}). Webhook para cadastrar no app da Meta: <span class="num">' + esc(c.whatsapp.webhook) + '</span> (campos <i>messages</i> e <i>calls</i>). Ligações exigem limite de 2.000 mensagens e a permissão da mulher.</p>'
    + '<div class="grid g2" style="gap:10px">' + campo('numeroId', 'Identificador do número (Phone number ID)', c.whatsapp.numeroId, ' inputmode="numeric"') + segredo('token', 'Token de acesso (System User)', c.whatsapp.configurado)
    + segredo('segredo', 'Segredo do app (App Secret)', c.whatsapp.segredo) + segredo('verificacao', 'Token de verificação do webhook', c.whatsapp.verificacao)
    + campo('modelo', 'Nome do modelo aprovado', c.whatsapp.modelo, ' placeholder="aviso_conecta"') + campo('idioma', 'Idioma do modelo', c.whatsapp.idioma) + '</div>'
    + msg('whatsapp') + '<div class="row"><button class="btn primary sm" type="submit">Salvar</button>' + (c.whatsapp.configurado ? testar('whatsapp') : '') + '</div></form>';
  h += '<form data-form="tl-canal" data-canal="telefonia" class="stack conn"><div class="row between"><b>Ligação telefônica · Asterisk (código aberto)</b>' + tag(c.telefonia.configurado) + '</div>'
    + '<p class="small muted" style="margin:0">A central liga primeiro para o celular da profissional (cadastrado em Usuários) e depois para a mulher, que vê o número da unidade. Precisa de uma operadora SIP contratada. Modelo de configuração na pasta <span class="num">telefonia/</span>.</p>'
    + '<div class="grid g2" style="gap:10px">' + campo('host', 'Servidor da central (AMI)', c.telefonia.host, ' placeholder="asterisk"') + campo('porta', 'Porta AMI', c.telefonia.porta) + campo('usuario', 'Usuário AMI', c.telefonia.usuario, ' autocomplete="off"') + segredo('senha', 'Senha AMI', c.telefonia.configurado)
    + campo('tronco', 'Tronco SIP (endpoint)', c.telefonia.tronco) + campo('contexto', 'Contexto de saída', c.telefonia.contexto) + campo('bina', 'Número exibido (bina)', c.telefonia.bina, ' placeholder="8738471163"') + '</div>'
    + msg('telefonia') + '<div class="row"><button class="btn primary sm" type="submit">Salvar</button>' + (c.telefonia.configurado ? testar('telefonia') : '') + '</div></form>';
  return h + '</section>';
}
async function tlSalvarCanal(f) {
  const canal = f.dataset.canal, v = n => f.elements[n] ? f.elements[n].value : undefined;
  const corpo = canal === 'video' ? { ice: { stun: v('stun'), turnUrl: v('turnUrl'), turnSegredo: v('turnSegredo') }, retencaoDias: v('retencao') }
    : canal === 'sms' ? { sms: { url: v('url'), usuario: v('usuario'), senha: v('senha') } }
    : canal === 'whatsapp' ? { whatsapp: { numeroId: v('numeroId'), token: v('token'), segredo: v('segredo'), verificacao: v('verificacao'), modelo: v('modelo'), idioma: v('idioma') } }
    : { telefonia: { host: v('host'), porta: v('porta'), usuario: v('usuario'), senha: v('senha'), tronco: v('tronco'), contexto: v('contexto'), bina: v('bina') } };
  S.tlRes = S.tlRes || {};
  try { const r = await api('PUT', 'integracoes/canais', corpo); if (S.integ) S.integ.canais = r; S.tlRes[canal] = { ok: true, txt: 'Salvo.' }; carregarCanais(); }
  catch (e) { S.tlRes[canal] = { ok: false, txt: msgErro(e) }; }
  render();
}
document.addEventListener('submit', async e => { const f = e.target; if (f.dataset && f.dataset.form === 'tl-canal') { e.preventDefault(); e.stopImmediatePropagation(); await tlSalvarCanal(f); } }, true);
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act="tl-testar"]'); if (!t) return;
  const f = t.closest('form'); const tel = f.elements['tel-teste'].value; const canal = t.dataset.v;
  S.tlRes = S.tlRes || {};
  try { const r = await api('POST', 'integracoes/canais/testar', { canal, tel }); S.tlRes[canal] = { ok: !!r.ok, txt: r.ok ? (canal === 'telefonia' ? 'A central aceitou a ligação de teste.' : 'Mensagem de teste enviada.') : (r.erro || 'Falhou.') }; }
  catch (er) { S.tlRes[canal] = { ok: false, txt: msgErro(er) }; }
  render();
});
