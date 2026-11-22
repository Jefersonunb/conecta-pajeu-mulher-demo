'use strict';
/* Conecta Pajeú Mulher — sala de teleconsulta e reunião virtual.
   Vídeo e voz vão direto entre os aparelhos (WebRTC, DTLS-SRTP): o servidor só repassa a sinalização.
   O "código de segurança" de cada par vem das impressões digitais DTLS que os dois navegadores veem;
   se alguém no meio trocasse as chaves, as palavras não bateriam.
   A gravação é composta e cifrada aqui, no navegador da profissional, antes de ir para o servidor. */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CLIENTE = 'sala-' + Math.random().toString(36).slice(2);
async function api(metodo, caminho, corpo, extra) {
  const r = await fetch('api/' + caminho, Object.assign({ method: metodo, headers: Object.assign({ 'X-Cliente': CLIENTE }, corpo && !(corpo instanceof Uint8Array) ? { 'Content-Type': 'application/json' } : {}), body: corpo ? (corpo instanceof Uint8Array ? corpo : JSON.stringify(corpo)) : undefined }, extra || {}));
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.erro || ('Erro ' + r.status)), { status: r.status, corpo: j });
  return j;
}
const ICO = {
  mic: '<path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  micOff: '<path d="M3 3l18 18M9 9v3a3 3 0 0 0 5 2.2M15 9.3V6a3 3 0 0 0-5.7-1.3"/><path d="M5 11a7 7 0 0 0 11 5.7M19 11a7 7 0 0 1-.6 2.8M12 18v3"/>',
  cam: '<rect x="3" y="6" width="13" height="12" rx="1"/><path d="M16 10l5-3v10l-5-3z"/>',
  camOff: '<path d="M3 3l18 18M16 16v2H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h2M10 6h5a1 1 0 0 1 1 1v3l5-3v10"/>',
  tela: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M8 20h8M12 16v4"/>',
  conversa: '<path d="M4 5h16v11H9l-5 4z"/>',
  codigo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  gravar: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  sair: '<path d="M4 15c4-4 12-4 16 0l-2 3-3-1v-3c-2-.7-4-.7-6 0v3l-3 1z"/>',
  convite: '<path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/>'
};
const svg = k => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[k] + '</svg>';
const RUA = '<svg class="rua" viewBox="0 0 360 22" preserveAspectRatio="none" aria-hidden="true"><path fill="#E77F9A" d="M0 22V8h14V4h20v4h14v14z"/><path fill="#23409A" d="M48 22V6q20-8 40 0v16z"/><path fill="#E9A72B" d="M88 22V10l22-8 22 8v12z"/><path fill="#4FB39E" d="M132 22V8h12V3h22v5h12v14z"/><path fill="#E77F9A" d="M178 22V6q22-8 44 0v16z"/><path fill="#23409A" d="M222 22V9l24-8 24 8v13z"/><path fill="#4FB39E" d="M270 22V8h12V4h20v4h12v14z"/><path fill="#E9A72B" d="M314 22V6q23-8 46 0v16z"/></svg>';
const PALAVRAS = 'açude agave aipim alpendre angico arara aroeira baião bode bodega bolo buriti cabra cacimba caju cajá calango cambão canoa carnaúba catingueira cavalo cerca chapéu chuva cocada coco cordel coruja cuscuz espora facheiro farinha feira feijão fogueira forró fubá gado galo gibão goiaba graviola jabuti jandaia jangada jatobá jerimum juazeiro lagoa lajedo lamparina lua macaxeira mandacaru mangaba manga maracujá mel milho moenda mulungu oiticica onça paçoca palma pamonha panela pequi pilão pitomba preá quixabeira rapadura rede riacho roça sabiá sanfona seriema serra sertão siriguela sol tamarindo tapioca tatu toada trovão umbu umburana urubu vaqueiro viola zabumba aboio acauã algodão andorinha baraúna beiju bezerro cacto canário carcará cigarra cuia curral estrela facão flauta fole galinha garapa gavião girassol inhame jumento mocó nuvem pandeiro pião queijo sela tambor terreiro triângulo vento'.split(' ');

const E = { id: null, token: null, info: null, eu: null, sessao: null, local: null, video: true, audio: true, pares: new Map(), es: null, msgs: [], naoLidas: 0, painel: null, gravacao: null, gravandoPor: null, consent: null, telaStream: null, inicio: 0, cofre: null, encerrou: false };

/* ---------------- Entrada ---------------- */
async function iniciar() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('wa:')) return modoWhatsApp(h.slice(3));
  const [id, token] = h.split('.');
  E.id = id; E.token = token || sessionStorage.getItem('cpm-sala-' + id) || null;
  if (E.token) { sessionStorage.setItem('cpm-sala-' + id, E.token); history.replaceState(null, '', 'sala.html#' + id); }
  if (!/^s[a-z0-9-]{3,40}$/.test(id || '')) return telaSaida('Link de sala inválido', 'Confira o link que você recebeu ou abra a sala pelo Conecta.');
  try { E.info = await api('GET', 'salas/' + id + '/info' + (E.token ? '?k=' + encodeURIComponent(E.token) : '')); }
  catch (e) {
    if (e.status === 401) return telaSaida('Entre no Conecta para abrir a sala', 'Use seu login da equipe ou do Portal da Mulher e volte a esta página.', '<a class="btn primario" href="./#portal-entrar">Portal da Mulher</a> <a class="btn claro" href="./#equipe">Sou da equipe</a>');
    return telaSaida('Não foi possível abrir a sala', e.message);
  }
  antessala();
}
function telaSaida(titulo, texto, extra) {
  $('#sala').innerHTML = RUA + '<div class="saida"><div class="cartao"><h1>' + esc(titulo) + '</h1><p>' + esc(texto) + '</p>' + (extra ? '<div class="linha">' + extra + '</div>' : '<div class="linha"><a class="btn claro" href="./">Voltar ao Conecta</a></div>') + '</div></div>';
}
const fmtQuando = ms => new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(ms);

