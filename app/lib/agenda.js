// Agenda da unidade de saúde.
// Regras (definidas pela coordenação do projeto em 22/11/2026):
// - Só o serviço agenda atendimentos e envia mensagens.
// - A cidadã pede atendimento de dois jeitos: (1) escolhendo um horário que o serviço publicou na agenda,
//   pedido que o serviço confirma, indefere ou reagenda, aqui na aplicação; ou (2) por pedido direto, sem horário,
//   que vai para o ACS da microárea dela (ver novaSolicitacao em server.js).
// - Confirmação, indeferimento e reagendamento são informados no Portal e por mensagem (WhatsApp ou SMS).
// - A cidadã vê os atendimentos realizados e previstos e pode pedir cancelamento ou remarcação até 24 h antes.
// - Todo pedido da cidadã deve ser respondido em até 48 h. Depois disso, quem responde por ele fica bloqueado
//   na ferramenta até dar seguimento às demandas vencidas.
import crypto from 'node:crypto';
import { naUnidade, podeAgenda, veTudo, escopo } from './perfis.js';

export const TIPOS_AGENDA = {
  enfermagem: 'Consulta de enfermagem', medica: 'Consulta médica', odonto: 'Atendimento odontológico', preventivo: 'Preventivo (exame do colo do útero)',
  prenatal: 'Consulta de pré-natal', planejamento: 'Planejamento reprodutivo', mama: 'Avaliação das mamas', vacina: 'Vacinação', emulti: 'Atendimento da eMulti'
};
export const MODALIDADES = { presencial: 'Na unidade', teleconsulta: 'Teleconsulta (vídeo)' };
const ANTECEDENCIA_MINIMA = 24 * 3600e3;

