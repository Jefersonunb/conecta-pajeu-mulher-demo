// Canais de aviso e de voz: SMS (SMS Gateway for Android), WhatsApp Business Platform (Cloud API oficial)
// e telefonia (Asterisk, via AMI). Nenhum desses canais é de ponta a ponta entre a equipe e a paciente:
// servem para avisar, lembrar e ligar. O conteúdo clínico fica nas salas e na conversa do Conecta.
import crypto from 'node:crypto';
import net from 'node:net';

const LIMITE_MS = 15000;
async function chamar(url, opcoes = {}) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), opcoes.limiteMs || LIMITE_MS);
  try {
    const r = await fetch(url, { ...opcoes, signal: ctrl.signal });
    const texto = await r.text(); let corpo; try { corpo = JSON.parse(texto); } catch { corpo = { texto: texto.slice(0, 300) }; }
    return { ok: r.ok, status: r.status, corpo };
  } catch (e) {
    return { ok: false, status: 0, corpo: { erro: e.name === 'AbortError' ? 'tempo esgotado' : e.message } };
  } finally { clearTimeout(t); }
}

/* ---------- Telefones ---------- */
// Aceita 87999990000, (87) 99999-0000, +55 87 99999-0000. Devolve E.164 sem o "+": 5587999990000
export function e164(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  if (!/^\d{10,11}$/.test(d)) return null;
  return '55' + d;
}

/* ---------- SMS: SMS Gateway for Android (código aberto, Apache-2.0) ---------- */
// url: endereço completo de envio. Modo local: http://IP-DO-CELULAR:8080/message
// Nuvem ou servidor próprio: https://api.sms-gate.app/3rdparty/v1/messages
export async function enviarSms(cfg, tel, texto) {
  if (!cfg || !cfg.url) return { ok: false, erro: 'SMS não configurado.' };
  const num = e164(tel); if (!num) return { ok: false, erro: 'Telefone inválido.' };
  const r = await chamar(cfg.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(cfg.usuario + ':' + cfg.senha).toString('base64') },
    body: JSON.stringify({ textMessage: { text: String(texto).slice(0, 640) }, phoneNumbers: ['+' + num] })
  });
  return r.ok ? { ok: true, id: r.corpo.id || null, estado: r.corpo.state || null } : { ok: false, http: r.status, erro: r.corpo.message || r.corpo.erro || r.corpo.texto || 'Falha no envio.' };
}