async function abrirCamera() {
  const pedir = c => navigator.mediaDevices.getUserMedia(c);
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Este navegador não permite usar câmera e microfone aqui. Abra pelo endereço https do Conecta.');
  try { return await pedir({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 20, max: 24 } } }); }
  catch (e) { try { const s = await pedir({ audio: true }); E.video = false; return s; } catch (e2) { return null; } }
}
async function antessala() {
  const i = E.info;
  const quando = i.aberta ? 'A sala está aberta.' : i.status === 'encerrada' ? 'Esta sala já foi encerrada.' : 'A sala abre ' + fmtQuando(i.abreEm) + '.';
  $('#sala').innerHTML = RUA + '<div class="antessala"><form class="cartao" id="formentrar">'
    + '<div><span class="selo">' + svg('codigo').replace('<svg', '<svg width="16" height="16" style="stroke:currentColor;fill:none;stroke-width:2"') + ' Protegida de ponta a ponta</span></div>'
    + '<h1>' + esc(i.titulo) + '</h1>'
    + '<p class="muted">' + esc(i.tipoNome) + (i.profissional ? ' com ' + esc(i.profissional) : '') + ' · ' + esc(fmtQuando(i.quando)) + '. ' + esc(quando) + '</p>'
    + '<div class="previa"><video id="previa" autoplay playsinline muted></video><div class="sem" id="semcam">Ligando a câmera…</div></div>'
    + '<div class="alterna"><button type="button" id="t-mic" aria-pressed="true">Microfone ligado</button><button type="button" id="t-cam" aria-pressed="true">Câmera ligada</button></div>'
    + (i.pedeNascimento ? '<label class="f" for="nasc">Sua data de nascimento (para confirmar que é você)<input class="in" id="nasc" type="date" required></label>' : '')
    + '<div class="erro" id="erro" role="alert"></div>'
    + '<div class="linha"><button class="btn primario" type="submit" id="entrar"' + (i.aberta ? '' : ' disabled') + '>Entrar na sala</button><a class="btn claro" href="./">Voltar</a></div>'
    + '<p class="muted" style="font-size:14.5px">O vídeo vai direto do seu aparelho para o da outra pessoa, cifrado. O servidor do Conecta não vê nem ouve a consulta. A gravação só acontece se você concordar.</p>'
    + '</form></div>';
  E.local = await abrirCamera();
  const v = $('#previa');
  if (E.local) { v.srcObject = E.local; $('#semcam').classList.add('oculto'); if (!E.video) { $('#semcam').textContent = 'Sem câmera: você vai entrar só com áudio.'; $('#semcam').classList.remove('oculto'); $('#t-cam').disabled = true; } }
  else $('#semcam').textContent = 'Não foi possível usar câmera nem microfone. Libere o acesso no navegador e recarregue a página.';
  $('#t-mic').onclick = e => { E.audio = !E.audio; aplicarFaixas(); e.target.setAttribute('aria-pressed', E.audio); e.target.textContent = E.audio ? 'Microfone ligado' : 'Microfone desligado'; };
  $('#t-cam').onclick = e => { E.video = !E.video; aplicarFaixas(); e.target.setAttribute('aria-pressed', E.video); e.target.textContent = E.video ? 'Câmera ligada' : 'Câmera desligada'; };
  $('#formentrar').onsubmit = async ev => {
    ev.preventDefault(); $('#entrar').disabled = true; $('#erro').textContent = '';
    try {
      E.sessao = await api('POST', 'salas/' + E.id + '/entrar', { k: E.token || undefined, nasc: $('#nasc') ? $('#nasc').value : undefined });
      if (E.sessao.papel === 'equipe') { try { E.eu = (await api('GET', 'eu')).usuario; } catch (e) {} }
      chamada();
    } catch (e) { $('#erro').textContent = e.message; $('#entrar').disabled = false; }
  };
  if (!i.aberta && i.status !== 'encerrada') setTimeout(async () => { try { E.info = await api('GET', 'salas/' + E.id + '/info' + (E.token ? '?k=' + encodeURIComponent(E.token) : '')); if (E.info.aberta) { const b = $('#entrar'); if (b) b.disabled = false; } } catch (e) {} }, Math.max(5000, Math.min(60000, i.abreEm - Date.now())));
}
function aplicarFaixas() {
  if (!E.local) return;
  for (const t of E.local.getAudioTracks()) t.enabled = E.audio;
  for (const t of E.local.getVideoTracks()) t.enabled = E.video;
  enviar('estado', { audio: E.audio, video: E.video });
}