export function criarAgenda(d) {
  const { db, auth, json, lerCorpo, erro, auditar, doc, docs, unidade, unidadeNoEscopo, solicitacaoNoEscopo, avisarCidada, notificar, enfermeirasDaUnidade, difundir, ID_RE, tele, feriados, param, aoRealizar } = d;
  // Modo da agenda: 'conecta' (padrão) ou 'pec'. No modo 'pec', as consultas presenciais da UBS são marcadas pelo
  // agendamento online do PEC e-SUS APS e do Meu SUS Digital (NT Conjunta 48/2026); pelo Portal do Conecta a cidadã
  // pede só teleconsultas, e a unidade móvel e os pedidos ao ACS seguem no Conecta.
  const modoPec = () => param && param('agenda_modo') === 'pec';
  const PRAZO = () => Number(process.env.PRAZO_RESPOSTA_HORAS || 48) * 3600e3;
  db.exec(`
    CREATE TABLE IF NOT EXISTS vagas (id TEXT PRIMARY KEY, un TEXT NOT NULL, prof TEXT, tipo TEXT NOT NULL, modalidade TEXT NOT NULL, inicio INTEGER NOT NULL, duracao INTEGER NOT NULL, status TEXT NOT NULL, agendamento TEXT, criado_por TEXT, criado INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS vagas_un ON vagas (un, inicio);
    CREATE TABLE IF NOT EXISTS agendamentos (id TEXT PRIMARY KEY, pac TEXT NOT NULL, un TEXT NOT NULL, prof TEXT, tipo TEXT NOT NULL, modalidade TEXT NOT NULL, inicio INTEGER NOT NULL, duracao INTEGER NOT NULL, vaga TEXT, status TEXT NOT NULL, origem TEXT NOT NULL, motivo TEXT, pedido TEXT, prazo INTEGER, respondido_em INTEGER, historico TEXT NOT NULL, sala TEXT, criado INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS ag_pac ON agendamentos (pac, inicio);
    CREATE INDEX IF NOT EXISTS ag_un ON agendamentos (un, inicio);
  `);
  const st = {
    vagaIns: db.prepare('INSERT INTO vagas (id, un, prof, tipo, modalidade, inicio, duracao, status, agendamento, criado_por, criado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)'),
    vagaGet: db.prepare('SELECT * FROM vagas WHERE id = ?'),
    vagaDel: db.prepare("DELETE FROM vagas WHERE id = ? AND status = 'livre'"),
    vagaSet: db.prepare('UPDATE vagas SET status = ?, agendamento = ? WHERE id = ?'),
    vagasUn: db.prepare('SELECT * FROM vagas WHERE un = ? AND inicio BETWEEN ? AND ? ORDER BY inicio'),
    vagasLivres: db.prepare("SELECT * FROM vagas WHERE un = ? AND status = 'livre' AND inicio BETWEEN ? AND ? ORDER BY inicio"),
    choque: db.prepare("SELECT COUNT(*) AS n FROM vagas WHERE un = ? AND IFNULL(prof, '') = ? AND inicio < ? AND inicio + duracao * 60000 > ?"),
    agIns: db.prepare('INSERT INTO agendamentos (id, pac, un, prof, tipo, modalidade, inicio, duracao, vaga, status, origem, motivo, pedido, prazo, respondido_em, historico, sala, criado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, NULL, ?, NULL, ?)'),
    agGet: db.prepare('SELECT * FROM agendamentos WHERE id = ?'),
    agPac: db.prepare('SELECT * FROM agendamentos WHERE pac = ? ORDER BY inicio DESC LIMIT 100'),
    agUn: db.prepare('SELECT * FROM agendamentos WHERE un = ? AND inicio BETWEEN ? AND ? ORDER BY inicio'),
    agAbertos: db.prepare("SELECT * FROM agendamentos WHERE status = 'solicitado' OR pedido IS NOT NULL"),
    agSalvar: db.prepare('UPDATE agendamentos SET prof = ?, tipo = ?, modalidade = ?, inicio = ?, duracao = ?, vaga = ?, status = ?, motivo = ?, pedido = ?, prazo = ?, respondido_em = ?, historico = ?, sala = ? WHERE id = ?'),
  };
  const fmt = ms => new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Recife' }).format(ms);
  const nomeProf = id => { const x = id && auth.porId(id); return x ? x.nome : null; };
  const agObj = r => r && { ...r, pedido: r.pedido ? JSON.parse(r.pedido) : null, historico: JSON.parse(r.historico || '[]') };
  function salvar(a) {
    st.agSalvar.run(a.prof || null, a.tipo, a.modalidade, a.inicio, a.duracao, a.vaga || null, a.status, a.motivo || null, a.pedido ? JSON.stringify(a.pedido) : null, a.prazo || null, a.respondido_em || null, JSON.stringify(a.historico.slice(-40)), a.sala || null, a.id);
    difundir({ tipo: 'agenda' });
  }
  const hist = (a, u, acao, detalhe) => a.historico.push({ at: Date.now(), por: u ? u.nome : 'Sistema', acao, detalhe: detalhe || '' });
  function agPublico(a, cidada) {
    const pac = doc('pacientes', a.pac); const un = unidade(a.un) || {};
    const pedidoVencido = a.pedido && Date.now() > a.pedido.prazo;
    const o = { id: a.id, tipo: a.tipo, tipoNome: TIPOS_AGENDA[a.tipo] || a.tipo, modalidade: a.modalidade, modalidadeNome: MODALIDADES[a.modalidade], inicio: a.inicio, duracao: a.duracao, status: a.status, origem: a.origem, motivo: a.motivo, pedido: a.pedido, prazo: a.status === 'solicitado' ? a.prazo : a.pedido ? a.pedido.prazo : null, vencido: (a.status === 'solicitado' && Date.now() > a.prazo) || !!pedidoVencido, profNome: nomeProf(a.prof), unidade: un.nome || '', sala: a.sala || null, historico: a.historico };
    if (!cidada) { o.pac = a.pac; o.pacNome = pac ? pac.nome : ''; o.pacTel = pac ? pac.tel || null : null; o.un = a.un; o.prof = a.prof; o.vaga = a.vaga; }
    else { o.podeAlterar = ['solicitado', 'confirmado'].includes(a.status) && !a.pedido && a.inicio - Date.now() > ANTECEDENCIA_MINIMA; delete o.historico; }
    return o;
  }
  const vagaPublica = v => ({ id: v.id, un: v.un, tipo: v.tipo, tipoNome: TIPOS_AGENDA[v.tipo] || v.tipo, modalidade: v.modalidade, modalidadeNome: MODALIDADES[v.modalidade], inicio: v.inicio, duracao: v.duracao, status: v.status, prof: v.prof, profNome: nomeProf(v.prof), agendamento: v.agendamento });

  /* ---------------- Pendências e bloqueio ---------------- */
  // Itens abertos no escopo do usuário, com prazo de resposta
  function pendencias(u) {
    const out = [];
    for (const r of st.agAbertos.all()) {
      const a = agObj(r);
      if (!unidadeNoEscopo(u, a.un)) continue;
      const prazo = a.status === 'solicitado' ? a.prazo : a.pedido.prazo;
      out.push({ tipo: a.status === 'solicitado' ? 'agendamento' : 'pedido-' + a.pedido.tipo, id: a.id, prazo, vencida: Date.now() > prazo, un: a.un, resumo: agPublico(a) });
    }
    for (const sol of docs('solicitacoes')) {
      if (sol.status !== 'nova' || !solicitacaoNoEscopo(u, sol)) continue;
      const prazo = sol.prazo || sol.at + PRAZO();
      out.push({ tipo: 'solicitacao', id: sol.id, prazo, vencida: Date.now() > prazo, un: sol.un, acs: sol.acs || null, resumo: { nome: sol.sigiloso ? 'Pedido sigiloso' : sol.nome, assunto: sol.assunto, at: sol.at, acsNome: sol.acsNome || null, sigiloso: !!sol.sigiloso } });
    }
    return out.sort((a, b) => a.prazo - b.prazo);
  }
  // Demandas vencidas pelas quais o usuário responde. Administração, coordenação, secretaria, regulação e
  // especialistas acompanham, mas não respondem diretamente à cidadã e por isso não são bloqueados.
  function vencidasDe(u) {
    if (!u || !naUnidade(u)) return [];
    return pendencias(u).filter(x => x.vencida && (
      u.perfil === 'acs' ? (x.tipo === 'solicitacao' && x.acs === u.id)
        : podeAgenda(u) ? (x.tipo !== 'solicitacao' || !x.acs) : false));
  }

  /* ---------------- Ações ---------------- */
  function validarHorario(u, c, unFixa) {
    const un = unFixa || c.un;
    if (!unidade(un) || !unidadeNoEscopo(u, un)) throw erro(403, 'Unidade fora do seu acesso.');
    if (!TIPOS_AGENDA[c.tipo]) throw erro(400, 'Escolha o tipo de atendimento.');
    if (!MODALIDADES[c.modalidade || 'presencial']) throw erro(400, 'Modalidade inválida.');
    const prof = c.prof || null;
    if (prof) { const x = auth.ativoPorId(prof); if (!x || x.unidade !== un) throw erro(400, 'Profissional não pertence a esta unidade.'); }
    const duracao = Math.round(Number(c.duracao) || 30); if (duracao < 5 || duracao > 240) throw erro(400, 'Duração entre 5 e 240 minutos.');
    return { un, prof, tipo: c.tipo, modalidade: c.modalidade || 'presencial', duracao };
  }
  const horaRecife = (data, hora) => Date.parse(data + 'T' + hora + ':00-03:00');
  function criarVagas(u, c) {
    const base = validarHorario(u, c);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.data || '') || !/^\d{2}:\d{2}$/.test(c.inicio || '') || !/^\d{2}:\d{2}$/.test(c.fim || c.inicio)) throw erro(400, 'Informe a data e o horário.');
    const passo = Math.max(base.duracao, Math.round(Number(c.intervalo) || base.duracao));
    const dias = Math.max(1, Math.min(30, Math.round(Number(c.dias) || 1)));
    const ibge = (unidade(base.un) || {}).ibge;
    // 1) Calcula todos os horários e valida antes de gravar (nada é gravado se houver erro)
    const novos = [], pulados = []; let dia = new Date(c.data + 'T12:00:00-03:00');
    for (let n = 0; n < dias; ) {
      const iso = dia.toISOString().slice(0, 10); const sem = new Date(iso + 'T12:00:00-03:00').getUTCDay();
      const fer = feriados ? feriados.feriado(ibge, iso) : null;
      if (fer && dias === 1) throw erro(400, `${iso.split('-').reverse().join('/')} é feriado (${fer}). Escolha outro dia.`);
      if (fer) pulados.push({ data: iso, nome: fer });
      if (!fer && (dias === 1 || (sem !== 0 && sem !== 6))) {
        const ini = horaRecife(iso, c.inicio), fim = c.fim ? horaRecife(iso, c.fim) : ini + base.duracao * 60e3;
        for (let t = ini; t + base.duracao * 60e3 <= Math.max(fim, ini + base.duracao * 60e3); t += passo * 60e3) {
          if (t < Date.now()) continue;
          if (st.choque.get(base.un, base.prof || '', t + base.duracao * 60e3, t).n) continue;
          novos.push(t);
          if (novos.length > 400) throw erro(400, 'Muitos horários de uma vez (máximo 400). Diminua o período ou aumente a duração.');
        }
        n++;
      } else if (fer) n++;
      dia = new Date(dia.getTime() + 864e5);
    }
    // 2) Grava tudo numa transação
    const criadas = [];
    db.exec('BEGIN');
    try {
      for (const t of novos) { const id = 'v' + crypto.randomBytes(7).toString('hex'); st.vagaIns.run(id, base.un, base.prof, base.tipo, base.modalidade, t, base.duracao, 'livre', u.id, Date.now()); criadas.push(id); }
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    criadas.pulados = pulados;
    return criadas;
  }
  function reservarVaga(vagaId, agId) {
    const v = st.vagaGet.get(vagaId);
    if (!v || v.status !== 'livre') throw erro(409, 'Este horário não está mais disponível. Escolha outro.');
    if (v.inicio < Date.now()) throw erro(409, 'Este horário já passou.');
    st.vagaSet.run('reservada', agId, vagaId);
    return v;
  }
  const liberarVaga = vagaId => { if (vagaId) st.vagaSet.run('livre', null, vagaId); };
  async function prepararSala(u, a) {
    if (a.modalidade !== 'teleconsulta' || a.sala) return;
    try { a.sala = await tele.salaAgendada(u, a.pac, a.inicio, a.duracao, a.prof); } catch (e) { /* a sala pode ser aberta depois em Teleconsultas */ }
  }
  const pacNome = a => { const p = doc('pacientes', a.pac); return p ? p.nome.split(' ')[0] : ''; };
  const aviso = (u, a, txt) => avisarCidada(u, { pac: a.pac }, txt, a.sala ? { sala: a.sala } : undefined);
  // Novo horário para reagendar ou remarcar: uma vaga livre ou data e hora livres
  function novoHorario(a, c) {
    if (c.vaga) { const v = reservarVaga(c.vaga, a.id); if (v.un !== a.un) { liberarVaga(v.id); throw erro(400, 'Escolha um horário da mesma unidade.'); } return { inicio: v.inicio, duracao: v.duracao, prof: v.prof, tipo: v.tipo, modalidade: v.modalidade, vaga: v.id }; }
    const t = Number(c.inicio); if (!(t > Date.now())) throw erro(400, 'Escolha um horário vago ou uma data e hora futuras.');
    return { inicio: t, duracao: a.duracao, prof: c.prof || a.prof, tipo: a.tipo, modalidade: c.modalidade || a.modalidade, vaga: null };
  }

  /* ---------------- Rotas da equipe ---------------- */
  async function rotas(req, res, p, u, ip, url) {
    if (!p.startsWith('/api/agenda') && p !== '/api/pendencias') return false;
    if (p === '/api/pendencias' && req.method === 'GET') {
      const itens = pendencias(u); const venc = vencidasDe(u);
      json(res, 200, { itens, vencidas: venc.map(x => x.id), bloqueado: venc.length > 0, prazoHoras: PRAZO() / 3600e3 }); return true;
    }
    const servico = naUnidade(u) || veTudo(u) || escopo(u) === 'municipio';
    if (!servico) { json(res, 403, { erro: 'A agenda é das unidades de saúde.' }); return true; }
    if (p === '/api/agenda' && req.method === 'GET') {
      const de = Number(url.searchParams.get('de')) || Date.now() - 30 * 864e5, ate = Number(url.searchParams.get('ate')) || Date.now() + 60 * 864e5;
      const un = url.searchParams.get('un') || u.unidade;
      if (!un || !unidade(un) || !unidadeNoEscopo(u, un)) { json(res, 400, { erro: 'Escolha uma unidade do seu acesso.' }); return true; }
      json(res, 200, { un, vagas: st.vagasUn.all(un, de, ate).map(vagaPublica), agendamentos: st.agUn.all(un, de, ate).map(r => agPublico(agObj(r))).filter(a => u.perfil !== 'acs' || (doc('pacientes', a.pac) || {}).microarea === u.microarea), tipos: TIPOS_AGENDA, modalidades: MODALIDADES, podeResponder: podeAgenda(u) && u.perfil !== 'acs' });
      return true;
    }
    if (!podeAgenda(u) || u.perfil === 'acs') { json(res, 403, { erro: 'Seu perfil acompanha a agenda, mas não agenda nem responde pedidos de horário.' }); return true; }
    if (p === '/api/agenda/vagas' && req.method === 'POST') {
      const c = await lerCorpo(req) || {};
      const ids = criarVagas(u, c);
      auditar(u, `Publicou ${ids.length} horário(s) na agenda da unidade`, { ip });
      difundir({ tipo: 'agenda' });
      json(res, 201, { criadas: ids.length, feriadosPulados: ids.pulados || [] }); return true;
    }
    let m = p.match(/^\/api\/agenda\/vagas\/(v[a-f0-9]{14})$/);
    if (m && req.method === 'DELETE') {
      const v = st.vagaGet.get(m[1]);
      if (!v || !unidadeNoEscopo(u, v.un)) { json(res, 404, { erro: 'Horário não encontrado.' }); return true; }
      if (!st.vagaDel.run(m[1]).changes) { json(res, 409, { erro: 'Horário com pedido ou agendamento: responda ao pedido antes.' }); return true; }
      auditar(u, 'Excluiu um horário livre da agenda', { ip }); difundir({ tipo: 'agenda' });
      json(res, 200, { ok: true }); return true;
    }
    if (p === '/api/agenda/agendamentos' && req.method === 'POST') {
      // o serviço agenda diretamente
      const c = await lerCorpo(req) || {};
      const pac = ID_RE.test(c.pac || '') && doc('pacientes', c.pac);
      if (!pac || !unidadeNoEscopo(u, pac.un)) { json(res, 403, { erro: 'Pessoa fora do seu acesso.' }); return true; }
      const id = 'ag' + crypto.randomBytes(7).toString('hex');
      let h;
      if (c.vaga) { const v = reservarVaga(c.vaga, id); h = { un: v.un, prof: v.prof, tipo: v.tipo, modalidade: v.modalidade, inicio: v.inicio, duracao: v.duracao, vaga: v.id }; }
      else { const b = validarHorario(u, { ...c, un: pac.un }); const t = Number(c.inicio); if (!(t > Date.now())) { json(res, 400, { erro: 'Escolha data e hora futuras.' }); return true; } h = { ...b, inicio: t, vaga: null }; }
      const a = { id, pac: c.pac, ...h, status: 'confirmado', origem: 'servico', historico: [], pedido: null };
      hist(a, u, 'agendado pelo serviço');
      st.agIns.run(id, a.pac, a.un, a.prof, a.tipo, a.modalidade, a.inicio, a.duracao, a.vaga, a.status, a.origem, null, JSON.stringify(a.historico), Date.now());
      await prepararSala(u, a); salvar(a);
      aviso(u, a, `${pacNome(a)}, a ${(unidade(a.un) || {}).nome || 'unidade'} agendou seu atendimento: ${TIPOS_AGENDA[a.tipo].toLowerCase()}, ${fmt(a.inicio)}${a.modalidade === 'teleconsulta' ? ', por vídeo' : ''}. Se não puder ir, peça a remarcação no Portal até 24 horas antes.`);
      auditar(u, 'Agendou atendimento para a cidadã', { paciente: a.pac, ip });
      json(res, 201, agPublico(a)); return true;
    }
    m = p.match(/^\/api\/agenda\/agendamentos\/(ag[a-f0-9]{14})\/(confirmar|indeferir|reagendar|cancelar|pedido|desfecho)$/);
    if (m && req.method === 'POST') {
      const a = agObj(st.agGet.get(m[1]));
      if (!a || !unidadeNoEscopo(u, a.un)) { json(res, 404, { erro: 'Agendamento não encontrado.' }); return true; }
      const c = await lerCorpo(req) || {}; const acao = m[2];
      const motivo = String(c.motivo || '').trim().slice(0, 300);
      const un = (unidade(a.un) || {}).nome || 'unidade';
      if (acao === 'confirmar') {
        if (a.status !== 'solicitado') { json(res, 409, { erro: 'Só pedidos aguardando resposta podem ser confirmados.' }); return true; }
        a.status = 'confirmado'; a.respondido_em = Date.now(); hist(a, u, 'confirmado');
        await prepararSala(u, a); salvar(a);
        aviso(u, a, `${pacNome(a)}, seu atendimento foi CONFIRMADO: ${TIPOS_AGENDA[a.tipo].toLowerCase()}, ${fmt(a.inicio)}, ${a.modalidade === 'teleconsulta' ? 'por vídeo (o botão da sala aparece no Portal)' : 'na ' + un}. Se não puder ir, peça a remarcação no Portal até 24 horas antes.`);
      } else if (acao === 'indeferir') {
        if (a.status !== 'solicitado') { json(res, 409, { erro: 'Só pedidos aguardando resposta podem ser indeferidos.' }); return true; }
        if (motivo.length < 5) { json(res, 400, { erro: 'Explique o motivo para a cidadã.' }); return true; }
        a.status = 'indeferido'; a.motivo = motivo; a.respondido_em = Date.now(); liberarVaga(a.vaga); a.vaga = null; hist(a, u, 'indeferido', motivo); salvar(a);
        aviso(u, a, `${pacNome(a)}, não foi possível atender seu pedido de ${TIPOS_AGENDA[a.tipo].toLowerCase()} para ${fmt(a.inicio)}. Motivo: ${motivo}`);
      } else if (acao === 'reagendar') {
        if (!['solicitado', 'confirmado'].includes(a.status)) { json(res, 409, { erro: 'Este atendimento não pode ser reagendado.' }); return true; }
        const antes = a.inicio, vagaAntiga = a.vaga;
        const h = novoHorario(a, c); liberarVaga(vagaAntiga);
        Object.assign(a, h, { status: 'confirmado', respondido_em: a.respondido_em || Date.now(), pedido: null, motivo: motivo || null });
        hist(a, u, 'reagendado', fmt(antes) + ' → ' + fmt(a.inicio) + (motivo ? ' (' + motivo + ')' : ''));
        await prepararSala(u, a); salvar(a);
        aviso(u, a, `${pacNome(a)}, seu atendimento foi REAGENDADO para ${fmt(a.inicio)} (${TIPOS_AGENDA[a.tipo].toLowerCase()}, ${a.modalidade === 'teleconsulta' ? 'por vídeo' : 'na ' + un}).${motivo ? ' Motivo: ' + motivo : ''} Se não puder ir, peça nova remarcação no Portal até 24 horas antes.`);
      } else if (acao === 'cancelar') {
        if (!['solicitado', 'confirmado'].includes(a.status)) { json(res, 409, { erro: 'Este atendimento não pode ser cancelado.' }); return true; }
        if (motivo.length < 5) { json(res, 400, { erro: 'Explique o motivo para a cidadã.' }); return true; }
        a.status = 'cancelado'; a.motivo = motivo; a.respondido_em = a.respondido_em || Date.now(); a.pedido = null; liberarVaga(a.vaga); hist(a, u, 'cancelado pelo serviço', motivo); salvar(a);
        aviso(u, a, `${pacNome(a)}, seu atendimento de ${fmt(a.inicio)} foi CANCELADO pela unidade. Motivo: ${motivo} A equipe vai combinar um novo horário com você.`);
      } else if (acao === 'pedido') {
        // resposta ao pedido de cancelamento ou remarcação feito pela cidadã
        if (!a.pedido) { json(res, 409, { erro: 'Não há pedido da cidadã neste atendimento.' }); return true; }
        const ped = a.pedido;
        if (!c.aceitar) {
          if (motivo.length < 5) { json(res, 400, { erro: 'Explique o motivo para a cidadã.' }); return true; }
          if (ped.vagaNova) liberarVaga(ped.vagaNova);
          a.pedido = null; hist(a, u, 'pedido de ' + ped.tipo + ' recusado', motivo); salvar(a);
          aviso(u, a, `${pacNome(a)}, a unidade não aceitou seu pedido de ${ped.tipo}. ${motivo} Seu atendimento continua ${fmt(a.inicio)}.`);
        } else if (ped.tipo === 'cancelamento') {
          a.status = 'cancelado'; a.motivo = ped.motivo || 'Pedido da cidadã'; a.pedido = null; liberarVaga(a.vaga); hist(a, u, 'cancelamento aceito'); salvar(a);
          aviso(u, a, `${pacNome(a)}, seu atendimento de ${fmt(a.inicio)} foi CANCELADO, como você pediu.`);
        } else {
          const antes = a.inicio, vagaAntiga = a.vaga;
          let h;
          if (!c.vaga && !c.inicio && ped.vagaNova) { const v = st.vagaGet.get(ped.vagaNova); h = { inicio: v.inicio, duracao: v.duracao, prof: v.prof, tipo: v.tipo, modalidade: v.modalidade, vaga: v.id }; }
          else { if (ped.vagaNova) liberarVaga(ped.vagaNova); h = novoHorario(a, c); }
          liberarVaga(vagaAntiga);
          if (h.vaga) st.vagaSet.run('reservada', a.id, h.vaga);
          Object.assign(a, h, { status: 'confirmado', pedido: null }); hist(a, u, 'remarcado a pedido da cidadã', fmt(antes) + ' → ' + fmt(a.inicio)); await prepararSala(u, a); salvar(a);
          aviso(u, a, `${pacNome(a)}, seu atendimento foi REMARCADO para ${fmt(a.inicio)}, como você pediu.`);
        }
      } else if (acao === 'desfecho') {
        if (a.status !== 'confirmado' || a.inicio > Date.now()) { json(res, 409, { erro: 'Registre o desfecho depois do horário do atendimento.' }); return true; }
        if (!['realizado', 'faltou'].includes(c.status)) { json(res, 400, { erro: 'Desfecho inválido.' }); return true; }
        a.status = c.status; hist(a, u, c.status === 'realizado' ? 'atendimento realizado' : 'a cidadã não compareceu'); salvar(a);
        if (c.status === 'realizado' && aoRealizar) setImmediate(() => aoRealizar(a)); // teleconsulta realizada: envio à RNDS (RAC-TC)
        if (c.status === 'faltou') aviso(u, a, `${pacNome(a)}, sentimos sua falta no atendimento de ${fmt(a.inicio)}. Se ainda precisar, peça um novo horário no Portal.`);
      }
      auditar(u, 'Agenda: ' + acao + ' (' + a.id + ')', { paciente: a.pac, ip });
      json(res, 200, agPublico(agObj(st.agGet.get(a.id)))); return true;
    }
    return false;
  }

  /* ---------------- Rotas do Portal (cidadã) ---------------- */
  async function rotasPortal(req, res, p, u, ip) {
    if (!p.startsWith('/api/portal/agenda') && !p.startsWith('/api/portal/vagas')) return false;
    const pac = doc('pacientes', u.paciente);
    if (p === '/api/portal/vagas' && req.method === 'GET') {
      json(res, 200, { vagas: st.vagasLivres.all(pac.un, Date.now() + 2 * 3600e3, Date.now() + 45 * 864e5).filter(v => !modoPec() || v.modalidade === 'teleconsulta').map(vagaPublica).map(v => ({ ...v, prof: undefined })), tipos: TIPOS_AGENDA, modo: modoPec() ? 'pec' : 'conecta' }); return true;
    }
    if (p === '/api/portal/agenda' && req.method === 'POST') {
      const c = await lerCorpo(req) || {};
      const pendentes = st.agPac.all(u.paciente).filter(r => r.status === 'solicitado').length;
      if (pendentes >= 3) { json(res, 409, { erro: 'Você já tem 3 pedidos aguardando resposta. Espere a unidade responder.' }); return true; }
      const id = 'ag' + crypto.randomBytes(7).toString('hex');
      const v = st.vagaGet.get(String(c.vaga || ''));
      if (!v || v.un !== pac.un) { json(res, 404, { erro: 'Horário não encontrado.' }); return true; }
      if (modoPec() && v.modalidade !== 'teleconsulta') { json(res, 409, { erro: 'Consultas na unidade são marcadas pelo aplicativo Meu SUS Digital ou na recepção da unidade.' }); return true; }
      reservarVaga(v.id, id);
      const a = { id, pac: u.paciente, un: v.un, prof: v.prof, tipo: v.tipo, modalidade: v.modalidade, inicio: v.inicio, duracao: v.duracao, vaga: v.id, status: 'solicitado', origem: 'portal', historico: [], pedido: null, prazo: Date.now() + PRAZO() };
      hist(a, u, 'pedido pela cidadã no Portal', String(c.obs || '').slice(0, 300));
      st.agIns.run(id, a.pac, a.un, a.prof, a.tipo, a.modalidade, a.inicio, a.duracao, a.vaga, a.status, a.origem, a.prazo, JSON.stringify(a.historico), Date.now());
      difundir({ tipo: 'agenda' });
      notificar(enfermeirasDaUnidade(a.un), { titulo: 'Conecta Pajeú', corpo: 'Novo pedido de horário na agenda da unidade. Responda em até 48 horas.', url: '/#enfermeira-agenda' });
      avisarCidada(null, { pac: a.pac, sigiloso: true }, `Pedido de horário enviado: ${TIPOS_AGENDA[a.tipo].toLowerCase()}, ${fmt(a.inicio)}. A unidade vai confirmar ou responder em até 48 horas.`);
      auditar(u, 'Pediu horário na agenda da unidade', { paciente: u.paciente, ip });
      json(res, 201, agPublico(a, true)); return true;
    }
    const m = p.match(/^\/api\/portal\/agenda\/(ag[a-f0-9]{14})\/(cancelar|remarcar)$/);
    if (m && req.method === 'POST') {
      const a = agObj(st.agGet.get(m[1]));
      if (!a || a.pac !== u.paciente) { json(res, 404, { erro: 'Atendimento não encontrado.' }); return true; }
      const c = await lerCorpo(req) || {};
      if (!['solicitado', 'confirmado'].includes(a.status)) { json(res, 409, { erro: 'Este atendimento não pode mais ser alterado.' }); return true; }
      if (a.pedido) { json(res, 409, { erro: 'Você já fez um pedido para este atendimento. Aguarde a resposta da unidade.' }); return true; }
      if (a.inicio - Date.now() <= ANTECEDENCIA_MINIMA) { json(res, 409, { erro: 'Faltam menos de 24 horas. Para cancelar ou remarcar agora, ligue para a sua unidade.' }); return true; }
      const motivo = String(c.motivo || '').trim().slice(0, 300);
      if (m[2] === 'cancelar' && a.status === 'solicitado') {
        // ainda não confirmado: a cidadã desiste do próprio pedido
        a.status = 'cancelado'; a.motivo = 'Desistência da cidadã' + (motivo ? ': ' + motivo : ''); liberarVaga(a.vaga); hist(a, u, 'pedido retirado pela cidadã', motivo); salvar(a);
        avisarCidada(null, { pac: a.pac, sigiloso: true }, 'Você retirou o pedido de horário de ' + fmt(a.inicio) + '.');
      } else {
        let vagaNova = null;
        if (m[2] === 'remarcar' && c.vaga) { const v = st.vagaGet.get(String(c.vaga)); if (!v || v.un !== a.un) { json(res, 404, { erro: 'Horário não encontrado.' }); return true; } reservarVaga(v.id, a.id); vagaNova = v.id; }
        a.pedido = { tipo: m[2] === 'cancelar' ? 'cancelamento' : 'remarcacao', motivo, vagaNova, at: Date.now(), prazo: Date.now() + PRAZO() };
        if (a.status === 'solicitado' && m[2] === 'remarcar') a.prazo = a.pedido.prazo;
        hist(a, u, 'cidadã pediu ' + (m[2] === 'cancelar' ? 'cancelamento' : 'remarcação'), motivo); salvar(a);
        notificar(enfermeirasDaUnidade(a.un), { titulo: 'Conecta Pajeú', corpo: 'Uma cidadã pediu ' + (m[2] === 'cancelar' ? 'cancelamento' : 'remarcação') + ' de atendimento. Responda em até 48 horas.', url: '/#enfermeira-agenda' });
        avisarCidada(null, { pac: a.pac, sigiloso: true }, 'Pedido de ' + (m[2] === 'cancelar' ? 'cancelamento' : 'remarcação') + ' enviado. A unidade vai responder em até 48 horas.');
      }
      auditar(u, 'Pediu ' + m[2] + ' de atendimento pelo Portal', { paciente: u.paciente, ip });
      json(res, 200, agPublico(agObj(st.agGet.get(a.id)), true)); return true;
    }
    return false;
  }
  const agendaDaCidada = pac => st.agPac.all(pac).map(r => agPublico(agObj(r), true));
  return { rotas, rotasPortal, pendencias, vencidasDe, agendaDaCidada, criarVagas, TIPOS_AGENDA, agendamento: id => st.agGet.get(id) };
}
