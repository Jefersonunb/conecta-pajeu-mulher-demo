// Telessaúde do Conecta: salas de teleconsulta e reunião, sinalização WebRTC, cofre de chaves,
// gravações cifradas com retenção, e os canais externos (SMS, WhatsApp oficial, telefonia).
//
// Segurança (protótipo):
// - A mídia vai direto entre os aparelhos (WebRTC, DTLS-SRTP). O servidor só repassa a sinalização e,
//   quando há TURN, o retransmissor só vê pacotes cifrados. Não há servidor de mídia que decifre.
// - Cada par de aparelhos confere um "código de segurança" derivado das impressões digitais DTLS
//   que cada navegador vê; se o servidor trocasse as chaves, os códigos não bateriam.
// - A gravação é feita e cifrada no navegador da profissional (AES-GCM 256). A chave da gravação vai
//   embrulhada (RSA-OAEP) para o cofre da profissional e para o cofre de custódia da coordenação.
//   As chaves privadas dos cofres ficam cifradas com uma frase que só a dona conhece (PBKDF2).
//   O servidor guarda só dados cifrados.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { naUnidade, ehAdmin, ehClinico } from './perfis.js';
import { e164, enviarSms, waTexto, waModelo, waPedirPermissaoLigacao, waPermissaoLigacao, waLigar, waEncerrar, waAssinaturaValida, waEventos, amiOriginar, credenciaisTurn } from './canais.js';

export const TIPOS_SALA = { teleconsulta: 'Teleconsulta', interconsulta: 'Teleinterconsulta', reuniao: 'Reunião virtual' };
const MAX_PARTICIPANTES = 4;
const ANTECEDENCIA = 30 * 60e3, TOLERANCIA = 3 * 3600e3;
const TIPOS_SINAL = new Set(['oferta', 'resposta', 'ice', 'gravacao-pedido', 'gravacao-resposta', 'gravando', 'estado']);