/* ---------------- Chamada ---------------- */
function chamada() {
  E.inicio = Date.now();
  $('#sala').innerHTML = '<div class="topo"><div class="cresce"><b>' + esc(E.sessao.titulo) + '</b><span class="sub" id="tempo">' + esc(E.sessao.tipoNome) + '</span></div>'
    + '<span class="chip seguro" title="Vídeo e voz cifrados entre os aparelhos">Ponta a ponta</span><span class="chip rec oculto" id="rec">Gravando</span></div>'
    + '<div class="palco n1" id="palco"></div>'
    + '<nav class="comandos" aria-label="Comandos da chamada">'
    + '<button class="cmd" id="c-mic" aria-pressed="' + E.audio + '">' + svg(E.audio ? 'mic' : 'micOff') + '<span>Microfone</span></button>'
    + '<button class="cmd" id="c-cam" aria-pressed="' + E.video + '"' + (E.local && E.local.getVideoTracks().length ? '' : ' disabled') + '>' + svg(E.video ? 'cam' : 'camOff') + '<span>Câmera</span></button>'
    + (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && E.sessao.papel === 'equipe' ? '<button class="cmd" id="c-tela" aria-pressed="false">' + svg('tela') + '<span>Mostrar tela</span></button>' : '')
    + '<button class="cmd" id="c-conversa">' + svg('conversa') + '<span>Conversa</span></button>'
    + '<button class="cmd" id="c-codigo">' + svg('codigo') + '<span>Código</span></button>'
    + (E.sessao.podeGravar ? '<button class="cmd" id="c-gravar">' + svg('gravar') + '<span>Gravar</span></button>' : '')
    + '<button class="cmd sair" id="c-sair">' + svg('sair') + '<span>Sair</span></button></nav>';
  quadro('eu', E.sessao.nome + ' (você)', true);
  if (E.local) { const v = $('#q-eu video'); v.srcObject = E.local; }
  atualizarQuadro('eu');
  $('#c-mic').onclick = () => { E.audio = !E.audio; aplicarFaixas(); const b = $('#c-mic'); b.setAttribute('aria-pressed', E.audio); b.innerHTML = svg(E.audio ? 'mic' : 'micOff') + '<span>Microfone</span>'; atualizarQuadro('eu'); };
  $('#c-cam').onclick = () => { E.video = !E.video; aplicarFaixas(); const b = $('#c-cam'); b.setAttribute('aria-pressed', E.video); b.innerHTML = svg(E.video ? 'cam' : 'camOff') + '<span>Câmera</span>'; atualizarQuadro('eu'); };
  if ($('#c-tela')) $('#c-tela').onclick = alternarTela;
  $('#c-conversa').onclick = () => abrirPainel('conversa');
  $('#c-codigo').onclick = mostrarCodigos;
  if ($('#c-gravar')) $('#c-gravar').onclick = () => E.gravacao ? pararGravacao() : pedirGravacao();
  $('#c-sair').onclick = () => sair();
  window.addEventListener('beforeunload', ev => { if (E.gravacao) { ev.preventDefault(); ev.returnValue = ''; } });
  setInterval(relogio, 1000);
  conectarSinal();
}
function relogio() {
  const el = $('#tempo'); if (!el) return;
  const s = Math.floor((Date.now() - E.inicio) / 1000);
  const fim = E.sessao.fim - Date.now();
  el.textContent = E.sessao.tipoNome + ' · ' + String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') + (fim < 5 * 60e3 && fim > 0 ? ' · termina em ' + Math.ceil(fim / 60e3) + ' min' : '');
}
function aviso(txt, ms = 4500) { const d = document.createElement('div'); d.className = 'aviso'; d.setAttribute('role', 'status'); d.textContent = txt; document.body.appendChild(d); setTimeout(() => d.remove(), ms); }

/* ----- quadros de vídeo ----- */
function quadro(pid, nome, eu) {
  if ($('#q-' + pid)) return;
  const d = document.createElement('div'); d.className = 'quadro' + (eu ? ' eu' : ''); d.id = 'q-' + pid;
  d.innerHTML = '<video autoplay playsinline' + (eu ? ' muted' : '') + '></video><div class="avatar oculto"><i>' + esc(String(nome).trim().slice(0, 1).toUpperCase()) + '</i></div>'
    + (eu ? '' : '<div class="aguarda">Conectando com ' + esc(nome) + '…</div>')
    + '<div class="rotulo"><span class="nome">' + esc(nome) + '</span><span class="mudo oculto">sem som</span><span class="cod oculto"></span></div>';
  $('#palco').appendChild(d); ajustarPalco();
}
function removerQuadro(pid) { const q = $('#q-' + pid); if (q) q.remove(); ajustarPalco(); }
function ajustarPalco() { const p = $('#palco'); if (!p) return; const n = p.children.length; p.className = 'palco n' + Math.min(4, Math.max(1, n)); }
function atualizarQuadro(pid) {
  const q = $('#q-' + pid); if (!q) return;
  const st = pid === 'eu' ? { audio: E.audio, video: E.video && !!(E.local && E.local.getVideoTracks().length) } : (E.pares.get(pid) || {}).estado || {};
  q.querySelector('.avatar').classList.toggle('oculto', st.video !== false);
  q.querySelector('.mudo').classList.toggle('oculto', st.audio !== false);
}