/* ---------- WhatsApp Business Platform (Cloud API) ---------- */
const graph = cfg => (cfg.base || 'https://graph.facebook.com').replace(/\/+$/, '') + '/' + (cfg.versao || 'v23.0');
async function wa(cfg, caminho, corpo, metodo = 'POST') {
  if (!cfg || !cfg.token || !cfg.numeroId) return { ok: false, erro: 'WhatsApp não configurado.' };
  const r = await chamar(graph(cfg) + '/' + caminho, { method: metodo, headers: { Authorization: 'Bearer ' + cfg.token, ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
  if (r.ok) return { ok: true, corpo: r.corpo };
  const e = r.corpo && r.corpo.error;
  return { ok: false, http: r.status, codigo: e && e.code, erro: e ? (e.error_user_msg || e.message) : (r.corpo.erro || 'Falha na API do WhatsApp.') };
}
// Mensagem livre: só dentro da janela de 24 h aberta pela última mensagem da pessoa.
export async function waTexto(cfg, tel, texto) {
  const to = e164(tel); if (!to) return { ok: false, erro: 'Telefone inválido.' };
  const r = await wa(cfg, cfg.numeroId + '/messages', { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: true, body: String(texto).slice(0, 4000) } });
  return r.ok ? { ok: true, id: r.corpo.messages && r.corpo.messages[0] && r.corpo.messages[0].id } : r;
}
// Fora da janela: modelo (template) aprovado pela Meta. O modelo do Conecta tem um parâmetro no corpo: {{1}}.
export async function waModelo(cfg, tel, parametros) {
  const to = e164(tel); if (!to) return { ok: false, erro: 'Telefone inválido.' };
  if (!cfg.modelo) return { ok: false, erro: 'Fora da janela de 24 horas e sem modelo aprovado configurado.' };
  const r = await wa(cfg, cfg.numeroId + '/messages', {
    messaging_product: 'whatsapp', to, type: 'template',
    template: { name: cfg.modelo, language: { code: cfg.idioma || 'pt_BR' }, components: [{ type: 'body', parameters: parametros.map(t => ({ type: 'text', text: String(t).slice(0, 1000) })) }] }
  });
  return r.ok ? { ok: true, id: r.corpo.messages && r.corpo.messages[0] && r.corpo.messages[0].id, modelo: true } : r;
}
export async function waPedirPermissaoLigacao(cfg, tel, texto) {
  const to = e164(tel); if (!to) return { ok: false, erro: 'Telefone inválido.' };
  const r = await wa(cfg, cfg.numeroId + '/messages', { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'interactive', interactive: { type: 'call_permission_request', action: { name: 'call_permission_request' }, body: { text: String(texto || '').slice(0, 1024) } } });
  return r.ok ? { ok: true } : r;
}
export async function waPermissaoLigacao(cfg, tel) {
  const to = e164(tel); if (!to) return { ok: false, erro: 'Telefone inválido.' };
  const r = await wa(cfg, cfg.numeroId + '/call_permissions?user_wa_id=' + to, null, 'GET');
  return r.ok ? { ok: true, status: (r.corpo.permission && r.corpo.permission.status) || 'no_permission', expira: r.corpo.permission && r.corpo.permission.expiration_time } : r;
}
// Ligação de voz iniciada pela equipe: o navegador da profissional cria a oferta SDP (WebRTC)
// e a resposta chega pelo webhook "calls" (evento connect).
export async function waLigar(cfg, tel, sdp, opaco) {
  const to = e164(tel); if (!to) return { ok: false, erro: 'Telefone inválido.' };
  const r = await wa(cfg, cfg.numeroId + '/calls', { messaging_product: 'whatsapp', to, action: 'connect', session: { sdp_type: 'offer', sdp }, biz_opaque_callback_data: String(opaco || '').slice(0, 500) });
  return r.ok ? { ok: true, id: r.corpo.calls && r.corpo.calls[0] && r.corpo.calls[0].id } : r;
}
export async function waEncerrar(cfg, callId) {
  return wa(cfg, cfg.numeroId + '/calls', { messaging_product: 'whatsapp', call_id: callId, action: 'terminate' });
}
// Assinatura do webhook: X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(segredo do app, corpo bruto)
export function waAssinaturaValida(segredo, corpoBruto, cabecalho) {
  if (!segredo) return false;
  const esperado = 'sha256=' + crypto.createHmac('sha256', segredo).update(corpoBruto).digest('hex');
  const a = Buffer.from(String(cabecalho || '')), b = Buffer.from(esperado);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// Achata o webhook em eventos simples
export function waEventos(payload) {
  const out = [];
  for (const en of (payload && payload.entry) || []) for (const ch of en.changes || []) {
    const v = ch.value || {};
    for (const m of v.messages || []) {
      const ev = { tipo: 'mensagem', de: m.from, id: m.id, at: Number(m.timestamp) * 1000 || Date.now() };
      if (m.type === 'text') ev.texto = m.text && m.text.body;
      else if (m.type === 'button') ev.texto = m.button && m.button.text;
      else if (m.type === 'interactive' && m.interactive && m.interactive.type === 'call_permission_reply') { ev.tipo = 'permissao'; ev.aceitou = m.interactive.call_permission_reply.response === 'accept'; ev.permanente = !!m.interactive.call_permission_reply.is_permanent; ev.expira = Number(m.interactive.call_permission_reply.expiration_timestamp) * 1000 || null; }
      else if (m.type === 'interactive' && m.interactive) ev.texto = (m.interactive.button_reply && m.interactive.button_reply.title) || (m.interactive.list_reply && m.interactive.list_reply.title);
      else ev.texto = '[' + (m.type || 'mensagem') + ' recebida pelo WhatsApp]';
      out.push(ev);
    }
    for (const c of v.calls || []) out.push({ tipo: 'ligacao', evento: c.event, id: c.id, de: c.from, para: c.to, direcao: c.direction, sdp: c.session && c.session.sdp, sdpTipo: c.session && c.session.sdp_type, status: c.status, duracao: c.duration, opaco: c.biz_opaque_callback_data });
    for (const s of v.statuses || []) out.push({ tipo: s.type === 'call' ? 'ligacao-status' : 'status', id: s.id, status: String(s.status || '').toLowerCase(), para: s.recipient_id, opaco: s.biz_opaque_callback_data });
  }
  return out;
}

/* ---------- Telefonia: Asterisk (código aberto) via AMI ---------- */
// A central liga primeiro para o celular da profissional e, quando ela atende, liga para a paciente.
// A paciente vê o número da unidade (bina), não o da profissional.
export function amiOriginar(cfg, telProfissional, telPaciente, rotulo) {
  return new Promise(resolve => {
    if (!cfg || !cfg.host || !cfg.usuario) return resolve({ ok: false, erro: 'Telefonia não configurada.' });
    const prof = e164(telProfissional), pac = e164(telPaciente);
    if (!prof) return resolve({ ok: false, erro: 'Cadastre o celular da profissional em Gestão > Usuários.' });
    if (!pac) return resolve({ ok: false, erro: 'Telefone da paciente inválido.' });
    const nacional = n => '0' + n.slice(2); // discagem nacional com 0 + DDD + número (ajuste no plano de discagem)
    const acao = 'cp' + crypto.randomBytes(6).toString('hex');
    const sock = net.connect({ host: cfg.host, port: Number(cfg.porta) || 5038 });
    let buf = '', fase = 'banner', fim = false;
    const terminar = r => { if (fim) return; fim = true; try { sock.write('Action: Logoff\r\n\r\n'); } catch {} sock.end(); resolve(r); };
    const t = setTimeout(() => terminar({ ok: false, erro: 'A central telefônica não respondeu.' }), cfg.limiteMs || 10000);
    sock.on('error', e => { clearTimeout(t); terminar({ ok: false, erro: 'Central telefônica inacessível (' + e.message + ').' }); });
    sock.on('data', d => {
      buf += d.toString('utf8');
      if (fase === 'banner' && buf.includes('\r\n')) {
        buf = buf.slice(buf.indexOf('\r\n') + 2); fase = 'login';
        sock.write(`Action: Login\r\nUsername: ${cfg.usuario}\r\nSecret: ${cfg.senha}\r\nActionID: ${acao}-l\r\n\r\n`);
      }
      let i;
      while ((i = buf.indexOf('\r\n\r\n')) >= 0) {
        const bloco = buf.slice(0, i); buf = buf.slice(i + 4);
        const campos = Object.fromEntries(bloco.split('\r\n').map(l => { const k = l.indexOf(':'); return [l.slice(0, k).trim().toLowerCase(), l.slice(k + 1).trim()]; }));
        if (fase === 'login' && campos.actionid === acao + '-l') {
          if (campos.response !== 'Success') { clearTimeout(t); return terminar({ ok: false, erro: 'A central recusou o usuário AMI.' }); }
          fase = 'originar';
          const bina = cfg.bina ? `CallerID: "${String(rotulo || 'Conecta').replace(/[\r\n"]/g, '')}" <${String(cfg.bina).replace(/\D/g, '')}>\r\n` : '';
          sock.write(`Action: Originate\r\nChannel: PJSIP/${nacional(prof)}@${cfg.tronco || 'tronco'}\r\nContext: ${cfg.contexto || 'conecta-saida'}\r\nExten: ${nacional(pac)}\r\nPriority: 1\r\n${bina}Timeout: 45000\r\nAsync: true\r\nVariable: CONECTA_ID=${acao}\r\nActionID: ${acao}\r\n\r\n`);
        } else if (fase === 'originar' && campos.actionid === acao) {
          clearTimeout(t);
          return terminar(campos.response === 'Success' ? { ok: true, id: acao } : { ok: false, erro: campos.message || 'A central não completou a ligação.' });
        }
      }
    });
  });
}

/* ---------- TURN (coturn com segredo compartilhado, RFC 7635 / "TURN REST API") ---------- */
export function credenciaisTurn(segredo, quem, validadeS = 6 * 3600) {
  const usuario = Math.floor(Date.now() / 1000 + validadeS) + ':' + quem;
  return { username: usuario, credential: crypto.createHmac('sha1', segredo).update(usuario).digest('base64') };
}