export function criarTelessaude(d) {
  const { db, auth, json, lerCorpo, lerBruto, erro, auditar, doc, docs, param, stParSet, notificar, acrescentarMensagem, registrarContato, enderecoPublico, podeAcessarPaciente, ehCoord, ehEquipe, novoId, DATA_DIR, difundir, difundirPara, SEG, unidade, funcao, ID_RE } = d;
  const novaSolicitacao = (...a) => d.novaSolicitacao(...a);
  const GRAV_DIR = path.join(DATA_DIR, 'gravacoes');
  fs.mkdirSync(GRAV_DIR, { recursive: true });
  const MAX_GRAVACAO = Number(process.env.MAX_GRAVACAO_MB || 2048) * 1024 * 1024;
  // Gravação: desligada por padrão no modo integrado; a coordenação liga em Gestão > Integrações
  const gravacaoPermitida = () => { const v = param('gravacao_permitida'); return v ? v === '1' : process.env.MODO_INTEGRADO === '0'; };
  const retencaoDias = () => Number(param('retencao_gravacao_dias') || process.env.RETENCAO_GRAVACAO_DIAS || 30);

  db.exec(`
    CREATE TABLE IF NOT EXISTS salas (id TEXT PRIMARY KEY, tipo TEXT NOT NULL, titulo TEXT NOT NULL, pac TEXT, paciente INTEGER NOT NULL DEFAULT 0, quando INTEGER NOT NULL, duracao INTEGER NOT NULL, participantes TEXT NOT NULL, criado_por TEXT NOT NULL, criado INTEGER NOT NULL, status TEXT NOT NULL, pedido TEXT, convite_hash TEXT, convite_expira INTEGER, gravar INTEGER NOT NULL DEFAULT 1, encerrada INTEGER);
    CREATE TABLE IF NOT EXISTS cofres (dono TEXT PRIMARY KEY, publica TEXT NOT NULL, privada TEXT NOT NULL, sal TEXT NOT NULL, iter INTEGER NOT NULL, criado INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS gravacoes (id TEXT PRIMARY KEY, sala TEXT NOT NULL, pac TEXT, por TEXT NOT NULL, inicio INTEGER NOT NULL, fim INTEGER, duracao INTEGER, tamanho INTEGER NOT NULL DEFAULT 0, partes INTEGER NOT NULL DEFAULT 0, mime TEXT NOT NULL, chaves TEXT NOT NULL, consentimento TEXT, estado TEXT NOT NULL, expira INTEGER NOT NULL, baixada_em INTEGER, apagada_em INTEGER, avisada INTEGER);
    CREATE TABLE IF NOT EXISTS wa_contatos (tel TEXT PRIMARY KEY, ultima INTEGER, permissao TEXT, permissao_expira INTEGER);
    CREATE TABLE IF NOT EXISTS ligacoes (id TEXT PRIMARY KEY, canal TEXT NOT NULL, pac TEXT, por TEXT, externo TEXT, estado TEXT NOT NULL, inicio INTEGER NOT NULL, fim INTEGER, duracao INTEGER);
  `);
  const st = {
    salaIns: db.prepare('INSERT INTO salas (id, tipo, titulo, pac, paciente, quando, duracao, participantes, criado_por, criado, status, pedido, convite_hash, convite_expira, gravar) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    salaGet: db.prepare('SELECT * FROM salas WHERE id = ?'),
    salaAll: db.prepare('SELECT * FROM salas WHERE quando > ? ORDER BY quando'),
    salaStatus: db.prepare('UPDATE salas SET status = ?, encerrada = ? WHERE id = ?'),
    salaConvite: db.prepare('UPDATE salas SET convite_hash = ?, convite_expira = ? WHERE id = ?'),
    salaQuando: db.prepare('UPDATE salas SET quando = ?, participantes = ?, status = ? WHERE id = ?'),
    cofreGet: db.prepare('SELECT * FROM cofres WHERE dono = ?'),
    cofreSet: db.prepare('INSERT INTO cofres (dono, publica, privada, sal, iter, criado) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(dono) DO UPDATE SET publica = excluded.publica, privada = excluded.privada, sal = excluded.sal, iter = excluded.iter, criado = excluded.criado'),
    gravIns: db.prepare('INSERT INTO gravacoes (id, sala, pac, por, inicio, mime, chaves, consentimento, estado, expira) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    gravGet: db.prepare('SELECT * FROM gravacoes WHERE id = ?'),
    gravTodas: db.prepare('SELECT * FROM gravacoes ORDER BY inicio DESC LIMIT 500'),
    gravDe: db.prepare('SELECT * FROM gravacoes WHERE por = ? ORDER BY inicio DESC LIMIT 200'),
    gravParte: db.prepare('UPDATE gravacoes SET partes = partes + 1, tamanho = tamanho + ? WHERE id = ?'),
    gravConcluir: db.prepare('UPDATE gravacoes SET estado = ?, fim = ?, duracao = ? WHERE id = ?'),
    gravEstado: db.prepare('UPDATE gravacoes SET estado = ? WHERE id = ?'),
    gravBaixada: db.prepare('UPDATE gravacoes SET baixada_em = ? WHERE id = ?'),
    gravApagar: db.prepare("UPDATE gravacoes SET estado = 'apagada', apagada_em = ? WHERE id = ?"),
    gravAvisada: db.prepare('UPDATE gravacoes SET avisada = ? WHERE id = ?'),
    gravVencidasDe: db.prepare("SELECT COUNT(*) AS n FROM gravacoes WHERE por = ? AND estado = 'expirada'"),
    waGet: db.prepare('SELECT * FROM wa_contatos WHERE tel = ?'),
    waJanela: db.prepare('INSERT INTO wa_contatos (tel, ultima) VALUES (?, ?) ON CONFLICT(tel) DO UPDATE SET ultima = excluded.ultima'),
    waPerm: db.prepare('INSERT INTO wa_contatos (tel, permissao, permissao_expira) VALUES (?, ?, ?) ON CONFLICT(tel) DO UPDATE SET permissao = excluded.permissao, permissao_expira = excluded.permissao_expira'),
    ligIns: db.prepare('INSERT INTO ligacoes (id, canal, pac, por, externo, estado, inicio) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    ligGet: db.prepare('SELECT * FROM ligacoes WHERE id = ?'),
    ligExt: db.prepare('SELECT * FROM ligacoes WHERE externo = ?'),
    ligEstado: db.prepare('UPDATE ligacoes SET estado = ?, fim = ?, duracao = ? WHERE id = ?'),
  };

  /* ---------------- Configuração dos canais ---------------- */
  const cfgSms = () => param('sms_url') ? { url: param('sms_url'), usuario: param('sms_usuario') || '', senha: param('sms_senha') || '' } : null;
  const cfgWa = () => param('wa_token') && param('wa_numero_id') ? { token: param('wa_token'), numeroId: param('wa_numero_id'), modelo: param('wa_modelo') || '', idioma: param('wa_idioma') || 'pt_BR', versao: param('wa_versao') || 'v23.0', base: process.env.WA_BASE || param('wa_base') || '' } : null;
  const cfgAmi = () => param('ami_host') ? { host: param('ami_host'), porta: param('ami_porta') || 5038, usuario: param('ami_usuario'), senha: param('ami_senha') || '', tronco: param('ami_tronco') || 'tronco', contexto: param('ami_contexto') || 'conecta-saida', bina: param('ami_bina') || '' } : null;
  function iceServers(quem) {
    const lista = [];
    const stun = param('ice_stun') ?? process.env.ICE_STUN ?? 'stun:stun.l.google.com:19302';
    if (stun) lista.push({ urls: stun.split(',').map(s => s.trim()).filter(Boolean) });
    const turnUrl = param('turn_url') || process.env.TURN_URL, turnSeg = param('turn_segredo') || process.env.TURN_SEGREDO;
    if (turnUrl && turnSeg) lista.push({ urls: turnUrl.split(',').map(s => s.trim()).filter(Boolean), ...credenciaisTurn(turnSeg, quem) });
    return lista;
  }
  function resumoCanais() {
    const s = cfgSms(), w = cfgWa(), a = cfgAmi();
    return {
      sms: { configurado: !!s, url: s ? s.url : '', usuario: s ? s.usuario : '' },
      whatsapp: { configurado: !!w, numeroId: w ? w.numeroId : '', modelo: param('wa_modelo') || '', idioma: param('wa_idioma') || 'pt_BR', verificacao: !!param('wa_verificacao'), segredo: !!param('wa_segredo'), webhook: (enderecoPublico() || '') + '/api/whatsapp/webhook' },
      telefonia: { configurado: !!a, host: a ? a.host : '', porta: a ? String(a.porta) : '5038', usuario: a ? a.usuario : '', tronco: a ? a.tronco : 'tronco', contexto: a ? a.contexto : 'conecta-saida', bina: a ? a.bina : '' },
      ice: { stun: param('ice_stun') ?? process.env.ICE_STUN ?? 'stun:stun.l.google.com:19302', turnUrl: param('turn_url') || process.env.TURN_URL || '', turnSegredo: !!(param('turn_segredo') || process.env.TURN_SEGREDO) },
      retencaoDias: retencaoDias(),
      custodia: !!st.cofreGet.get('custodia')
    };
  }
  function salvarCanais(c) {
    const set = (k, v, segredo) => { if (v === undefined || v === null) return; v = String(v).trim(); if (segredo && !v) return; stParSet.run(k, v); };
    if (c.sms) {
      if (c.sms.url && !/^https?:\/\/[^\s]+$/.test(c.sms.url)) throw erro(400, 'Endereço do SMS Gateway inválido.');
      set('sms_url', c.sms.url); set('sms_usuario', c.sms.usuario); set('sms_senha', c.sms.senha, true);
    }
    if (c.whatsapp) {
      if (c.whatsapp.numeroId && !/^\d{6,25}$/.test(String(c.whatsapp.numeroId).trim())) throw erro(400, 'O identificador do número (Phone number ID) tem só números.');
      set('wa_numero_id', c.whatsapp.numeroId); set('wa_token', c.whatsapp.token, true); set('wa_verificacao', c.whatsapp.verificacao, true); set('wa_segredo', c.whatsapp.segredo, true);
      set('wa_modelo', c.whatsapp.modelo); set('wa_idioma', c.whatsapp.idioma || 'pt_BR');
    }
    if (c.telefonia) {
      set('ami_host', c.telefonia.host); set('ami_porta', c.telefonia.porta); set('ami_usuario', c.telefonia.usuario); set('ami_senha', c.telefonia.senha, true);
      set('ami_tronco', c.telefonia.tronco); set('ami_contexto', c.telefonia.contexto); set('ami_bina', c.telefonia.bina);
    }
    if (c.ice) {
      if (c.ice.stun !== undefined) stParSet.run('ice_stun', String(c.ice.stun).trim());
      set('turn_url', c.ice.turnUrl); set('turn_segredo', c.ice.turnSegredo, true);
    }
    if (c.retencaoDias !== undefined) { const n = Math.round(Number(c.retencaoDias)); if (!(n >= 1 && n <= 365)) throw erro(400, 'Retenção entre 1 e 365 dias.'); stParSet.run('retencao_gravacao_dias', String(n)); }
  }

  /* ---------------- Salas ---------------- */
  const hashConvite = t => crypto.createHash('sha256').update('sala:' + t).digest('hex');
  const linkSala = (id, token) => (enderecoPublico() || '') + '/sala.html#' + id + (token ? '.' + token : '');
  function salaObj(r) {
    if (!r) return null;
    return { id: r.id, tipo: r.tipo, titulo: r.titulo, pac: r.pac || null, paciente: !!r.paciente, quando: r.quando, duracao: r.duracao, participantes: JSON.parse(r.participantes), criadoPor: r.criado_por, criado: r.criado, status: r.status, pedido: r.pedido || null, gravar: !!r.gravar, conviteAte: r.convite_expira || null };
  }
  const fimDaJanela = s => s.quando + s.duracao * 60e3 + TOLERANCIA;
  const salaAberta = s => s && !['cancelada', 'encerrada'].includes(s.status) && Date.now() >= s.quando - ANTECEDENCIA && Date.now() <= fimDaJanela(s);
  function veSala(u, s) {
    if (!u || !s) return false;
    if (ehCoord(u)) return true;
    if (u.perfil === 'cidada') return s.paciente && s.pac === u.paciente;
    if (s.participantes.includes(u.id) || s.criadoPor === u.id) return true;
    if (s.pac && podeAcessarPaciente(u, s.pac)) return true;
    return false;
  }
  // Teleinterconsulta agendada pela regulação: a sala nasce do pedido (id "sp" + pedido)
  function salaDoPedido(id) {
    if (!/^sp/.test(id)) return null;
    const ped = doc('pedidos', id.slice(2)); if (!ped || ped.status !== 'agendado' || !ped.quando) return null;
    const pac = doc('pacientes', ped.pac);
    const enfs = pac ? auth.listarEquipe().filter(x => x.ativo && x.perfil === 'enfermeira' && x.unidade === pac.un).map(x => x.id) : []; // enfermagem da unidade conduz a teleinterconsulta
    const part = [...new Set([ped.esp, ...enfs].filter(Boolean))];
    const atual = st.salaGet.get(id);
    if (!atual) st.salaIns.run(id, 'interconsulta', 'Teleinterconsulta' + (pac ? ': ' + pac.nome.split(' ')[0] : ''), ped.pac, 0, ped.quando, 40, JSON.stringify(part), ped.criadoPorId || ped.esp || 'sistema', Date.now(), 'agendada', id.slice(2), null, null, 1);
    else if (atual.quando !== ped.quando || atual.status === 'cancelada') st.salaQuando.run(ped.quando, JSON.stringify(part), 'agendada', id);
    return salaObj(st.salaGet.get(id));
  }
  const pegarSala = id => /^s[a-z0-9-]{3,40}$/.test(id) ? (salaDoPedido(id) || salaObj(st.salaGet.get(id))) : null;
  function salasVisiveis(u) {
    const desde = Date.now() - 2 * 864e5;
    // garante as salas das teleinterconsultas agendadas visíveis
    for (const p of docs('pedidos')) if (p.status === 'agendado' && p.quando > desde) salaDoPedido('sp' + p.id);
    return st.salaAll.all(desde).map(salaObj).filter(s => veSala(u, s) && s.status !== 'cancelada').map(s => salaPublica(s, u));
  }
  function salaPublica(s, u) {
    const pac = s.pac && doc('pacientes', s.pac);
    const nomes = s.participantes.map(id => { const x = auth.porId(id); return x ? { id, nome: x.nome, funcao: funcao(x) } : null; }).filter(Boolean);
    const ativa = ativas.get(s.id);
    const out = { ...s, tipoNome: TIPOS_SALA[s.tipo], pacNome: pac && u.perfil !== 'cidada' ? pac.nome : undefined, profissionais: nomes, aberta: salaAberta(s), presentes: ativa ? [...ativa.values()].filter(x => x.res).length : 0 };
    if (u.perfil === 'cidada') { delete out.participantes; delete out.criadoPor; delete out.conviteAte; }
    return out;
  }
  function validarSala(u, c) {
    const tipo = TIPOS_SALA[c.tipo] ? c.tipo : 'teleconsulta';
    const titulo = String(c.titulo || '').trim().replace(/\s+/g, ' ');
    const quando = c.agora ? Date.now() : Number(c.quando);
    if (!(quando > Date.now() - 15 * 60e3)) throw erro(400, 'Escolha data e hora a partir de agora.');
    const duracao = Math.round(Number(c.duracao) || 30);
    if (duracao < 10 || duracao > 240) throw erro(400, 'Duração entre 10 e 240 minutos.');
    let pac = null;
    if (c.pac) { if (!ID_RE.test(c.pac) || !podeAcessarPaciente(u, c.pac)) throw erro(403, 'Sem acesso a esta paciente.'); pac = c.pac; }
    if (tipo !== 'reuniao' && !pac) throw erro(400, 'Escolha a mulher atendida.');
    const outros = (Array.isArray(c.participantes) ? c.participantes : []).filter(id => id !== u.id);
    const ativos = new Set(auth.listarEquipe().filter(x => x.ativo && x.perfil !== 'cidada').map(x => x.id));
    for (const id of outros) if (!ativos.has(id)) throw erro(400, 'Profissional convidado não encontrado.');
    const paciente = !!pac && c.paciente !== false;
    if (1 + outros.length + (paciente ? 1 : 0) > MAX_PARTICIPANTES) throw erro(400, 'No protótipo, a sala comporta até ' + MAX_PARTICIPANTES + ' pessoas (vídeo direto entre os aparelhos).');
    const pacDoc = pac && doc('pacientes', pac);
    return { tipo, titulo: titulo.length >= 3 ? titulo.slice(0, 120) : (TIPOS_SALA[tipo] + (pacDoc ? ': ' + pacDoc.nome.split(' ')[0] : '')), quando, duracao, pac, paciente, participantes: [u.id, ...new Set(outros)], gravar: gravacaoPermitida() && c.gravar !== false }; // gravação só quando a coordenação liga em Integrações
  }
  function novoConvite(s) {
    const token = crypto.randomBytes(18).toString('base64url');
    st.salaConvite.run(hashConvite(token), fimDaJanela(s), s.id);
    return token;
  }
  async function avisarPaciente(u, s, token, canais) {
    const pac = doc('pacientes', s.pac); if (!pac) return {};
    const nome = pac.nome.split(' ')[0];
    const quando = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Recife' }).format(s.quando);
    const agora = s.quando <= Date.now() + 5 * 60e3;
    const prof = u.nome;
    const base = agora ? `${nome}, ${prof} está esperando você numa ${TIPOS_SALA[s.tipo].toLowerCase()} agora.` : `${nome}, sua ${TIPOS_SALA[s.tipo].toLowerCase()} com ${prof} é ${quando}.`;
    const res = {};
    acrescentarMensagem(s.pac, { de: 'equipe', quem: u.nome, funcao: funcao(u), quemId: u.id, txt: base + ' Toque em "Entrar na sala" na hora marcada. A chamada é protegida de ponta a ponta.', sala: s.id });
    res.portal = { ok: true };
    const link = linkSala(s.id, token);
    const txt = base + ' Entre pelo link (pede sua data de nascimento): ' + link;
    if (canais.sms) res.sms = await enviarAviso(u, s.pac, 'sms', txt);
    if (canais.whatsapp) res.whatsapp = await enviarAviso(u, s.pac, 'whatsapp', txt);
    return res;
  }
  async function enviarAviso(u, pacId, canal, txt) {
    const pac = doc('pacientes', pacId);
    if (!pac || !pac.tel) return { ok: false, erro: 'A paciente não tem telefone no cadastro.' };
    let r;
    if (canal === 'sms') r = cfgSms() ? await enviarSms(cfgSms(), pac.tel, txt) : { ok: false, erro: 'SMS não configurado em Gestão > Integrações.' };
    else {
      const w = cfgWa();
      if (!w) r = { ok: false, erro: 'WhatsApp oficial não configurado em Gestão > Integrações.' };
      else {
        const j = st.waGet.get(e164(pac.tel));
        r = j && j.ultima && Date.now() - j.ultima < 24 * 3600e3 ? await waTexto(w, pac.tel, txt) : await waModelo(w, pac.tel, [txt]);
      }
    }
    registrarContato(u, pacId, { canal, desfecho: r.ok ? (canal === 'sms' ? 'SMS enviado' : 'WhatsApp enviado') : 'Falha no envio', obs: (r.ok ? '' : (r.erro || '') + ' | ') + txt.slice(0, 160) });
    auditar(u, (canal === 'sms' ? 'SMS' : 'WhatsApp') + (r.ok ? ' enviado à paciente' : ' não enviado: ' + (r.erro || '')), { paciente: pacId });
    return r;
  }

  /* ---------------- Sinalização (em memória) ---------------- */
  const ativas = new Map(); // sala -> Map(pid -> participante)
  const consentimentos = new Map(); // sala -> Map(pid -> { nome, papel, aceitou, at })
  function participantesDe(id) { if (!ativas.has(id)) ativas.set(id, new Map()); return ativas.get(id); }
  function enviarSinal(p, msg) { if (!p.res) return; try { p.res.write('data: ' + JSON.stringify(msg) + '\n\n'); } catch { p.res = null; } }
  function sinalTodos(sala, msg, exceto) { for (const p of participantesDe(sala).values()) if (p.pid !== exceto) enviarSinal(p, msg); }
  setInterval(() => {
    for (const [sala, mapa] of ativas) {
      for (const p of mapa.values()) { if (p.res) { try { p.res.write(': ping\n\n'); } catch { p.res = null; } } else if (Date.now() - p.entrou > 60e3) mapa.delete(p.pid); }
      if (!mapa.size) { ativas.delete(sala); consentimentos.delete(sala); }
    }
  }, 20000).unref();
  const pubPart = p => ({ pid: p.pid, nome: p.nome, papel: p.papel, funcao: p.funcao || '' });

  function entrarNaSala(s, quem) {
    const mapa = participantesDe(s.id);
    // a mesma pessoa reentrando: derruba a conexão antiga
    for (const p of mapa.values()) if ((quem.userId && p.userId === quem.userId) || (quem.convidado && p.convidado)) { sinalTodos(s.id, { tipo: 'saiu', pid: p.pid }, p.pid); if (p.res) try { p.res.end(); } catch {} mapa.delete(p.pid); }
    if ([...mapa.values()].length >= MAX_PARTICIPANTES) throw erro(409, 'A sala está cheia (até ' + MAX_PARTICIPANTES + ' pessoas).');
    const p = { pid: 'p' + crypto.randomBytes(6).toString('hex'), segredo: crypto.randomBytes(18).toString('base64url'), entrou: Date.now(), res: null, ...quem };
    mapa.set(p.pid, p);
    return p;
  }

  /* ---------------- Gravações ---------------- */
  const arqGrav = id => path.join(GRAV_DIR, id + '.cpm');
  const podeVerGravacao = (u, g) => !!u && ehEquipe(u) && (ehCoord(u) || g.por === u.id);
  function gravPublica(g) {
    const pac = g.pac && doc('pacientes', g.pac); const quem = auth.porId(g.por); const s = st.salaGet.get(g.sala);
    return { id: g.id, sala: g.sala, salaTitulo: s ? s.titulo : '', pac: g.pac, pacNome: pac ? pac.nome : null, por: g.por, porNome: quem ? quem.nome : '', inicio: g.inicio, fim: g.fim, duracao: g.duracao, tamanho: g.tamanho, partes: g.partes, mime: g.mime, chaves: JSON.parse(g.chaves), consentimento: g.consentimento ? JSON.parse(g.consentimento) : [], estado: g.estado, expira: g.expira, baixadaEm: g.baixada_em, apagadaEm: g.apagada_em };
  }
  function tarefasGravacoes() {
    const agora = Date.now(); const dias = retencaoDias();
    for (const g of st.gravTodas.all()) {
      if (g.estado === 'gravando' && agora - (g.fim || g.inicio) > 8 * 3600e3) {
        if (g.partes > 0) st.gravConcluir.run('disponivel', agora, g.duracao || null, g.id); else { try { fs.unlinkSync(arqGrav(g.id)); } catch {} st.gravApagar.run(agora, g.id); }
        continue;
      }
      if (g.estado === 'disponivel' && agora > g.expira) {
        st.gravEstado.run('expirada', g.id);
        notificar([g.por, ...auth.listarEquipe().filter(x => x.ativo && (x.perfil === 'gestao')).map(x => x.id)], { titulo: 'Conecta Pajeú', corpo: `Uma gravação completou ${dias} dias. Baixe a cópia para liberar o servidor.`, url: '/#teleconsultas-gravacoes' });
        difundir({ tipo: 'gravacoes' });
      } else if (g.estado === 'disponivel' && !g.avisada && agora > g.expira - 5 * 864e5) {
        st.gravAvisada.run(agora, g.id);
        notificar([g.por], { titulo: 'Conecta Pajeú', corpo: 'Uma gravação sai do servidor em até 5 dias. Baixe a cópia quando puder.', url: '/#teleconsultas-gravacoes' });
      }
    }
  }
  setInterval(() => { try { tarefasGravacoes(); } catch (e) { console.error('gravacoes', e); } }, Number(process.env.GRAVACOES_INTERVALO_MS) || 3600e3).unref();
  setTimeout(() => { try { tarefasGravacoes(); } catch (e) { console.error('gravacoes', e); } }, 5000).unref();

  function validarCofre(c) {
    const pub = String(c.publica || ''), priv = String(c.privada || ''), sal = String(c.sal || ''), iter = Math.round(Number(c.iter));
    let jwk; try { jwk = JSON.parse(pub); } catch { throw erro(400, 'Chave pública inválida.'); }
    if (jwk.kty !== 'RSA' || !jwk.n || !jwk.e || jwk.d) throw erro(400, 'Chave pública inválida.');
    if (!/^[A-Za-z0-9+/=_-]{200,12000}$/.test(priv) || !/^[A-Za-z0-9+/=_-]{16,64}$/.test(sal)) throw erro(400, 'Cofre inválido.');
    if (!(iter >= 100000 && iter <= 5000000)) throw erro(400, 'Número de iterações inválido.');
    return { publica: pub, privada: priv, sal, iter };
  }

  /* ---------------- WhatsApp: webhook ---------------- */
  function pacientePorTelefone(tel) {
    const alvo = e164(tel); if (!alvo) return null;
    return docs('pacientes').find(p => p.tel && e164(p.tel) === alvo) || null;
  }
  function processarWebhook(payload) {
    for (const ev of waEventos(payload)) {
      if (ev.tipo === 'mensagem') {
        const tel = e164(ev.de); if (tel) st.waJanela.run(tel, Date.now());
        // A cidadã não conversa por mensagem com o serviço: o que ela escreve vira pedido direto (vai ao ACS da microárea)
        const pac = pacientePorTelefone(ev.de);
        if (pac) novaSolicitacao({ un: pac.un, pac: pac.id, nome: pac.nome, nasc: pac.nasc, tel: pac.tel, assunto: 'outro', obs: String(ev.texto || '').slice(0, 1000), horario: '', sigiloso: false, origem: 'whatsapp' });
        else auditar(null, 'Mensagem de WhatsApp de número não cadastrado (final ' + String(ev.de || '').slice(-4) + ')');
      } else if (ev.tipo === 'permissao') {
        const tel = e164(ev.de); if (tel) st.waPerm.run(tel, ev.aceitou ? (ev.permanente ? 'permanente' : 'temporaria') : 'recusada', ev.expira);
        const pac = pacientePorTelefone(ev.de);
        if (pac) acrescentarMensagem(pac.id, { de: 'sistema', txt: ev.aceitou ? 'Você autorizou a equipe a ligar pelo WhatsApp.' : 'Você não autorizou ligações pelo WhatsApp.' });
      } else if (ev.tipo === 'ligacao') {
        const l = st.ligExt.get(ev.id);
        if (l && ev.evento === 'connect' && ev.sdpTipo === 'answer') difundirPara(l.por, { tipo: 'wa-ligacao', ligacao: l.id, evento: 'resposta', sdp: ev.sdp });
        else if (l && ev.evento === 'terminate') { st.ligEstado.run(String(ev.status || 'encerrada').toLowerCase(), Date.now(), Number(ev.duracao) || null, l.id); difundirPara(l.por, { tipo: 'wa-ligacao', ligacao: l.id, evento: 'fim', status: ev.status, duracao: ev.duracao }); }
        else if (!l && ev.direcao === 'USER_INITIATED' && ev.evento === 'connect') {
          const pac = pacientePorTelefone(ev.de);
          if (pac) { acrescentarMensagem(pac.id, { de: 'sistema', txt: 'Você tentou ligar pelo WhatsApp. A equipe vai retornar.' }); notificar(auth.listarEquipe().filter(x => x.ativo && naUnidade(x) && x.unidade === pac.un && x.perfil !== 'ace').map(x => x.id), { titulo: 'Conecta Pajeú', corpo: 'Uma mulher tentou ligar pelo WhatsApp. Retorne a ligação.', url: '/#enfermeira-mensagens' }); }
        }
      } else if (ev.tipo === 'ligacao-status') {
        const l = st.ligExt.get(ev.id); if (l) { if (ev.status === 'accepted') st.ligEstado.run('atendida', null, null, l.id); difundirPara(l.por, { tipo: 'wa-ligacao', ligacao: l.id, evento: ev.status }); }
      }
    }
  }

  /* ================= Rotas públicas (sem sessão) ================= */
  async function rotasPublicas(req, res, p, url, u, ip) {
    if (p === '/api/whatsapp/webhook') {
      if (req.method === 'GET') {
        const ok = url.searchParams.get('hub.mode') === 'subscribe' && param('wa_verificacao') && url.searchParams.get('hub.verify_token') === param('wa_verificacao');
        res.writeHead(ok ? 200 : 403, { 'Content-Type': 'text/plain', ...SEG }); return res.end(ok ? String(url.searchParams.get('hub.challenge') || '') : 'proibido'), true;
      }
      if (req.method === 'POST') {
        const bruto = await lerBruto(req, 1024 * 1024);
        if (!waAssinaturaValida(param('wa_segredo'), bruto, req.headers['x-hub-signature-256'])) { json(res, 401, { erro: 'Assinatura inválida.' }); return true; }
        let corpo; try { corpo = JSON.parse(bruto.toString('utf8')); } catch { json(res, 400, { erro: 'JSON inválido' }); return true; }
        try { processarWebhook(corpo); } catch (e) { console.error('webhook whatsapp', e); }
        json(res, 200, { ok: true }); return true;
      }
    }
    let m = p.match(/^\/api\/salas\/(s[a-z0-9-]{3,40})\/(info|entrar|sinal)$/);
    if (!m) return false;
    const [, id, acao] = m;
    if (acao === 'info' && req.method === 'GET') {
      const s = pegarSala(id); if (!s) { json(res, 404, { erro: 'Sala não encontrada.' }); return true; }
      const token = url.searchParams.get('k');
      const porConvite = token && st.salaGet.get(id).convite_hash === hashConvite(token) && (st.salaGet.get(id).convite_expira || 0) > Date.now();
      if (!porConvite && !veSala(u, s)) { json(res, u ? 403 : 401, { erro: u ? 'Você não está convidada para esta sala.' : 'Entre com seu login ou use o link do convite.' }); return true; }
      const pac = s.pac && doc('pacientes', s.pac);
      const prof = auth.porId(s.participantes[0]);
      json(res, 200, { id: s.id, tipo: s.tipo, tipoNome: TIPOS_SALA[s.tipo], titulo: porConvite && !u ? TIPOS_SALA[s.tipo] : s.titulo, quando: s.quando, duracao: s.duracao, status: s.status, aberta: salaAberta(s), abreEm: s.quando - ANTECEDENCIA, profissional: prof ? prof.nome : '', pedeNascimento: !!(porConvite && !u && pac && pac.nasc), convidado: !!(porConvite && !u), eu: u ? { nome: u.nome, equipe: ehEquipe(u) } : null, presentes: (ativas.get(id) ? [...ativas.get(id).values()].filter(x => x.res).length : 0) });
      return true;
    }
    if (acao === 'entrar' && req.method === 'POST') {
      const s = pegarSala(id); if (!s) { json(res, 404, { erro: 'Sala não encontrada.' }); return true; }
      const c = await lerCorpo(req) || {};
      const r = st.salaGet.get(id);
      let quem;
      if (u && veSala(u, s)) quem = { userId: u.id, nome: u.nome, papel: u.perfil === 'cidada' ? 'paciente' : 'equipe', funcao: u.perfil === 'cidada' ? '' : funcao(u), pac: u.perfil === 'cidada' ? u.paciente : null };
      else if (c.k && r.convite_hash === hashConvite(String(c.k)) && (r.convite_expira || 0) > Date.now()) {
        const pac = s.pac && doc('pacientes', s.pac);
        if (pac && pac.nasc && String(c.nasc || '') !== pac.nasc) { auditar(null, 'Tentativa de entrar na sala com data de nascimento errada', { paciente: s.pac, ip }); json(res, 403, { erro: 'A data de nascimento não confere.' }); return true; }
        quem = { userId: null, convidado: true, nome: pac ? pac.nome.split(' ')[0] : String(c.nome || 'Convidada').slice(0, 40), papel: 'paciente', pac: s.pac };
      } else { json(res, u ? 403 : 401, { erro: 'Sem convite válido para esta sala.' }); return true; }
      if (!salaAberta(s)) { json(res, 409, { erro: s.status === 'encerrada' ? 'Esta sala já foi encerrada.' : Date.now() < s.quando - ANTECEDENCIA ? 'A sala abre 30 minutos antes do horário marcado.' : 'O horário desta sala já passou.' }); return true; }
      const part = entrarNaSala(s, quem);
      if (r.status === 'agendada') st.salaStatus.run('aberta', null, id);
      auditar(u, 'Entrou na sala ' + id + ' (' + TIPOS_SALA[s.tipo] + ')' + (quem.convidado ? ' pelo link do convite' : ''), { paciente: s.pac, ip });
      const podeGravar = quem.papel === 'equipe' && s.gravar;
      json(res, 200, { pid: part.pid, segredo: part.segredo, papel: quem.papel, nome: quem.nome, ice: iceServers(part.pid), podeGravar, titulo: s.titulo, tipoNome: TIPOS_SALA[s.tipo], fim: s.quando + s.duracao * 60e3, pac: podeGravar ? s.pac : undefined, retencaoDias: retencaoDias() });
      return true;
    }
    if (acao === 'sinal') {
      const mapa = ativas.get(id);
      if (req.method === 'GET') {
        const part = mapa && mapa.get(url.searchParams.get('pid'));
        if (!part || part.segredo !== url.searchParams.get('s')) { json(res, 403, { erro: 'Entrada na sala expirada. Entre de novo.' }); return true; }
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no', ...SEG });
        res.write('retry: 2000\n\n');
        if (part.res) try { part.res.end(); } catch {}
        part.res = res;
        enviarSinal(part, { tipo: 'ola', eu: part.pid, presentes: [...mapa.values()].filter(x => x.pid !== part.pid && x.res).map(pubPart), gravando: !!(consentimentos.get(id) && consentimentos.get(id).gravandoPor) });
        sinalTodos(id, { tipo: 'entrou', ...pubPart(part) }, part.pid);
        req.on('close', () => {
          if (part.res !== res) return;
          part.res = null;
          setTimeout(() => { if (!part.res && mapa.get(part.pid) === part) { mapa.delete(part.pid); sinalTodos(id, { tipo: 'saiu', pid: part.pid }); auditar(part.userId ? auth.porId(part.userId) : null, 'Saiu da sala ' + id, { paciente: part.pac || null }); } }, 8000);
        });
        return true;
      }
      if (req.method === 'POST') {
        const c = await lerCorpo(req) || {};
        const part = mapa && mapa.get(c.pid);
        if (!part || part.segredo !== c.s) { json(res, 403, { erro: 'Entrada na sala expirada.' }); return true; }
        if (!TIPOS_SINAL.has(c.tipo)) { json(res, 400, { erro: 'Tipo de sinal inválido.' }); return true; }
        if (JSON.stringify(c.dados || null).length > 64000) { json(res, 413, { erro: 'Sinal grande demais.' }); return true; }
        if (c.tipo === 'gravacao-resposta') {
          if (!consentimentos.has(id)) consentimentos.set(id, new Map());
          consentimentos.get(id).set(part.pid, { nome: part.nome, papel: part.papel, aceitou: !!(c.dados && c.dados.aceitou), at: Date.now() });
          auditar(part.userId ? auth.porId(part.userId) : null, (c.dados && c.dados.aceitou ? 'Concordou' : 'Não concordou') + ' com a gravação na sala ' + id, { paciente: part.pac || null });
        }
        if (c.tipo === 'gravando') { if (!consentimentos.has(id)) consentimentos.set(id, new Map()); consentimentos.get(id).gravandoPor = c.dados && c.dados.ligado ? part.pid : null; }
        const msg = { tipo: c.tipo, de: part.pid, nome: part.nome, dados: c.dados || null };
        if (c.para) { const alvo = mapa.get(c.para); if (alvo) enviarSinal(alvo, msg); } else sinalTodos(id, msg, part.pid);
        json(res, 200, { ok: true }); return true;
      }
    }
    return false;
  }

  /* ================= Rotas com sessão ================= */
  async function rotas(req, res, p, u, ip, url) {
    // Portal (cidadã): só lista as salas dela
    if (p === '/api/salas' && req.method === 'GET') { json(res, 200, salasVisiveis(u)); return true; }
    if (u.perfil === 'cidada') return false;
    if (!ehEquipe(u)) return false;

    if (p === '/api/salas' && req.method === 'POST') {
      const c = await lerCorpo(req) || {};
      const v = validarSala(u, c);
      const id = 's' + crypto.randomBytes(8).toString('hex');
      st.salaIns.run(id, v.tipo, v.titulo, v.pac, v.paciente ? 1 : 0, v.quando, v.duracao, JSON.stringify(v.participantes), u.id, Date.now(), 'agendada', null, null, null, v.gravar ? 1 : 0);
      const s = pegarSala(id);
      let avisos = {}, token = null;
      if (s.paciente) { token = novoConvite(s); avisos = await avisarPaciente(u, s, token, { sms: !!(c.avisar && c.avisar.sms), whatsapp: !!(c.avisar && c.avisar.whatsapp) }); }
      notificar(v.participantes.filter(x => x !== u.id), { titulo: 'Conecta Pajeú', corpo: 'Você foi convidada para: ' + s.titulo + '.', url: '/sala.html#' + id });
      auditar(u, 'Agendou ' + TIPOS_SALA[s.tipo].toLowerCase() + ' (' + id + ')', { paciente: s.pac, ip });
      difundir({ tipo: 'salas' });
      json(res, 201, { sala: salaPublica(s, u), avisos, linkConvite: token ? linkSala(id, token) : null }); return true;
    }
    let m = p.match(/^\/api\/salas\/(s[a-z0-9-]{3,40})\/(cancelar|encerrar|convite)$/);
    if (m && req.method === 'POST') {
      const s = pegarSala(m[1]); if (!s || !veSala(u, s)) { json(res, 404, { erro: 'Sala não encontrada.' }); return true; }
      if (m[2] === 'convite') {
        if (!s.paciente) { json(res, 400, { erro: 'Esta sala não tem paciente convidada.' }); return true; }
        const c = await lerCorpo(req) || {};
        const token = novoConvite(s);
        const avisos = await avisarPaciente(u, s, token, { sms: !!c.sms, whatsapp: !!c.whatsapp });
        auditar(u, 'Reenviou o convite da sala ' + s.id, { paciente: s.pac, ip });
        json(res, 200, { linkConvite: linkSala(s.id, token), avisos }); return true;
      }
      if (m[2] === 'cancelar' && s.criadoPor !== u.id && !ehCoord(u)) { json(res, 403, { erro: 'Só quem agendou ou a coordenação pode cancelar.' }); return true; }
      st.salaStatus.run(m[2] === 'cancelar' ? 'cancelada' : 'encerrada', Date.now(), s.id);
      sinalTodos(s.id, { tipo: 'encerrada' });
      if (m[2] === 'cancelar' && s.paciente) acrescentarMensagem(s.pac, { de: 'equipe', quem: u.nome, funcao: funcao(u), quemId: u.id, txt: 'A ' + TIPOS_SALA[s.tipo].toLowerCase() + ' de ' + new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Recife' }).format(s.quando) + ' foi cancelada. A equipe vai remarcar com você.' });
      auditar(u, (m[2] === 'cancelar' ? 'Cancelou' : 'Encerrou') + ' a sala ' + s.id, { paciente: s.pac, ip });
      difundir({ tipo: 'salas' });
      json(res, 200, { ok: true }); return true;
    }

    /* ----- Cofre de chaves ----- */
    if (p === '/api/cofre' && req.method === 'GET') {
      const meu = st.cofreGet.get('u:' + u.id), cust = st.cofreGet.get('custodia');
      json(res, 200, { meu: meu ? { publica: meu.publica, privada: meu.privada, sal: meu.sal, iter: meu.iter, criado: meu.criado } : null, custodia: cust ? { publica: cust.publica, criado: cust.criado, ...(ehCoord(u) ? { privada: cust.privada, sal: cust.sal, iter: cust.iter } : {}) } : null });
      return true;
    }
    if ((p === '/api/cofre' || p === '/api/cofre/custodia') && req.method === 'PUT') {
      const custodia = p.endsWith('custodia');
      if (custodia && !ehCoord(u)) { json(res, 403, { erro: 'Só a coordenação cria a chave de custódia.' }); return true; }
      const c = await lerCorpo(req) || {};
      const dono = custodia ? 'custodia' : 'u:' + u.id;
      if (st.cofreGet.get(dono) && !c.substituir) { json(res, 409, { erro: 'O cofre já existe. Substituir faz as gravações antigas só abrirem com a chave anterior.' }); return true; }
      const v = validarCofre(c);
      st.cofreSet.run(dono, v.publica, v.privada, v.sal, v.iter, Date.now());
      auditar(u, custodia ? 'Criou a chave de custódia das gravações' : 'Criou o próprio cofre de gravações', { ip });
      json(res, 200, { ok: true }); return true;
    }

    /* ----- Gravações ----- */
    if (p === '/api/gravacoes' && req.method === 'GET') {
      const lista = (ehCoord(u) ? st.gravTodas.all() : st.gravDe.all(u.id)).map(gravPublica);
      json(res, 200, { gravacoes: lista, retencaoDias: retencaoDias(), vencidas: st.gravVencidasDe.get(u.id).n }); return true;
    }
    if (p === '/api/gravacoes' && req.method === 'POST') {
      const c = await lerCorpo(req) || {};
      const s = pegarSala(String(c.sala || ''));
      if (!s || !veSala(u, s)) { json(res, 404, { erro: 'Sala não encontrada.' }); return true; }
      if (!s.gravar) { json(res, 403, { erro: 'Esta sala foi agendada sem gravação.' }); return true; }
      const mapa = ativas.get(s.id); const eu = mapa && [...mapa.values()].find(x => x.userId === u.id && x.res);
      if (!eu) { json(res, 409, { erro: 'Entre na sala antes de gravar.' }); return true; }
      if (st.gravVencidasDe.get(u.id).n > 0) { json(res, 409, { erro: 'Você tem gravação com mais de ' + retencaoDias() + ' dias no servidor. Baixe a cópia e libere o espaço antes de gravar de novo.' }); return true; }
      if (!st.cofreGet.get('u:' + u.id)) { json(res, 409, { erro: 'Crie seu cofre de gravações antes.' }); return true; }
      if (!st.cofreGet.get('custodia')) { json(res, 409, { erro: 'A coordenação ainda não criou a chave de custódia das gravações.' }); return true; }
      const chaves = (Array.isArray(c.chaves) ? c.chaves : []).filter(k => k && ['custodia', 'u:' + u.id].includes(k.dono) && /^[A-Za-z0-9+/=]{100,2000}$/.test(String(k.chave || '')));
      if (chaves.length !== 2) { json(res, 400, { erro: 'A chave da gravação precisa ir para o seu cofre e para a custódia.' }); return true; }
      // consentimento: todos os outros presentes precisam ter concordado nos últimos 15 minutos
      const cons = consentimentos.get(s.id) || new Map();
      const outros = [...mapa.values()].filter(x => x.pid !== eu.pid && x.res);
      const faltam = outros.filter(x => { const k = cons.get(x.pid); return !k || !k.aceitou || Date.now() - k.at > 15 * 60e3; });
      if (faltam.length) { json(res, 409, { erro: 'Falta o consentimento de: ' + faltam.map(x => x.nome).join(', ') + '.' }); return true; }
      const mime = /^(video|audio)\/(webm|mp4)(;[a-z0-9=.,\s-]*)?$/i.test(String(c.mime || '')) ? String(c.mime) : 'video/webm';
      const id = 'g' + crypto.randomBytes(9).toString('hex');
      const consentimento = outros.map(x => ({ ...cons.get(x.pid) })).concat([{ nome: u.nome, papel: 'equipe', aceitou: true, at: Date.now(), gravou: true }]);
      fs.writeFileSync(arqGrav(id), Buffer.alloc(0), { mode: 0o600 });
      st.gravIns.run(id, s.id, s.pac, u.id, Date.now(), mime, JSON.stringify(chaves.map(k => ({ dono: k.dono, chave: String(k.chave) }))), JSON.stringify(consentimento), 'gravando', Date.now() + retencaoDias() * 864e5);
      auditar(u, 'Começou a gravar a sala ' + s.id + ' (gravação ' + id + ', cifrada no navegador)', { paciente: s.pac, ip });
      json(res, 201, { id, expira: Date.now() + retencaoDias() * 864e5 }); return true;
    }
    m = p.match(/^\/api\/gravacoes\/(g[a-f0-9]{18})(?:\/(parte|concluir|arquivo|baixada))?$/);
    if (m) {
      const g = st.gravGet.get(m[1]);
      if (!g || !podeVerGravacao(u, g)) { json(res, 404, { erro: 'Gravação não encontrada.' }); return true; }
      const acao = m[2];
      if (acao === 'parte' && req.method === 'POST') {
        if (g.por !== u.id || g.estado !== 'gravando') { json(res, 409, { erro: 'Esta gravação não está aberta.' }); return true; }
        if (Number(url.searchParams.get('n')) !== g.partes) { json(res, 409, { erro: 'Parte fora de ordem.', esperada: g.partes }); return true; }
        const dados = await lerBruto(req, 24 * 1024 * 1024);
        if (dados.length < 29) { json(res, 400, { erro: 'Parte vazia.' }); return true; }
        if (g.tamanho + dados.length > MAX_GRAVACAO) { json(res, 413, { erro: 'A gravação passou do limite de tamanho.' }); return true; }
        const cab = Buffer.alloc(4); cab.writeUInt32BE(dados.length);
        fs.appendFileSync(arqGrav(g.id), Buffer.concat([cab, dados]));
        st.gravParte.run(dados.length + 4, g.id);
        json(res, 200, { ok: true, partes: g.partes + 1 }); return true;
      }
      if (acao === 'concluir' && req.method === 'POST') {
        if (g.por !== u.id) { json(res, 403, { erro: 'Só quem gravou conclui.' }); return true; }
        const c = await lerCorpo(req) || {};
        if (g.estado === 'gravando') st.gravConcluir.run(g.partes ? 'disponivel' : 'apagada', Date.now(), Math.max(0, Math.round(Number(c.duracao) || 0)) || Math.round((Date.now() - g.inicio) / 1000), g.id);
        auditar(u, 'Concluiu a gravação ' + g.id + ' (' + Math.round(g.tamanho / 1048576) + ' MB)', { paciente: g.pac, ip });
        difundir({ tipo: 'gravacoes' });
        json(res, 200, gravPublica(st.gravGet.get(g.id))); return true;
      }
      if (acao === 'arquivo' && req.method === 'GET') {
        if (g.estado === 'apagada') { json(res, 410, { erro: 'Esta gravação já saiu do servidor.' }); return true; }
        const modo = url.searchParams.get('modo') === 'baixar' ? 'baixar' : 'ver';
        if (g.estado === 'expirada' && modo !== 'baixar') { json(res, 409, { erro: 'Passou o prazo de ' + retencaoDias() + ' dias: só é possível baixar a cópia.' }); return true; }
        auditar(u, (modo === 'baixar' ? 'Baixou' : 'Abriu') + ' a gravação ' + g.id, { paciente: g.pac, ip });
        const tam = fs.statSync(arqGrav(g.id)).size;
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': tam, 'Cache-Control': 'private, no-store', ...SEG });
        fs.createReadStream(arqGrav(g.id)).pipe(res); return true;
      }
      if (acao === 'baixada' && req.method === 'POST') {
        st.gravBaixada.run(Date.now(), g.id);
        auditar(u, 'Confirmou que guardou a cópia da gravação ' + g.id, { paciente: g.pac, ip });
        json(res, 200, { ok: true }); return true;
      }
      if (!acao && req.method === 'DELETE') {
        if (g.estado === 'gravando') { json(res, 409, { erro: 'A gravação ainda está em andamento.' }); return true; }
        if (!g.baixada_em && !(ehCoord(u) && url.searchParams.get('semCopia') === '1')) { json(res, 409, { erro: 'Baixe e guarde a cópia antes de apagar do servidor.' }); return true; }
        try { fs.unlinkSync(arqGrav(g.id)); } catch {}
        st.gravApagar.run(Date.now(), g.id);
        auditar(u, 'Apagou do servidor a gravação ' + g.id + (g.baixada_em ? ' (cópia guardada)' : ' SEM cópia (coordenação)'), { paciente: g.pac, ip });
        difundir({ tipo: 'gravacoes' });
        json(res, 200, { ok: true }); return true;
      }
    }

    /* ----- Canais externos ----- */
    m = p.match(/^\/api\/contato\/([^/]+)\/(sms|whatsapp|ligar|wa-permissao|wa-ligar)$/);
    if (m && req.method === 'POST') {
      const [, pac, acao] = m;
      if (!ID_RE.test(pac) || !podeAcessarPaciente(u, pac)) { json(res, 403, { erro: 'Sem acesso a esta paciente.' }); return true; }
      const pc = doc('pacientes', pac);
      const c = await lerCorpo(req) || {};
      if (acao === 'sms' || acao === 'whatsapp') {
        const txt = String(c.txt || '').trim().slice(0, 1000);
        if (!txt) { json(res, 400, { erro: 'Escreva a mensagem.' }); return true; }
        const r = await enviarAviso(u, pac, acao, txt);
        json(res, r.ok ? 200 : 502, r.ok ? { ok: true } : { erro: r.erro || 'Falha no envio.' }); return true;
      }
      if (!pc.tel) { json(res, 400, { erro: 'A paciente não tem telefone no cadastro.' }); return true; }
      if (acao === 'ligar') {
        const me = auth.porId(u.id);
        const r = await amiOriginar(cfgAmi(), me && me.telefone, pc.tel, (unidade(pc.un) || {}).nome || 'Conecta');
        registrarContato(u, pac, { canal: 'telefone', desfecho: r.ok ? 'Ligação iniciada pela central' : 'Falha ao ligar', obs: r.ok ? '' : r.erro });
        auditar(u, r.ok ? 'Ligou para a paciente pela central telefônica' : 'Ligação não completada: ' + r.erro, { paciente: pac, ip });
        if (r.ok) st.ligIns.run('l' + crypto.randomBytes(6).toString('hex'), 'telefone', pac, u.id, r.id, 'chamando', Date.now());
        json(res, r.ok ? 200 : 502, r.ok ? { ok: true, aviso: 'A central vai ligar primeiro para o seu celular. Atenda e aguarde a paciente.' } : { erro: r.erro }); return true;
      }
      const w = cfgWa(); if (!w) { json(res, 409, { erro: 'WhatsApp oficial não configurado em Gestão > Integrações.' }); return true; }
      if (acao === 'wa-permissao') {
        const atual = await waPermissaoLigacao(w, pc.tel);
        if (atual.ok && atual.status !== 'no_permission') { json(res, 200, { ok: true, status: atual.status }); return true; }
        const r = await waPedirPermissaoLigacao(w, pc.tel, 'A equipe da sua unidade de saúde quer poder ligar para você pelo WhatsApp.');
        registrarContato(u, pac, { canal: 'whatsapp', desfecho: r.ok ? 'Pedido de permissão para ligar' : 'Falha no pedido de permissão', obs: r.ok ? '' : r.erro });
        json(res, r.ok ? 200 : 502, r.ok ? { ok: true, status: 'pedida' } : { erro: r.erro }); return true;
      }
      if (acao === 'wa-ligar') {
        if (!/^v=0\r?\n/.test(String(c.sdp || ''))) { json(res, 400, { erro: 'Oferta de áudio inválida.' }); return true; }
        const lid = 'l' + crypto.randomBytes(6).toString('hex');
        const r = await waLigar(w, pc.tel, String(c.sdp), lid);
        if (!r.ok) { registrarContato(u, pac, { canal: 'whatsapp', desfecho: 'Ligação pelo WhatsApp não completada', obs: r.erro }); json(res, 502, { erro: r.codigo === 138006 ? 'A paciente ainda não autorizou ligações pelo WhatsApp. Peça a permissão primeiro.' : r.erro }); return true; }
        st.ligIns.run(lid, 'whatsapp', pac, u.id, r.id, 'chamando', Date.now());
        registrarContato(u, pac, { canal: 'whatsapp', desfecho: 'Ligação pelo WhatsApp' });
        auditar(u, 'Ligou para a paciente pelo WhatsApp', { paciente: pac, ip });
        json(res, 200, { ligacao: lid }); return true;
      }
    }
    m = p.match(/^\/api\/ligacoes\/(l[a-f0-9]{12})\/encerrar$/);
    if (m && req.method === 'POST') {
      const l = st.ligGet.get(m[1]); if (!l || l.por !== u.id) { json(res, 404, { erro: 'Ligação não encontrada.' }); return true; }
      if (l.canal === 'whatsapp' && cfgWa()) await waEncerrar(cfgWa(), l.externo);
      st.ligEstado.run('encerrada', Date.now(), Math.round((Date.now() - l.inicio) / 1000), l.id);
      json(res, 200, { ok: true }); return true;
    }
    if (p === '/api/canais' && req.method === 'GET') {
      const c = resumoCanais();
      json(res, 200, { sms: c.sms.configurado, whatsapp: c.whatsapp.configurado, telefonia: c.telefonia.configurado, custodia: c.custodia, retencaoDias: c.retencaoDias }); return true;
    }
    if (p.startsWith('/api/integracoes/canais')) {
      if (!ehAdmin(u)) { json(res, 403, { erro: 'Só a administração do sistema configura os canais.' }); return true; }
      if (p === '/api/integracoes/canais' && req.method === 'GET') { json(res, 200, resumoCanais()); return true; }
      if (p === '/api/integracoes/canais' && req.method === 'PUT') { salvarCanais(await lerCorpo(req) || {}); auditar(u, 'Atualizou a configuração de SMS, WhatsApp, telefonia ou vídeo', { ip }); json(res, 200, resumoCanais()); return true; }
      if (p === '/api/integracoes/canais/testar' && req.method === 'POST') {
        const c = await lerCorpo(req) || {};
        const tel = String(c.tel || '');
        let r;
        if (c.canal === 'sms') r = cfgSms() ? await enviarSms(cfgSms(), tel, 'Teste do Conecta Pajeú Mulher: SMS funcionando.') : { ok: false, erro: 'SMS não configurado.' };
        else if (c.canal === 'whatsapp') r = cfgWa() ? await waModelo(cfgWa(), tel, ['Teste do Conecta Pajeú Mulher: WhatsApp funcionando.']) : { ok: false, erro: 'WhatsApp não configurado.' };
        else if (c.canal === 'telefonia') { const me = auth.porId(u.id); r = await amiOriginar(cfgAmi(), (me && me.telefone) || tel, tel, 'Teste Conecta'); }
        else r = { ok: false, erro: 'Canal inválido.' };
        auditar(u, 'Testou o canal ' + c.canal + ': ' + (r.ok ? 'ok' : r.erro), { ip });
        json(res, 200, r); return true;
      }
    }
    return false;
  }

  // Sala de um atendimento agendado na agenda (teleconsulta): a cidadã recebe o botão no Portal
  async function salaAgendada(u, pac, quando, duracao, profId) {
    const part = [...new Set([u.id, profId].filter(Boolean))];
    const id = 's' + crypto.randomBytes(8).toString('hex');
    const p = doc('pacientes', pac);
    st.salaIns.run(id, 'teleconsulta', 'Teleconsulta' + (p ? ': ' + p.nome.split(' ')[0] : ''), pac, 1, quando, Math.max(10, Math.min(240, duracao || 30)), JSON.stringify(part), u.id, Date.now(), 'agendada', null, null, null, 1);
    novoConvite(pegarSala(id));
    difundir({ tipo: 'salas' });
    return id;
  }
  // Aviso por WhatsApp oficial ou SMS (o que estiver configurado e autorizado pela cidadã)
  async function avisarExterno(u, pacId, tel, txt) {
    const pac = pacId && doc('pacientes', pacId);
    const aut = (pac && pac.autoriza) || {};
    const fone = (pac && pac.tel) || tel; if (!fone) return { ok: false };
    const quem = u || { id: null, nome: 'Sistema', perfil: 'sistema' };
    if (cfgWa() && (!pac || aut.whatsapp)) { if (pac) return enviarAviso(quem, pacId, 'whatsapp', txt); return waModelo(cfgWa(), fone, [txt]); }
    if (cfgSms() && (!pac || aut.sms)) { if (pac) return enviarAviso(quem, pacId, 'sms', txt); return enviarSms(cfgSms(), fone, txt); }
    return { ok: false, erro: 'nenhum canal' };
  }
  // "Videochamada agora" da ficha da paciente
  async function salaImediata(u, pac, canais = {}) {
    const v = validarSala(u, { tipo: 'teleconsulta', pac, agora: true, duracao: 60 });
    const id = 's' + crypto.randomBytes(8).toString('hex');
    st.salaIns.run(id, v.tipo, v.titulo, v.pac, 1, v.quando, v.duracao, JSON.stringify(v.participantes), u.id, Date.now(), 'agendada', null, null, null, 1);
    const s = pegarSala(id);
    const token = novoConvite(s);
    const avisos = await avisarPaciente(u, s, token, canais);
    difundir({ tipo: 'salas' });
    return { id, link: '/sala.html#' + id, linkConvite: linkSala(id, token), avisos };
  }

  function salasDaPaciente(pacId) {
    const desde = Date.now() - 6 * 3600e3;
    return st.salaAll.all(desde).map(salaObj).filter(s => s.paciente && s.pac === pacId && !['cancelada', 'encerrada'].includes(s.status) && Date.now() <= fimDaJanela(s))
      .map(s => { const prof = auth.porId(s.participantes[0]); return { id: s.id, tipoNome: TIPOS_SALA[s.tipo], quando: s.quando, duracao: s.duracao, profissional: prof ? prof.nome : '', aberta: salaAberta(s) }; });
  }

  return { rotas, rotasPublicas, salasDaPaciente, salaImediata, salaAgendada, avisarExterno, resumoCanais, TIPOS_SALA, _tarefas: tarefasGravacoes };
}