/* ----- sinalização ----- */
function enviar(tipo, dados, para) { if (!E.sessao) return Promise.resolve(); return api('POST', 'salas/' + E.id + '/sinal', { pid: E.sessao.pid, s: E.sessao.segredo, tipo, dados, para }).catch(e => { if (e.status === 403) aviso('Sua entrada na sala expirou. Recarregue a página.'); }); }
function conectarSinal() {
  E.es = new EventSource('api/salas/' + E.id + '/sinal?pid=' + E.sessao.pid + '&s=' + encodeURIComponent(E.sessao.segredo));
  // um sinal de cada vez, na ordem em que chegaram
  let fila = Promise.resolve();
  E.es.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } fila = fila.then(() => tratarSinal(m)).catch(err => console.error(err)); };
  E.es.onerror = () => { if (E.encerrou) return; };
}
async function tratarSinal(m) {
  if (m.tipo === 'ola') {
    if (m.gravando) mostrarGravando(true);
    for (const p of m.presentes) await novoPar(p, true);
    if (!m.presentes.length) quadroEspera();
    return;
  }
  if (m.tipo === 'entrou') { tirarEspera(); await novoPar(m, false); if (E.gravacao) pedirConsentimento([m.pid]); return; }
  if (m.tipo === 'saiu') { fecharPar(m.pid); if (!E.pares.size) quadroEspera(); return; }
  if (m.tipo === 'encerrada') { aviso('A sala foi encerrada pela equipe.'); return sair(true); }
  const par = E.pares.get(m.de);
  if (m.tipo === 'oferta') {
    const p = par || await novoPar({ pid: m.de, nome: m.nome, papel: '' }, false);
    await p.pc.setRemoteDescription(m.dados);
    await descarregarIce(p);
    await p.pc.setLocalDescription(await p.pc.createAnswer());
    enviar('resposta', p.pc.localDescription, m.de);
  } else if (m.tipo === 'resposta' && par) { await par.pc.setRemoteDescription(m.dados); await descarregarIce(par); }
  else if (m.tipo === 'ice' && par) { if (par.pc.remoteDescription && par.pc.remoteDescription.type) await par.pc.addIceCandidate(m.dados).catch(() => {}); else par.iceFila.push(m.dados); }
  else if (m.tipo === 'estado' && par) { par.estado = m.dados || {}; atualizarQuadro(m.de); }
  else if (m.tipo === 'gravacao-pedido') pedidoDeGravacao(m);
  else if (m.tipo === 'gravacao-resposta') respostaDeGravacao(m);
  else if (m.tipo === 'gravando') { E.gravandoPor = m.dados && m.dados.ligado ? m.de : null; mostrarGravando(!!E.gravandoPor); }
}
async function descarregarIce(p) { for (const c of p.iceFila.splice(0)) await p.pc.addIceCandidate(c).catch(() => {}); }
function quadroEspera() { if ($('#q-espera')) return; const d = document.createElement('div'); d.className = 'quadro'; d.id = 'q-espera'; d.innerHTML = '<div class="aguarda"><div><b>Aguardando as outras pessoas entrarem.</b><br>Você já está na sala.</div></div>'; $('#palco').appendChild(d); ajustarPalco(); }
function tirarEspera() { const q = $('#q-espera'); if (q) { q.remove(); ajustarPalco(); } }

async function novoPar(p, souOfertante) {
  if (E.pares.has(p.pid)) return E.pares.get(p.pid);
  tirarEspera();
  const pc = new RTCPeerConnection({ iceServers: E.sessao.ice, bundlePolicy: 'max-bundle' });
  const par = { pid: p.pid, nome: p.nome, papel: p.papel, pc, iceFila: [], stream: new MediaStream(), dc: null, estado: {}, codigo: null, ofertante: souOfertante };
  E.pares.set(p.pid, par);
  quadro(p.pid, p.nome + (p.funcao ? ' · ' + p.funcao : ''), false);
  if (E.local) for (const t of E.local.getTracks()) pc.addTrack(t, E.local);
  if (E.telaStream) { const s = pc.getSenders().find(x => x.track && x.track.kind === 'video'); if (s) s.replaceTrack(E.telaStream.getVideoTracks()[0]); }
  pc.onicecandidate = ev => { if (ev.candidate) enviar('ice', ev.candidate.toJSON(), p.pid); };
  pc.ontrack = ev => {
    par.stream.addTrack(ev.track);
    const v = $('#q-' + p.pid + ' video'); if (v && v.srcObject !== par.stream) v.srcObject = par.stream;
    const ag = $('#q-' + p.pid + ' .aguarda'); if (ag) ag.remove();
    if (E.gravacao) E.gravacao.somarAudio(par.stream);
  };
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState;
    if (s === 'connected') calcularCodigo(par);
    if (s === 'failed' && par.ofertante) pc.createOffer({ iceRestart: true }).then(o => pc.setLocalDescription(o)).then(() => enviar('oferta', pc.localDescription, p.pid)).catch(() => {});
    const q = $('#q-' + p.pid); if (q) q.querySelector('.nome').textContent = p.nome + (s === 'disconnected' || s === 'failed' ? ' (reconectando…)' : '');
  };
  const ligarDc = dc => { par.dc = dc; dc.onmessage = ev => { try { const m = JSON.parse(ev.data); receberMsg(m, par); } catch (e) {} }; };
  if (souOfertante) {
    ligarDc(pc.createDataChannel('conversa', { ordered: true }));
    await pc.setLocalDescription(await pc.createOffer());
    enviar('oferta', pc.localDescription, p.pid);
  } else pc.ondatachannel = ev => ligarDc(ev.channel);
  enviar('estado', { audio: E.audio, video: E.video }, p.pid);
  return par;
}
function fecharPar(pid) {
  const p = E.pares.get(pid); if (!p) return;
  try { p.pc.close(); } catch (e) {}
  E.pares.delete(pid); removerQuadro(pid);
  if (E.gravacao) E.gravacao.removerAudio(p.stream);
}

/* ----- código de segurança ----- */
const impressao = sdp => { const m = /a=fingerprint:(\S+) ([0-9A-Fa-f:]+)/.exec(sdp || ''); return m ? (m[1].toLowerCase() + ' ' + m[2].toUpperCase()) : ''; };
async function calcularCodigo(par) {
  const a = impressao(par.pc.localDescription && par.pc.localDescription.sdp), b = impressao(par.pc.remoteDescription && par.pc.remoteDescription.sdp);
  if (!a || !b) return;
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode([a, b].sort().join('|'))));
  par.codigo = [0, 1, 2, 3].map(i => PALAVRAS[h[i] & 127]).join(' · ');
  const c = $('#q-' + par.pid + ' .cod'); if (c) { c.textContent = par.codigo; c.classList.remove('oculto'); }
}
function mostrarCodigos() {
  const linhas = [...E.pares.values()].map(p => '<div><b>' + esc(p.nome) + '</b><div class="codigo">' + esc(p.codigo || 'conectando…') + '</div></div>').join('') || '<p>Ninguém mais entrou ainda.</p>';
  modal('<h1>Código de segurança</h1><p>Leia as palavras em voz alta. Se forem <b>as mesmas</b> na tela da outra pessoa, ninguém está no meio da chamada.</p>' + linhas + '<p class="muted" style="font-size:14.5px">As palavras saem das chaves que os dois aparelhos combinaram. Se forem diferentes, saia da sala e avise a coordenação.</p><div class="linha"><button class="btn primario" data-fechar>Entendi</button></div>');
}

/* ----- conversa (canal de dados, também de ponta a ponta) ----- */
function receberMsg(m, par) {
  if (m.t !== 'msg') return;
  E.msgs.push({ nome: par.nome, txt: String(m.txt).slice(0, 2000), at: Date.now() });
  if (E.painel !== 'conversa') { E.naoLidas++; marcarNaoLidas(); aviso(par.nome + ': ' + String(m.txt).slice(0, 80)); }
  else desenharConversa();
}
function marcarNaoLidas() { const b = $('#c-conversa'); if (b) b.innerHTML = svg('conversa') + '<span>Conversa</span>' + (E.naoLidas ? '<span class="n">' + E.naoLidas + '</span>' : ''); }
function abrirPainel(qual) {
  fecharPainel();
  E.painel = qual; E.naoLidas = 0; marcarNaoLidas();
  const d = document.createElement('aside'); d.className = 'painel'; d.id = 'painel'; d.setAttribute('aria-label', 'Conversa da sala');
  d.innerHTML = '<header><b>Conversa</b><button class="btn claro" id="p-fechar">Fechar</button></header><div class="msgs" id="msgs"></div><form id="p-form"><label class="sr" for="p-txt">Mensagem</label><input class="in" id="p-txt" autocomplete="off" placeholder="Escreva aqui"><button class="btn primario">Enviar</button></form>';
  document.body.appendChild(d);
  $('#p-fechar').onclick = fecharPainel;
  $('#p-form').onsubmit = ev => {
    ev.preventDefault(); const txt = $('#p-txt').value.trim(); if (!txt) return;
    for (const p of E.pares.values()) if (p.dc && p.dc.readyState === 'open') p.dc.send(JSON.stringify({ t: 'msg', txt }));
    E.msgs.push({ nome: 'Você', txt, at: Date.now(), minha: true }); $('#p-txt').value = ''; desenharConversa();
  };
  desenharConversa(); $('#p-txt').focus();
}
function desenharConversa() {
  const el = $('#msgs'); if (!el) return;
  el.innerHTML = E.msgs.length ? E.msgs.map(m => '<div class="msg' + (m.minha ? ' minha' : '') + '"><small>' + esc(m.nome) + ' · ' + new Date(m.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '</small>' + esc(m.txt) + '</div>').join('') : '<p class="muted">As mensagens vão direto entre os aparelhos e somem quando a sala fecha. O que for importante, registre no prontuário.</p>';
  el.scrollTop = el.scrollHeight;
}
function fecharPainel() { const p = $('#painel'); if (p) p.remove(); E.painel = null; }
function modal(html) {
  const d = document.createElement('div'); d.className = 'modal'; d.innerHTML = '<div class="cartao" role="dialog" aria-modal="true">' + html + '</div>';
  d.addEventListener('click', ev => { if (ev.target.hasAttribute('data-fechar')) d.remove(); });
  document.body.appendChild(d); const b = d.querySelector('button'); if (b) b.focus();
  return d;
}

/* ----- compartilhar tela ----- */
async function alternarTela() {
  const b = $('#c-tela');
  if (E.telaStream) return pararTela();
  try { E.telaStream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 10 }, audio: false }); }
  catch (e) { return; }
  const t = E.telaStream.getVideoTracks()[0];
  for (const p of E.pares.values()) { const s = p.pc.getSenders().find(x => x.track && x.track.kind === 'video'); if (s) s.replaceTrack(t); }
  $('#q-eu video').srcObject = E.telaStream; $('#q-eu').classList.add('tela-compartilhada');
  t.onended = pararTela; b.setAttribute('aria-pressed', 'true');
}
function pararTela() {
  if (!E.telaStream) return;
  E.telaStream.getTracks().forEach(t => t.stop()); E.telaStream = null;
  const cam = E.local && E.local.getVideoTracks()[0];
  for (const p of E.pares.values()) { const s = p.pc.getSenders().find(x => x.track && x.track.kind === 'video'); if (s && cam) s.replaceTrack(cam); }
  $('#q-eu video').srcObject = E.local; $('#q-eu').classList.remove('tela-compartilhada');
  const b = $('#c-tela'); if (b) b.setAttribute('aria-pressed', 'false');
}

/* ---------------- Gravação ---------------- */
function mostrarGravando(on) { const r = $('#rec'); if (r) r.classList.toggle('oculto', !on); }
// Quem está do outro lado recebe o pedido e decide
function pedidoDeGravacao(m) {
  if (E.consent) E.consent.remove();
  const dias = E.sessao.retencaoDias || 30;
  E.consent = modal('<h1>Posso gravar?</h1><p><b>' + esc(m.nome) + '</b> pediu para gravar ' + (m.dados && m.dados.durante ? 'esta chamada, que já está sendo gravada' : 'esta chamada') + '.</p>'
    + '<p>A gravação é cifrada no aparelho da profissional. Fica ' + dias + ' dias no servidor do consórcio, que não consegue abrir o arquivo, e depois só em cópia guardada pela equipe. Só a profissional e a coordenação podem assistir.</p>'
    + '<p><b>Você pode dizer não.</b> A consulta continua do mesmo jeito.</p>'
    + '<div class="linha"><button class="btn primario" id="cs-sim">Concordo</button><button class="btn claro" id="cs-nao">Não concordo</button></div>');
  const responder = aceitou => { enviar('gravacao-resposta', { aceitou }, m.de); E.consent.remove(); E.consent = null; aviso(aceitou ? 'Você concordou com a gravação.' : 'Você não concordou. A chamada segue sem gravar.'); };
  $('#cs-sim').onclick = () => responder(true);
  $('#cs-nao').onclick = () => responder(false);
}
let esperaConsent = null;
function pedirConsentimento(pids) {
  for (const pid of pids) enviar('gravacao-pedido', { durante: !!E.gravacao }, pid);
}
function respostaDeGravacao(m) {
  const aceitou = !!(m.dados && m.dados.aceitou);
  if (E.gravacao && !aceitou) { aviso(m.nome + ' não concordou. A gravação foi interrompida.', 7000); pararGravacao(); return; }
  if (!esperaConsent) return;
  if (!aceitou) { esperaConsent.janela.remove(); esperaConsent = null; aviso(m.nome + ' não concordou. A chamada segue sem gravação.', 7000); return; }
  esperaConsent.faltam.delete(m.de);
  const el = esperaConsent.janela.querySelector('#cs-faltam');
  if (el) el.textContent = [...esperaConsent.faltam].map(pid => (E.pares.get(pid) || {}).nome).filter(Boolean).join(', ');
  if (!esperaConsent.faltam.size) { esperaConsent.janela.remove(); esperaConsent = null; comecarGravacao(); }
}
async function prepararCofre() {
  const c = await api('GET', 'cofre');
  if (!c.custodia) throw new Error('A coordenação ainda não criou a chave de custódia das gravações (Gestão > Gravações).');
  if (c.meu) return c;
  return new Promise((ok, falha) => {
    const d = modal('<h1>Crie seu cofre de gravações</h1><p>Antes da primeira gravação, crie uma <b>frase de gravação</b>. Só ela abre as suas gravações. Ninguém do sistema consegue recuperá-la; se você esquecer, só a coordenação abre (com a chave de custódia).</p>'
      + '<label class="f" for="fr1">Frase (mínimo 10 caracteres)<input class="in" id="fr1" type="password" autocomplete="new-password" minlength="10"></label>'
      + '<label class="f" for="fr2">Repita a frase<input class="in" id="fr2" type="password" autocomplete="new-password" minlength="10"></label>'
      + '<div class="erro" id="fr-erro" role="alert"></div><div class="linha"><button class="btn primario" id="fr-ok">Criar cofre</button><button class="btn claro" id="fr-nao">Agora não</button></div>');
    d.querySelector('#fr-nao').onclick = () => { d.remove(); falha(new Error('Gravação cancelada.')); };
    d.querySelector('#fr-ok').onclick = async () => {
      const a = d.querySelector('#fr1').value, b = d.querySelector('#fr2').value, err = d.querySelector('#fr-erro');
      if (a.length < 10) { err.textContent = 'Use pelo menos 10 caracteres.'; return; }
      if (a !== b) { err.textContent = 'As duas frases não são iguais.'; return; }
      err.textContent = 'Criando as chaves no seu aparelho…';
      try { const cf = await Cofre.criarCofre(a); await api('PUT', 'cofre', cf); d.remove(); ok(await api('GET', 'cofre')); }
      catch (e) { err.textContent = e.message; }
    };
  });
}
async function pedirGravacao() {
  try { E.cofre = await prepararCofre(); } catch (e) { if (e.message !== 'Gravação cancelada.') aviso(e.message, 7000); return; }
  const outros = [...E.pares.keys()];
  if (!outros.length) return comecarGravacao();
  esperaConsent = { faltam: new Set(outros), janela: modal('<h1>Pedindo consentimento</h1><p>Aguardando a resposta de: <b id="cs-faltam">' + esc(outros.map(pid => E.pares.get(pid).nome).join(', ')) + '</b>.</p><p class="muted">A gravação só começa quando todas as pessoas concordarem.</p><div class="linha"><button class="btn claro" id="cs-cancelar">Cancelar</button></div>') };
  esperaConsent.janela.querySelector('#cs-cancelar').onclick = () => { esperaConsent.janela.remove(); esperaConsent = null; };
  pedirConsentimento(outros);
}
function tipoGravacao() {
  for (const t of ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']) if (window.MediaRecorder && MediaRecorder.isTypeSupported(t)) return t;
  return '';
}
async function comecarGravacao() {
  const mime = tipoGravacao();
  if (!mime) { aviso('Este navegador não grava vídeo. Use o Chrome, o Edge ou o Firefox.', 7000); return; }
  let k;
  try {
    k = await Cofre.novaChaveGravacao({ ['u:' + E.eu.id]: E.cofre.meu.publica, custodia: E.cofre.custodia.publica });
    const r = await api('POST', 'gravacoes', { sala: E.id, mime, chaves: k.chaves });
    // composição: um quadro único com todos os vídeos e um único som
    const canvas = document.createElement('canvas'); canvas.width = 960; canvas.height = 540;
    const ctx = canvas.getContext('2d');
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const destino = ac.createMediaStreamDestination();
    const fontes = new Map();
    const somarAudio = s => { if (!s || fontes.has(s) || !s.getAudioTracks().length) return; try { const f = ac.createMediaStreamSource(s); f.connect(destino); fontes.set(s, f); } catch (e) {} };
    const removerAudio = s => { const f = fontes.get(s); if (f) { try { f.disconnect(); } catch (e) {} fontes.delete(s); } };
    somarAudio(E.local); for (const p of E.pares.values()) somarAudio(p.stream);
    const desenhar = () => {
      const vids = [...document.querySelectorAll('#palco .quadro video')].filter(v => v.srcObject && v.videoWidth);
      ctx.fillStyle = '#121A36'; ctx.fillRect(0, 0, 960, 540);
      const n = Math.max(1, vids.length), cols = n === 1 ? 1 : 2, lin = Math.ceil(n / cols), w = 960 / cols, h = 540 / lin;
      vids.forEach((v, i) => {
        const x = (i % cols) * w, y = Math.floor(i / cols) * h, esc2 = Math.min(w / v.videoWidth, h / v.videoHeight);
        const dw = v.videoWidth * esc2, dh = v.videoHeight * esc2;
        ctx.drawImage(v, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
        const nome = v.closest('.quadro').querySelector('.nome'); if (nome) { ctx.fillStyle = 'rgba(10,14,32,.8)'; ctx.fillRect(x + 6, y + h - 30, Math.min(w - 12, 12 + nome.textContent.length * 8), 24); ctx.fillStyle = '#fff'; ctx.font = '15px sans-serif'; ctx.fillText(nome.textContent, x + 12, y + h - 13); }
      });
      ctx.fillStyle = '#B3261E'; ctx.fillRect(900, 12, 48, 20); ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.fillText('REC', 910, 27);
    };
    const tick = setInterval(desenhar, 1000 / 12);
    const fluxo = new MediaStream([...canvas.captureStream(12).getVideoTracks(), ...destino.stream.getAudioTracks()]);
    const rec = new MediaRecorder(fluxo, { mimeType: mime, videoBitsPerSecond: 600000, audioBitsPerSecond: 48000 });
    const g = { id: r.id, rec, n: 0, fila: Promise.resolve(), erros: 0, inicio: Date.now(), tick, ac, somarAudio, removerAudio, chave: k.chave };
    rec.ondataavailable = ev => {
      if (!ev.data || !ev.data.size) return;
      const n = g.n++;
      g.fila = g.fila.then(async () => {
        const dados = await ev.data.arrayBuffer();
        const cifrado = await Cofre.cifrarParte(g.chave, dados, n);
        for (let t = 0; t < 4; t++) {
          try { await api('POST', 'gravacoes/' + g.id + '/parte?n=' + n, cifrado, { headers: { 'X-Cliente': CLIENTE, 'Content-Type': 'application/octet-stream' } }); return; }
          catch (e) { if (e.status && e.status !== 409 && e.status < 500) { g.erros++; aviso('Falha ao enviar parte da gravação: ' + e.message, 7000); return; } await new Promise(z => setTimeout(z, 1500 * (t + 1))); }
        }
        g.erros++; aviso('A rede falhou ao enviar uma parte da gravação.', 7000);
      });
    };
    rec.start(5000);
    E.gravacao = g;
    enviar('gravando', { ligado: true });
    const b = $('#c-gravar'); b.classList.add('gravando'); b.innerHTML = svg('gravar') + '<span>Parar</span>';
    mostrarGravando(true);
    aviso('Gravando. A gravação é cifrada aqui antes de ir para o servidor.');
  } catch (e) { aviso('Não foi possível gravar: ' + e.message, 8000); }
}
async function pararGravacao() {
  const g = E.gravacao; if (!g) return;
  E.gravacao = null;
  const b = $('#c-gravar'); if (b) { b.classList.remove('gravando'); b.innerHTML = svg('gravar') + '<span>Salvando…</span>'; b.disabled = true; }
  await new Promise(ok => { g.rec.onstop = ok; try { g.rec.stop(); } catch (e) { ok(); } });
  clearInterval(g.tick);
  await g.fila;
  try { g.ac.close(); } catch (e) {}
  try { await api('POST', 'gravacoes/' + g.id + '/concluir', { duracao: Math.round((Date.now() - g.inicio) / 1000) }); aviso(g.erros ? 'Gravação salva com falhas em ' + g.erros + ' parte(s).' : 'Gravação salva e cifrada. Ela fica em Teleconsultas > Gravações.', 7000); }
  catch (e) { aviso('Falha ao concluir a gravação: ' + e.message, 8000); }
  enviar('gravando', { ligado: false }); mostrarGravando(false);
  if (b) { b.disabled = false; b.innerHTML = svg('gravar') + '<span>Gravar</span>'; }
}

/* ---------------- Saída ---------------- */
async function sair(forcado) {
  if (E.gravacao) { if (!forcado && !confirm('A gravação vai ser encerrada e salva. Sair da sala?')) return; await pararGravacao(); }
  E.encerrou = true;
  if (E.es) E.es.close();
  for (const pid of [...E.pares.keys()]) fecharPar(pid);
  if (E.local) E.local.getTracks().forEach(t => t.stop());
  if (E.telaStream) E.telaStream.getTracks().forEach(t => t.stop());
  telaSaida('Você saiu da sala', 'A chamada terminou neste aparelho.', (E.info && E.info.aberta && !forcado ? '<button class="btn primario" onclick="location.reload()">Entrar de novo</button> ' : '') + '<a class="btn claro" href="./">Voltar ao Conecta</a>');
}

/* ---------------- Ligação de voz pelo WhatsApp (API oficial) ---------------- */
async function modoWhatsApp(pac) {
  let pacDoc;
  try { E.eu = (await api('GET', 'eu')).usuario; pacDoc = await api('GET', 'doc/pacientes/' + encodeURIComponent(pac)); }
  catch (e) { return telaSaida('Ligação pelo WhatsApp', e.status === 401 ? 'Entre no Conecta com seu login da equipe.' : e.message); }
  const nome = pacDoc.nome.split(' ')[0];
  $('#sala').innerHTML = RUA + '<div class="antessala"><div class="cartao"><h1>Ligar pelo WhatsApp</h1>'
    + '<p>Para <b>' + esc(pacDoc.nome) + '</b>' + (pacDoc.tel ? ' · final ' + esc(String(pacDoc.tel).slice(-4)) : '') + '.</p>'
    + '<p class="muted" style="font-size:14.5px">A ligação usa a API oficial do WhatsApp. A voz passa pela Meta, que atua em nome do consórcio: não é de ponta a ponta entre você e a paciente. Para conversa clínica protegida, prefira a sala do Conecta.</p>'
    + '<p id="wa-estado" role="status">Pronta para ligar.</p><div class="erro" id="erro" role="alert"></div>'
    + '<div class="linha"><button class="btn claro" id="wa-perm">Pedir permissão para ligar</button><button class="btn primario" id="wa-ligar">Ligar</button><button class="btn perigo oculto" id="wa-desligar">Desligar</button><a class="btn claro" href="./">Voltar</a></div>'
    + '<audio id="wa-audio" autoplay></audio></div></div>';
  const estado = t => { $('#wa-estado').textContent = t; };
  $('#wa-perm').onclick = async () => { $('#erro').textContent = ''; try { const r = await api('POST', 'contato/' + pac + '/wa-permissao', {}); estado(r.status === 'pedida' ? 'Pedido enviado. Quando ' + nome + ' autorizar no WhatsApp, você pode ligar.' : 'Permissão: ' + (r.status === 'permanent' ? 'permanente' : 'temporária (7 dias)') + '.'); } catch (e) { $('#erro').textContent = e.message; } };
  let pc = null, lig = null, es = null;
  const encerrar = async (msg) => { if (lig) { api('POST', 'ligacoes/' + lig + '/encerrar', {}).catch(() => {}); } if (pc) pc.close(); pc = null; lig = null; if (es) es.close(); es = null; if (E.local) E.local.getTracks().forEach(t => t.stop()); $('#wa-ligar').classList.remove('oculto'); $('#wa-desligar').classList.add('oculto'); estado(msg || 'Ligação encerrada.'); };
  $('#wa-desligar').onclick = () => encerrar();
  $('#wa-ligar').onclick = async () => {
    $('#erro').textContent = '';
    try {
      E.local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      pc = new RTCPeerConnection({ iceServers: [] });
      E.local.getTracks().forEach(t => pc.addTrack(t, E.local));
      pc.ontrack = ev => { $('#wa-audio').srcObject = ev.streams[0] || new MediaStream([ev.track]); };
      await pc.setLocalDescription(await pc.createOffer());
      await new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 3000); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; });
      es = new EventSource('api/eventos');
      es.onmessage = async ev => {
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.tipo !== 'wa-ligacao' || m.ligacao !== lig) return;
        if (m.evento === 'resposta' && pc) { await pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); estado('Chamando ' + nome + '…'); }
        else if (m.evento === 'accepted') estado('Em ligação com ' + nome + '.');
        else if (m.evento === 'fim') encerrar('Ligação encerrada' + (m.duracao ? ' (' + Math.round(m.duracao / 60) + ' min)' : '') + '.');
      };
      const r = await api('POST', 'contato/' + pac + '/wa-ligar', { sdp: pc.localDescription.sdp });
      lig = r.ligacao; estado('Chamando ' + nome + ' pelo WhatsApp…');
      $('#wa-ligar').classList.add('oculto'); $('#wa-desligar').classList.remove('oculto');
    } catch (e) { $('#erro').textContent = e.message; encerrar('Não foi possível ligar.'); }
  };
}

iniciar();
