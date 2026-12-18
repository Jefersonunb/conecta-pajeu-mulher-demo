'use strict';
/* Conecta Pajeú Mulher — base do app: domínio, utilitários, dados, sessão */

const DAY = 864e5, H = 36e5, MIN = 6e4;
const now = () => Date.now();

/* Cadastros vindos do servidor (Gestão > Unidades e Usuários) */
let CFG = null, UNIDADES = {}, ESPEC = {}, PROF = {};

const LINHAS = {
  pn: { nome: 'Pré-natal de alto risco' },
  colo: { nome: 'Colo do útero' },
  mama: { nome: 'Mama' },
  mental: { nome: 'Saúde mental' },
  gin: { nome: 'Outra ginecologia' }
};
const VULN = {
  distancia: 'Mora a mais de 30 km do centro',
  transporte: 'Sem transporte próprio',
  rural: 'Comunidade rural isolada ou quilombola',
  agua: 'Sem água encanada em casa'
};
const CIDS = [
  ['O13', 'Hipertensão gestacional sem proteinúria significativa'],
  ['O14', 'Hipertensão gestacional com proteinúria significativa'],
  ['O10', 'Hipertensão pré-existente complicando a gravidez'],
  ['O24.4', 'Diabetes mellitus que surge durante a gravidez'],
  ['O99.0', 'Anemia complicando a gravidez'],
  ['Z35.9', 'Supervisão de gravidez de alto risco, não especificada'],
  ['N87', 'Displasia do colo do útero'],
  ['R87.6', 'Achados citológicos anormais em material cervical'],
  ['N63', 'Nódulo mamário não especificado'],
  ['N60.1', 'Mastopatia cística difusa'],
  ['F53', 'Transtornos mentais associados ao puerpério'],
  ['F32', 'Episódio depressivo'],
  ['F41.1', 'Ansiedade generalizada'],
  ['N95.1', 'Estado da menopausa e do climatério feminino'],
  ['N93', 'Outros sangramentos anormais do útero e da vagina'],
  ['N92.0', 'Menstruação excessiva e frequente com ciclo regular']
];
const DESFECHOS = ['Orientada, segue em casa', 'Encaminhada à maternidade ou pronto-atendimento', 'Atendimento marcado na UBS', 'Teleinterconsulta pedida', 'Não atendeu, nova tentativa', 'Número errado ou sem contato'];
const CANAIS = { telefone: 'Ligação', whatsapp: 'WhatsApp', sms: 'SMS', presencial: 'Presencial', video: 'Videochamada', portal: 'Portal' };
const PERFIL_NOME = { admin: 'Administração do sistema', secretario: 'Secretaria municipal de Saúde', gestao: 'Coordenação do consórcio', supervisor: 'Supervisão / gerência da UBS', medico: 'Medicina (eSF)', enfermeira: 'Enfermagem', dentista: 'Odontologia', emulti: 'eMulti', tecenf: 'Técnica(o) de enfermagem', saudebucal: 'Saúde bucal (TSB/ASB)', recepcao: 'Recepção', acs: 'Agente comunitário de saúde', ace: 'Agente de endemias', regulacao: 'Regulação', especialista: 'Especialista', assistencia: 'Assistência social (CRAS/CREAS)' };
// Perfis da UBS (escopo unidade ou microárea) e o que cada um faz
const ESCOPO = { admin: 'tudo', gestao: 'tudo', regulacao: 'tudo', secretario: 'municipio', especialista: 'especialista', acs: 'microarea', assistencia: 'rede' };
const escopoDe = pf => ESCOPO[pf] || 'unidade';
const naUnidadeF = () => !!S.eu && ['unidade', 'microarea'].includes(escopoDe(S.eu.perfil));
const ehAdminF = () => !!S.eu && S.eu.perfil === 'admin';
const servicoLocalF = () => !!S.eu && (naUnidadeF() || ehCoord() || S.eu.perfil === 'secretario');
const CLINICOS = ['admin', 'gestao', 'supervisor', 'medico', 'enfermeira', 'dentista', 'emulti'];
const AGENDA = ['admin', 'gestao', 'secretario', 'supervisor', 'medico', 'enfermeira', 'dentista', 'emulti', 'tecenf', 'saudebucal', 'recepcao'];
const ehClinicoF = () => !!S.eu && CLINICOS.includes(S.eu.perfil);
const podeAgendaF = () => !!S.eu && AGENDA.includes(S.eu.perfil);
// Telas de cada área, de acordo com o perfil
/* Modo integrado: o Conecta não concorre com o Meu SUS Digital, o Colo de Mãe e o e-SUS APS (ver README) */
const integrado = () => !!(S.integrado || (S.publico && S.publico.integrado) || (S.integrado === undefined && lsGet('cpm-integrado', false)));
const VIEWS_FORA_INTEGRADO = ['agenda', 'dia', 'movel', 'conteudos'];
function viewsDe(r) {
  const vs0 = viewsDe0(r);
  return integrado() ? vs0.filter(([v]) => !VIEWS_FORA_INTEGRADO.includes(v)) : vs0;
}
function viewsDe0(r) {
  const vs = ROLES[r].views, pf = S.eu ? S.eu.perfil : '';
  if (r === 'rede') return typeof rdViewsDe === 'function' ? rdViewsDe(vs) : vs;
  if (r !== 'enfermeira') return r === 'gestao' && !ehAdminF() ? vs.filter(([v]) => !['usuarios', 'unidades', 'integracoes'].includes(v) && (pf !== 'secretario' || !['acessos'].includes(v))) : vs;
  if (pf === 'acs') return vs.filter(([v]) => ['dia', 'inicio', 'mensagens', 'mulheres', 'agenda', 'teleconsultas'].includes(v)).map(([v, l]) => [v, v === 'mensagens' ? 'Pedidos da área' : v === 'mulheres' ? 'Minha microárea' : l]);
  if (pf === 'ace') return vs.filter(([v]) => ['inicio', 'mulheres', 'agenda', 'teleconsultas'].includes(v));
  if (!ehClinicoF()) return vs.filter(([v]) => v !== 'novo' && v !== 'dia' && (v !== 'indicadores' || ehCoord() || pf === 'secretario' || pf === 'supervisor'));
  return vs.filter(([v]) => v !== 'dia');
}

const ROLES = {
  enfermeira:   { label: 'Unidade de saúde', curto: 'Unidade', views: [['inicio', 'Início'], ['agenda', 'Agenda'], ['mensagens', 'Pedidos'], ['mulheres', 'Mulheres'], ['dia', 'Lista do dia'], ['indicadores', 'Indicadores'], ['alertas', 'Alertas'], ['novo', 'Teleinterconsulta'], ['teleconsultas', 'Teleconsultas']] },
  regulacao:    { label: 'Regulação', curto: 'Regulação', views: [['fila', 'Fila regional'], ['agenda', 'Agenda'], ['teleconsultas', 'Teleconsultas']] },
  especialista: { label: 'Especialista', curto: 'Especialista', views: [['consultas', 'Consultas'], ['atendimento', 'Atendimento'], ['teleconsultas', 'Teleconsultas']] },
  gestao:       { label: 'Gestão', curto: 'Gestão', views: [['painel', 'Painel'], ['movel', 'Unidade móvel'], ['teleconsultas', 'Teleconsultas'], ['conteudos', 'Conteúdos'], ['protocolos', 'Protocolos'], ['unidades', 'Unidades'], ['usuarios', 'Usuários'], ['integracoes', 'Integrações'], ['registros', 'Registros'], ['acessos', 'Acessos (LGPD)']] },
  rede:         { label: 'Rede de proteção', curto: 'Rede', views: [['recebidos', 'Encaminhamentos'], ['encaminhamentos', 'Encaminhamentos'], ['comunicacoes', 'Comunicações (Lei 13.931)'], ['servicos', 'Rede de serviços'], ['participacao', 'Participação'], ['relatorio', 'Relatório']] }
};
const ICONS = {
  recebidos: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  encaminhamentos: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  comunicacoes: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  servicos: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  participacao: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>',
  relatorio: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  direitos: '<path d="M12 3v18M5 7h14M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z"/>',
  inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  novo: '<path d="M12 5v14M5 12h14"/>',
  mulheres: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  mensagens: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  alertas: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
  fila: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  consultas: '<path d="M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4"/>',
  atendimento: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
  painel: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  unidades: '<path d="M3 21h18M5 21V8l7-5 7 5v13M10 21v-5h4v5M10 11h4"/>',
  integracoes: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.6 10.5l6.8-3M8.6 13.5l6.8 3"/>',
  protocolos: '<path d="M9 3h6v4H9zM6 5H5v16h14V5h-1"/><path d="M9 12l2 2 4-4M9 17h6"/>',
  registros: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  acessos: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  usuarios: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  pressao: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/><path d="M7 12h3l1.5-3 2 6 1.5-3H17"/>',
  conta: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  telefone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  whatsapp: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5l1-1.2 1.7.7-.3 1.4c-3 .3-7-3.6-6.8-6.6l1.4-.3.7 1.7z"/>',
  sms: '<rect x="3" y="5" width="18" height="13" rx="2"/><path d="M3 7l9 6 9-6"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
  teleconsultas: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
  chave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/>',
  movel: '<path d="M2 7h11v9H2zM13 10h4l3 3v3h-7"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/><path d="M7.5 9.5v4M5.5 11.5h4"/>',
  cuidados: '<path d="M9 3h6v4H9zM6 5H4v16h16V5h-2"/><path d="M8 13l3 3 5-6"/>',
  dia: '<path d="M4 6h2M4 12h2M4 18h2M9 6h11M9 12h11M9 18h7"/>',
  indicadores: '<path d="M4 19h16M6 16l4-5 3 3 5-7"/><circle cx="18" cy="7" r="1.5"/>',
  saiba: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 7h6"/>',
  ajuda: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M12 8v5M12 16v.5"/>'
};
/* Faixa "Versão de demonstração" (o servidor informa; MODO_DEMO=0 desliga) */
fetch('/api/saude', { cache: 'no-store' }).then(r => r.json()).then(j => { const f = document.getElementById('faixa-demo'); if (f && j.versaoDemo) { f.innerHTML = '<b>Versão de demonstração</b> para teste. Use só dados fictícios: nada aqui é atendimento de verdade.'; f.hidden = false; } }).catch(() => {});
/* Logo clicável: volta sempre à página inicial do lado em que a pessoa está */
const marca = (txt, cls, st) => '<a href="./" class="brand brand-link' + (cls ? ' ' + cls : '') + '" data-act="inicio" title="Voltar à página inicial" aria-label="Página inicial"' + (st ? ' style="' + st + '"' : '') + '>' + MARK + txt + '</a>';
const MARK = '<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="11" fill="#23409A"/><path d="M9 40V22h4v-5h5v-5h12v5h5v5h4v18z" fill="#fff"/><path d="M19.5 40v-8a4.5 4.5 0 0 1 9 0v8z" fill="#E77F9A"/><rect x="12.5" y="26" width="4" height="5" rx="1" fill="#E9A72B"/><rect x="31.5" y="26" width="4" height="5" rx="1" fill="#4FB39E"/></svg>';

/* ====================== Utilitários ====================== */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => { if (crypto.randomUUID) return crypto.randomUUID(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20); };
const sid = () => uid().replace(/-/g, '').slice(0, 12);
const fmtDH = ts => new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(ts).replace('.', '');
const fmtH = ts => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(ts);
const fmtD = ts => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(ts);
const fmtDia = ts => { const d = new Date(ts), t = new Date(); const dd = Math.round((new Date(d.toDateString()) - new Date(t.toDateString())) / DAY);
  if (dd === 0) return 'hoje'; if (dd === 1) return 'amanhã'; if (dd === -1) return 'ontem';
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).format(ts).replace('.', ''); };
const ago = ts => { const m = Math.round((now() - ts) / MIN); if (m < 1) return 'agora'; if (m < 60) return 'há ' + m + ' min'; const h = Math.round(m / 60); if (h < 24) return 'há ' + h + ' h'; const d = Math.round(h / 24); return 'há ' + d + (d === 1 ? ' dia' : ' dias'); };
const idade = nasc => Math.floor((now() - Date.parse(nasc)) / (365.25 * DAY));
const igSem = dum => Math.floor((now() - dum) / (7 * DAY));
const iniciais = n => String(n || '?').split(' ').filter(Boolean).filter((w, i, a) => i === 0 || i === a.length - 1).map(w => w[0]).join('').toUpperCase();
const nasc2data = s => s ? s.split('-').reverse().join('/') : '';
const dataInput = ts => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

function cnsValido(c) { c = String(c || '').replace(/\D/g, ''); if (c.length !== 15 || !/^[12789]/.test(c)) return false; let s = 0; for (let i = 0; i < 15; i++) s += (+c[i]) * (15 - i); return s % 11 === 0; }
function cpfValido(c) { c = String(c || '').replace(/\D/g, ''); if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false; const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += (+c[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; }; return dv(9) === +c[9] && dv(10) === +c[10]; }
const fmtCns = c => String(c || '').replace(/\D/g, '').replace(/^(\d{3})(\d{4})(\d{4})(\d{4})$/, '$1 $2 $3 $4');
const fmtCpf = c => String(c || '').replace(/\D/g, '').replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
const docPac = p => p.cns ? 'CNS ' + fmtCns(p.cns) : p.cpf ? 'CPF ' + fmtCpf(p.cpf) : 'sem documento';
const telDig = t => { let d = String(t || '').replace(/\D/g, ''); if (d.length > 11 && d.startsWith('55')) d = d.slice(2); return /^\d{10,11}$/.test(d) ? d : ''; };
const fmtTel = t => { const d = telDig(t); return d ? '(' + d.slice(0, 2) + ') ' + (d.length === 11 ? d.slice(2, 7) + '-' + d.slice(7) : d.slice(2, 6) + '-' + d.slice(6)) : (t || ''); };
const waLink = (t, txt) => telDig(t) ? 'https://wa.me/55' + telDig(t) + (txt ? '?text=' + encodeURIComponent(txt) : '') : '';
const telLink = t => telDig(t) ? 'tel:+55' + telDig(t) : '';
const smsLink = (t, txt) => telDig(t) ? 'sms:+55' + telDig(t) + (txt ? '?body=' + encodeURIComponent(txt) : '') : '';

// Limites do protocolo versionado 'pa-gestacao' (regras-cuidado.js)
const classificar = (s, d, sintoma) => REGRAS_CUIDADO.classificarPA(s, d, sintoma);
function prioridade(p, pac) {
  const partes = [];
  const r = { alto: 40, medio: 20, baixo: 0 }[p.risco] || 0; partes.push(['Risco clínico ' + ({ alto: 'alto', medio: 'médio', baixo: 'baixo' }[p.risco] || ''), r]);
  const v = Math.min(3, (p.vuln || []).length) * 10; if (v) partes.push(['Vulnerabilidade (' + (p.vuln || []).length + ')', v]);
  const dias = Math.max(0, (now() - p.criadoEm) / DAY); const e = Math.min(30, Math.round(dias * 1.5)); if (e) partes.push(['Tempo de espera (' + Math.floor(dias) + ' d)', e]);
  if (pac && pac.gestante && p.linha === 'pn') partes.push(['Gestação em curso', 10]);
  const total = partes.reduce((a, b) => a + b[1], 0);
  const nivel = total >= 70 ? 'Urgente' : total >= 45 ? 'Alta' : total >= 25 ? 'Média' : 'Baixa';
  return { total, nivel, partes };
}
const nivelCls = n => ({ Urgente: 't-urg', Alta: 't-alta', 'Média': 't-media', Baixa: 't-baixa' }[n]);
const statusTag = s => ({ fila: '<span class="tag t-fila">Na fila</span>', agendado: '<span class="tag t-agendado">Agendado</span>', concluido: '<span class="tag t-concluido">Concluído</span>', cancelado: '<span class="tag t-baixa">Cancelado</span>', offline: '<span class="tag t-offline">Aguardando conexão</span>' }[s] || '');
const linhaChip = l => '<span class="chip l-' + l + '">' + esc(LINHAS[l] ? LINHAS[l].nome : l) + '</span>';
const sala = id => 'sala.html#sp' + id;
const unNome = id => UNIDADES[id] ? UNIDADES[id].ubs + ', ' + UNIDADES[id].municipio : 'Unidade não cadastrada';
const espNome = id => ESPEC[id] ? ESPEC[id].nome : (PROF[id] ? PROF[id].nome : 'Especialista');
const enderecoPortal = () => ((CFG && CFG.enderecoPublico) || location.origin).replace(/\/+$/, '') + '/#portal';

/* Rastreamento conforme o Ministério da Saúde (mesma regra do servidor, lib/dominio.js) */
const ANO = 365.25 * DAY;
function situacaoCuidados(pac, exames, agora = now()) {
  const id = Math.floor((agora - Date.parse(pac.nasc + 'T12:00:00Z')) / ANO);
  const ult = tipos => exames.filter(e => tipos.includes(e.tipo) && e.data && e.conclusao !== 'aguardando').sort((a, b) => b.data.localeCompare(a.data))[0] || null;
  const st = (u, anos) => { if (!u) return { status: 'pendente' }; const prox = Date.parse(u.data + 'T12:00:00Z') + anos * ANO; return { status: u.conclusao === 'alterado' ? 'acompanhar' : prox < agora ? 'atrasado' : 'em_dia', proximo: prox, ultimo: u }; };
  const itens = [];
  if (id >= 25 && id <= 64) { const u = ult(['dnahpv', 'citopatologico']); itens.push(Object.assign({ id: 'colo', titulo: 'Colo do útero' }, st(u, u && u.tipo === 'dnahpv' ? 5 : 3))); }
  if (id >= 50 && id <= 74) itens.push(Object.assign({ id: 'mama', titulo: 'Mamografia' }, st(ult(['mamografia']), 2)));
  else if (id >= 40 && id <= 49) itens.push({ id: 'mama', titulo: 'Mamografia', status: 'conversar' });
  return { idade: id, itens };
}
const STATUS_CUIDADO = { em_dia: ['t-pec', 'Em dia'], atrasado: ['t-alta', 'Atrasado'], pendente: ['t-alta', 'Sem registro'], acompanhar: ['t-urg', 'Acompanhar'], conversar: ['t-agendado', 'Decidir com a equipe'] };
const tagCuidado = s => '<span class="tag ' + (STATUS_CUIDADO[s] || ['t-baixa', s])[0] + '">' + esc((STATUS_CUIDADO[s] || ['', s])[1]) + '</span>';
const fmtMesAno = ms => new Intl.DateTimeFormat('pt-BR', { month: '2-digit', year: 'numeric' }).format(ms);
const dataBR = iso => iso ? iso.split('-').reverse().join('/') : '';
const acaoInicio = a => new Date(a.data + 'T' + (a.hora || '08:00') + ':00-03:00').getTime();
function sairRapido() {
  try { fetch('api/sair', { method: 'POST', keepalive: true, headers: { 'X-Cliente': CLIENTE } }); } catch (e) {}
  try { sessionStorage.clear(); } catch (e) {}
  // v1.18: fora da equipe, apaga também o que o Conecta guardou neste aparelho (tela, avisos vistos, rascunhos)
  try { if (!S.eu || S.eu.perfil === 'cidada') Object.keys(localStorage).filter(k => k.startsWith('cpm-')).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  try { if (typeof PLANO_SEG !== 'undefined') { PLANO_SEG.riscos = {}; PLANO_SEG.feitos = {}; } } catch (e) {}
  location.replace('https://www.google.com.br/search?q=previs%C3%A3o+do+tempo');
}

/* ====================== Armazenamento: servidor + fila de envio sem conexão ====================== */
const COLS = ['pacientes', 'pedidos', 'medidas', 'alertas', 'conversas', 'contatos', 'solicitacoes', 'exames', 'acoes', 'cuidados'];
const RC = globalThis.REGRAS_CUIDADO;
const S = { mode: 'conectando', online: false, data: {}, loaded: {}, fhir: null, eu: null, precisaLogin: false, semServidor: false, lediPrev: {}, aud: null, usuarios: null, integ: null, portal: null, publico: null, loginModo: (() => { try { return localStorage.getItem('cpm-modo') === '"equipe"' ? 'equipe' : 'paciente'; } catch (e) { return 'paciente'; } })() };
COLS.forEach(c => { S.data[c] = {}; });
const LS_KEY = 'cpm-cache-v4', LS_OUT = 'cpm-saida-v4', LS_UI = 'cpm-ui-v4', LS_EU = 'cpm-eu-v4', LS_CFG = 'cpm-cfg-v4', LS_VISTO = 'cpm-visto-v4';
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const lsDel = k => { try { localStorage.removeItem(k); } catch (e) {} };
const CLIENTE = uid();
let saida = lsGet(LS_OUT, []);
/* Cópia local dos dados da equipe: cifrada (AES-GCM) com a chave da sessão e guardada no IndexedDB.
   A chave vem do servidor (/api/eu) e fica só nesta aba (sessionStorage). Em aparelho de uso pessoal,
   a pessoa pode guardar a chave no aparelho para usar sem internet (Minha conta). Ao sair ou quando a
   sessão expira, a cópia e a chave são apagadas. Sem HTTPS (sem crypto.subtle), não há cópia local. */
const CH_SESSAO = 'cpm-chave', CH_PESSOAL = 'cpm-chave-pessoal', CH_PESSOAL_ATIVO = 'cpm-chave-pessoal-ativo';
let chaveCache = null, cacheT = null;
lsDel(LS_KEY); // versões antigas guardavam a cópia sem cifra no localStorage
const idbAbrir = () => new Promise((ok, falha) => { if (!window.indexedDB) return falha(new Error('sem IndexedDB')); const r = indexedDB.open('conecta-cache', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
const idbOp = (modo, f) => idbAbrir().then(d => new Promise(ok => { const t = d.transaction('kv', modo); const st = t.objectStore('kv'); const q = f(st); t.oncomplete = () => ok(q && q.result); t.onerror = () => ok(undefined); }));
const b64bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const cachePessoalAtivo = () => { try { return localStorage.getItem(CH_PESSOAL_ATIVO) === '1'; } catch (e) { return false; } };
async function prepararChave(txt) {
  chaveCache = null;
  if (!txt || !(window.crypto && crypto.subtle)) return;
  try { chaveCache = await crypto.subtle.importKey('raw', b64bytes(txt), 'AES-GCM', false, ['encrypt', 'decrypt']); } catch (e) { chaveCache = null; }
}
function guardarChave(txt) { try { sessionStorage.setItem(CH_SESSAO, txt); if (cachePessoalAtivo()) localStorage.setItem(CH_PESSOAL, txt); } catch (e) {} }
const chaveGuardada = () => { try { return sessionStorage.getItem(CH_SESSAO) || (cachePessoalAtivo() ? localStorage.getItem(CH_PESSOAL) : null); } catch (e) { return null; } };
const salvarCache = () => { if (!S.eu || S.eu.perfil === 'cidada' || !chaveCache) return; clearTimeout(cacheT); cacheT = setTimeout(gravarCache, 1200); };
async function gravarCache() {
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const dados = new TextEncoder().encode(JSON.stringify({ _dono: S.eu.id, _sync: S.sync || 0, data: S.data }));
    const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chaveCache, dados);
    await idbOp('readwrite', st => st.put({ iv, c }, 'cache'));
  } catch (e) {}
}
async function lerCache() {
  try {
    if (!chaveCache) await prepararChave(chaveGuardada());
    if (!chaveCache) return null;
    const x = await idbOp('readonly', st => st.get('cache')); if (!x) return null;
    const d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: x.iv }, chaveCache, x.c);
    return JSON.parse(new TextDecoder().decode(d));
  } catch (e) { return null; }
}
async function apagarCache() {
  clearTimeout(cacheT); chaveCache = null;
  try { sessionStorage.removeItem(CH_SESSAO); localStorage.removeItem(CH_PESSOAL); } catch (e) {}
  try { await idbOp('readwrite', st => st.delete('cache')); } catch (e) {}
}
function definirCachePessoal(ativo) {
  try { if (ativo) { localStorage.setItem(CH_PESSOAL_ATIVO, '1'); const k = sessionStorage.getItem(CH_SESSAO); if (k) localStorage.setItem(CH_PESSOAL, k); } else { localStorage.removeItem(CH_PESSOAL_ATIVO); localStorage.removeItem(CH_PESSOAL); } } catch (e) {}
}
const minhas = () => saida.filter(o => S.eu && o.dono === S.eu.id);

async function api(metodo, caminho, corpo, extra) {
  const r = await fetch('api/' + caminho, { method: metodo, headers: Object.assign({ 'X-Cliente': CLIENTE }, corpo ? { 'Content-Type': 'application/json' } : {}), body: corpo ? JSON.stringify(corpo) : undefined, ...(extra || {}) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !['entrar', 'eu', 'portal/entrar', 'portal/ativar'].includes(caminho)) sessaoEncerrada();
  if (r.status === 403 && j.trocarSenha && S.eu) { S.eu.trocarSenha = true; scheduleRender(); }
  if (r.status === 423 && j.bloqueio && S.eu) { S.pend = Object.assign({}, S.pend, { bloqueado: true }); if (typeof carregarPendencias === 'function') carregarPendencias(); }
  if (!r.ok) throw Object.assign(new Error(j.erro || ('Erro ' + r.status)), { status: r.status, corpo: j });
  return j;
}
const msgErro = e => e && e.status ? e.message : 'Sem conexão com o servidor.';
function aplicarSaida() {
  for (const o of minhas()) {
    if (o.op === 'put') S.data[o.col] = Object.assign({}, S.data[o.col], { [o.id]: o.body });
    else { const x = Object.assign({}, S.data[o.col]); delete x[o.id]; S.data[o.col] = x; }
  }
}
// Sincronização: a primeira carga traz tudo; as seguintes, só o que mudou desde a anterior (_sync)
async function carregarEstado(completo) {
  const inc = !completo && S.sync && COLS.every(c => S.loaded[c]);
  const d = await api('GET', 'estado' + (inc ? '?desde=' + S.sync : ''));
  if (d._parcial) {
    COLS.forEach(c => { if (d[c] && Object.keys(d[c]).length) S.data[c] = Object.assign({}, S.data[c], d[c]); });
    (d._removidos || []).forEach(([c, id]) => { if (S.data[c] && S.data[c][id]) { const x = Object.assign({}, S.data[c]); delete x[id]; S.data[c] = x; } });
  } else COLS.forEach(c => { S.data[c] = d[c] || {}; S.loaded[c] = true; });
  S.sync = d._sync || 0;
  aplicarSaida(); salvarCache();
}
function aplicarConfig(c) {
  CFG = c; UNIDADES = {}; ESPEC = {}; PROF = c.profissionais || {};
  for (const [id, u] of Object.entries(c.unidades || {})) if (u.ativo) UNIDADES[id] = { municipio: u.municipio, ibge: u.ibge, ubs: u.nome, cnes: u.cnes, ine: u.ine, telefone: u.telefone };
  for (const [id, p] of Object.entries(PROF)) if (p.perfil === 'especialista') ESPEC[id] = { nome: p.nome, area: p.area || 'Especialista', vinc: p.vinculo || '', cbo: p.cbo, cns: p.cns, linhas: p.linhas || [] };
}
async function carregarConfig() {
  try { const c = await api('GET', 'config'); lsSet(LS_CFG, c); aplicarConfig(c); }
  catch (e) { if (e.status === 401 || e.status === 403) throw e; const c = lsGet(LS_CFG, null); if (c) aplicarConfig(c); else throw e; }
}
let es = null, tentativa = null, portalT = null;
function abrirEventos() {
  if (es || typeof EventSource === 'undefined') return;
  es = new EventSource('api/eventos');
  es.onopen = async () => {
    if (!S.online) { S.online = true; S.mode = 'servidor'; try { if (S.eu.perfil === 'cidada') await carregarPortal(); else { await enviarSaida(); await carregarEstado(); } } catch (e) {} scheduleRender(); }
  };
  es.onmessage = ev => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.tipo === 'portal') { clearTimeout(portalT); portalT = setTimeout(() => carregarPortal().then(scheduleRender).catch(() => {}), 250); return; }
    if (m.tipo === 'config') { carregarConfig().then(() => carregarEstado(true)).then(scheduleRender).catch(() => {}); return; }
    if (m.tipo === 'recarregar') { carregarEstado(true).then(scheduleRender).catch(() => {}); return; }
    if (m.tipo === 'salas') { if (S.salas) carregarSalas(); return; }
    if (m.tipo === 'agenda') { if (S.agenda) carregarAgenda(); carregarPendencias(); return; }
    if (m.tipo === 'gravacoes') { if (S.grav) carregarGravacoes(); return; }
    if (!COLS.includes(m.col)) return;
    if (m.tipo === 'put') S.data[m.col] = Object.assign({}, S.data[m.col], { [m.id]: m.body });
    else if (m.tipo === 'del') { const x = Object.assign({}, S.data[m.col]); delete x[m.id]; S.data[m.col] = x; }
    // Um pedido novo para mim de uma paciente que eu ainda não tinha: busca o estado completo
    if (m.col !== 'pacientes' && m.body && m.body.pac && !S.data.pacientes[m.body.pac]) { carregarEstado().then(scheduleRender).catch(() => {}); return; }
    if (m.col === 'solicitacoes') carregarPendencias();
    aplicarSaida(); salvarCache(); scheduleRender();
  };
  es.onerror = () => { if (S.online) { S.online = false; scheduleRender(); api('GET', 'eu').catch(e => { if (e.status === 401) sessaoEncerrada(); }); } };
}
function sessaoEncerrada() {
  if (S.precisaLogin) return;
  S.precisaLogin = true; S.eu = null; if (es) { es.close(); es = null; } S.online = false; UI.modal = null; apagarCache(); scheduleRender();
}
const ehCoord = () => !!S.eu && (S.eu.perfil === 'gestao' || S.eu.perfil === 'admin');
function rolesPermitidos() {
  const pf = S.eu && S.eu.perfil;
  if (pf === 'regulacao') return ['regulacao'];
  if (pf === 'especialista') return ['especialista'];
  if (pf === 'assistencia') return ['rede'];
  if (pf === 'secretario') return ['enfermeira', 'rede', 'gestao'];
  if (pf === 'admin' || pf === 'gestao') return Object.keys(ROLES);
  if (pf === 'ace') return ['enfermeira'];
  return ['enfermeira', 'rede'];
}
function aplicarPerfil() {
  const u = S.eu; if (!u || u.perfil === 'cidada') return;
  const ok = rolesPermitidos();
  if (!ok.includes(UI.role)) { UI.role = ok[0]; UI.view = viewsDe(UI.role)[0][0]; }
  if (!viewsDe(UI.role).some(v => v[0] === UI.view)) UI.view = viewsDe(UI.role)[0][0];
  if (naUnidadeF()) UI.ubs = u.unidade;
  else if (!UNIDADES[UI.ubs] || (u.perfil === 'secretario' && UNIDADES[UI.ubs].ibge !== u.municipio)) UI.ubs = u.unidade && UNIDADES[u.unidade] && u.perfil !== 'secretario' ? u.unidade : Object.keys(UNIDADES).find(k => u.perfil !== 'secretario' || UNIDADES[k].ibge === u.municipio) || '';
  if (u.perfil === 'especialista') UI.esp = u.esp;
  else if (!ESPEC[UI.esp]) UI.esp = Object.keys(ESPEC)[0] || '';
  saveUI();
}
async function initStore() {
  clearTimeout(tentativa);
  try {
    const r = await api('GET', 'eu'); S.eu = r.usuario; S.exigir2fa = !!r.exigir2fa; S.integrado = !!r.integrado; lsSet('cpm-integrado', S.integrado); S.precisaLogin = false; S.semServidor = false; lsSet(LS_EU, S.eu);
    // modo integrado: sessões antigas do Portal da cidadã são encerradas (o Portal agora é o Meu SUS Digital)
    if (S.integrado && S.eu.perfil === 'cidada') { try { await api('POST', 'sair', {}); } catch (e) {} limparSessaoLocal(); lsDel(LS_EU); S.eu = null; S.precisaLogin = true; S.loginModo = 'paciente'; carregarPublico(); render(); return; }
    if (r.chaveCache) { guardarChave(r.chaveCache); await prepararChave(r.chaveCache); }
  } catch (e) {
    if (e.status === 401) { S.precisaLogin = true; S.eu = null; S.semServidor = false; modoPeloHash(); carregarPublico(); render(); return; }
    const euCache = lsGet(LS_EU, null);
    if (!euCache) { S.semServidor = true; render(); tentativa = setTimeout(initStore, 10000); return; }
    S.eu = euCache; S.semServidor = false;
  }
  if (S.eu.trocarSenha) { render(); return; }
  if (S.eu.perfil === 'cidada') return initPortal();
  try { await carregarConfig(); } catch (e) { if (e.status === 401) return; }
  aplicarPerfil(); carregarCanais(); carregarPendencias();
  const cache = await lerCache();
  if (cache && cache._dono === S.eu.id && !S.online) { COLS.forEach(c => { S.data[c] = (cache.data || {})[c] || {}; S.loaded[c] = true; }); S.sync = cache._sync || 0; aplicarSaida(); }
  try {
    await carregarEstado(); S.mode = 'servidor'; S.online = true; abrirEventos(); await enviarSaida();
  } catch (e) {
    if (e.status === 401) return;
    S.online = false; S.mode = 'servidor'; COLS.forEach(c => { S.loaded[c] = true; });
    tentativa = setTimeout(initStore, 10000);
  }
  render(); verificarFhir();
}
function modoPeloHash() {
  const h = location.hash;
  if (/^#equipe/.test(h)) S.loginModo = 'equipe';
  else if (/^#portal-(ativar|entrar|pedir|movel|saiba|ajuda|unidades)/.test(h)) S.loginModo = h.split('-')[1];
  else if (/^#portal/.test(h)) S.loginModo = 'paciente';
}
async function carregarPublico() { try { S.publico = await api('GET', 'publico'); lsSet('cpm-integrado', !!S.publico.integrado); } catch (e) { S.publico = S.publico || null; } S.pubTentou = true; scheduleRender(); }
async function verificarFhir() { try { S.fhir = await api('GET', 'fhir/status'); } catch (e) { S.fhir = null; } scheduleRender(); }
function limparSessaoLocal() {
  COLS.forEach(c => { S.data[c] = {}; S.loaded[c] = false; });
  S.lediPrev = {}; S.aud = null; S.usuarios = null; S.integ = null; S.usrMsg = null; S.portal = null; S.publico = null; S.salas = null; S.grav = null; S.cofre = null; S.canais = null; S.agenda = null; S.pend = null; carregarPublico();
  apagarCache(); S.sync = 0; lsDel(LS_CFG);
  UI.sel = {}; UI.draft = freshDraft(); UI.modal = null; saveUI();
}
async function aposEntrar(usuario) {
  if (S.eu && S.eu.id !== usuario.id) limparSessaoLocal();
  S.eu = usuario; S.precisaLogin = false; S.loginErro = ''; lsSet(LS_EU, S.eu); lsSet('cpm-modo', usuario.perfil === 'cidada' ? 'paciente' : 'equipe');
  COLS.forEach(c => { S.loaded[c] = false; });
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  await initStore();
}
async function entrar(login, senha, codigo) {
  S.loginErro = '';
  try { const r = await api('POST', 'entrar', { login, senha, codigo: codigo || undefined }); S.loginCodigo = null; await aposEntrar(r.usuario); }
  catch (e) {
    // Segundo fator: a senha conferiu; pede o código do aplicativo autenticador
    if (e.corpo && e.corpo.precisaCodigo) { S.loginCodigo = { login, senha }; S.loginErro = codigo ? msgErro(e) : ''; }
    else { S.loginCodigo = null; S.loginErro = msgErro(e); }
    render();
  }
}
async function sair() {
  if (minhas().length) { toast('Há alterações guardadas no aparelho ainda não enviadas. Conecte-se à rede antes de sair.'); return; }
  try { if (pushSuportado() && window.isSecureContext) { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); if (sub) { await api('POST', 'push/cancelar', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } } } catch (e) {}
  S.avisos = undefined;
  try { await api('POST', 'sair', {}); } catch (e) {}
  if (es) { es.close(); es = null; }
  const tt = document.getElementById('toast'); if (tt) tt.hidden = true;
  const eraCidada = S.eu && S.eu.perfil === 'cidada';
  limparSessaoLocal(); S.eu = null; S.online = false; S.precisaLogin = true; S.loginModo = eraCidada ? 'paciente' : 'equipe';
  lsDel(LS_EU);
  render();
}
async function trocarSenha(f) {
  const atual = f.elements.atual.value, nova = f.elements.nova.value, nova2 = f.elements.nova2.value;
  const min = S.eu.perfil === 'cidada' ? 6 : 8;
  S.senhaErro = '';
  if (nova.length < min) S.senhaErro = 'A nova senha precisa de pelo menos ' + min + ' caracteres.';
  else if (nova !== nova2) S.senhaErro = 'A confirmação não é igual à nova senha.';
  else if (nova === atual) S.senhaErro = 'A nova senha deve ser diferente da atual.';
  if (S.senhaErro) { render(); return; }
  try {
    await api('POST', 'eu/senha', { atual, nova });
    const era = S.eu.trocarSenha; S.eu.trocarSenha = false; lsSet(LS_EU, S.eu); UI.modal = null; toast('Senha trocada.');
    if (era) await initStore(); else render();
  } catch (e) { S.senhaErro = msgErro(e); render(); }
}
function guardar(op) {
  op.dono = S.eu && S.eu.id;
  saida = saida.filter(o => !(o.dono === op.dono && o.col === op.col && o.id === op.id)); saida.push(op); lsSet(LS_OUT, saida);
}
async function enviar(op) { return op.op === 'put' ? api('PUT', 'doc/' + op.col + '/' + op.id, op.body) : api('DELETE', 'doc/' + op.col + '/' + op.id); }
let enviando = false;
async function enviarSaida() {
  if (enviando || !minhas().length) return;
  enviando = true; let n = 0;
  try {
    for (const op of minhas()) {
      try { const r = await enviar(op); n++; if (r && r.doc) S.data[op.col] = Object.assign({}, S.data[op.col], { [op.id]: r.doc }); }
      catch (e) { if (!e.status) { S.online = false; break; } if (e.status === 401) break; toast('Uma alteração foi recusada pelo servidor: ' + e.message); }
      saida = saida.filter(o => o !== op); lsSet(LS_OUT, saida);
    }
  } finally { enviando = false; }
  if (n) toast(n + (n > 1 ? ' alterações guardadas no aparelho foram enviadas.' : ' alteração guardada no aparelho foi enviada.'));
  scheduleRender();
}
/** Grava no servidor. Sem conexão, guarda no aparelho e envia depois. Devolve o documento como o servidor gravou. */
async function put(col, id, obj, { exigirServidor = false } = {}) {
  if (!S.online) {
    if (exigirServidor) throw Object.assign(new Error('Sem conexão com o servidor.'), { status: 0 });
    S.data[col] = Object.assign({}, S.data[col], { [id]: obj }); salvarCache();
    guardar({ op: 'put', col, id, body: obj, at: now() }); return obj;
  }
  try {
    const r = await enviar({ op: 'put', col, id, body: obj });
    S.data[col] = Object.assign({}, S.data[col], { [id]: r.doc || obj }); salvarCache(); return r.doc || obj;
  } catch (e) {
    if (!e.status && !exigirServidor) { S.online = false; S.data[col] = Object.assign({}, S.data[col], { [id]: obj }); salvarCache(); guardar({ op: 'put', col, id, body: obj, at: now() }); toast('Sem conexão com o servidor. A alteração ficou guardada no aparelho.'); return obj; }
    throw e;
  }
}
const pendente = (col, id) => minhas().some(o => o.col === col && o.id === id);
const pacById = id => S.data.pacientes[id] ? Object.assign({ id }, S.data.pacientes[id]) : null;
const get = (col, id) => S.data[col][id] ? clone(S.data[col][id]) : null;
const all = col => Object.entries(S.data[col] || {}).map(([id, v]) => Object.assign({ id }, v));
window.addEventListener('online', () => { enviarSaida(); });
setInterval(() => { if (S.online && minhas().length) enviarSaida(); }, 15000);
const ready = () => COLS.every(c => S.loaded[c]);

/* Registro de acessos (LGPD): o servidor grava quem fez o quê; aqui só se informa a ação */
function logar(acao, pacId) { if (S.eu && S.online) api('POST', 'auditoria', { acao, pac: pacId || null }).catch(() => {}); }

/* ====================== Estado da interface ====================== */
function freshDraft() {
  return {
    novo: { pac: '', busca: '', linha: 'pn', motivo: '', risco: 'alto', vuln: [], anexos: [], consent: false, erros: {} },
    soap: {}, resp: {}, desf: {}, ag: {}, msg: {}, reg: { canal: 'telefone', desfecho: '', obs: '' },
    usr: { nome: '', login: '', perfil: 'enfermeira', unidade: '', cns: '', cbo: '', area: '', vinculo: '', linhas: [], telefone: '', senha: '' },
    un: { nome: '', municipio: '', ibge: '', cnes: '', ine: '', telefone: '' },
    pac: null, busca: '', portalMsg: '', pa: { s: '', d: '', sint: [] },
    ex: null, acao: null, sol: { un: '', nome: '', nasc: '', tel: '', assunto: 'preventivo', obs: '', horario: '', lgpd: false }, insc: {}, solDesf: {}
  };
}
const UI = Object.assign({ role: 'enfermeira', view: 'inicio', ubs: '', esp: '', sel: {}, draft: freshDraft(), modal: null, filtroLinha: '', filtroUn: '', portalAba: 'inicio', artigo: null }, lsGet(LS_UI, {}));
UI.draft = Object.assign(freshDraft(), UI.draft || {}); UI.modal = null;
const saveUI = () => { const { modal, ...rest } = UI; const draft = Object.assign({}, rest.draft); delete draft.integ; delete draft.usrEd; delete draft.sol; delete draft.insc; for (const k of Object.keys(draft)) if (/^rd[A-Z]/.test(k)) delete draft[k]; lsSet(LS_UI, Object.assign(rest, { draft })); };

function parseHash() {
  const h = (location.hash || '').replace('#', ''); if (!h || /^portal/.test(h)) return;
  const [r, v] = h.split('-');
  if (r === 'teleconsultas') { UI.view = 'teleconsultas'; UI.teleAba = v || 'agenda'; return; } if (ROLES[r]) { UI.role = r; UI.view = (S.eu ? viewsDe(r) : ROLES[r].views).some(x => x[0] === v) ? v : ROLES[r].views[0][0]; }
}
function go(role, view) {
  if (S.eu && !rolesPermitidos().includes(role)) return;
  UI.role = role; UI.view = view || viewsDe(role)[0][0]; saveUI();
  try { history.replaceState(null, '', '#' + UI.role + '-' + UI.view); } catch (e) {}
  render(); window.scrollTo(0, 0);
}
let toastT = null;
function toast(msg) { let el = document.getElementById('toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); } el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 4200); }

let pend = false;
function typing() { const a = document.activeElement; return a && a.closest && a.closest('#app') && a.matches('input:not([type=checkbox]):not([type=radio]),textarea,select'); }
function scheduleRender() { if (typing()) { pend = true; return; } render(); }
document.addEventListener('focusout', () => { setTimeout(() => { if (pend && !typing()) { pend = false; render(); } }, 60); });
const ico = (k, tam) => '<svg viewBox="0 0 24 24"' + (tam ? ' width="' + tam + '" height="' + tam + '"' : '') + ' fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[k] || '') + '</svg>';

/* ====================== Avisos no celular (Web Push) ====================== */
const pushSuportado = () => !window.__DEMO_ESTATICA && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const ehIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
const instaladoNaTela = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const regSW = () => Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(() => r(null), 4000))]);
function b64urlParaBytes(t) { const p = '='.repeat((4 - t.length % 4) % 4); const b = atob((t + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); }
async function estadoAvisos() { const r = await estadoAvisos0(); scheduleRender(); return r; }
async function estadoAvisos0() {
  if (!window.isSecureContext) return S.avisos = { estado: 'semhttps' };
  if (!pushSuportado()) return S.avisos = { estado: ehIOS() && !instaladoNaTela() ? 'ios' : 'semsuporte' };
  if (Notification.permission === 'denied') return S.avisos = { estado: 'negado' };
  S.avisos = { estado: 'verificando' };
  try { const reg = await regSW(); const sub = reg && await reg.pushManager.getSubscription(); const ch = await api('GET', 'push/chave'); S.avisos = { estado: sub && ch.ativo ? 'ativo' : 'inativo' }; }
  catch (e) { S.avisos = { estado: 'inativo' }; }
  return S.avisos;
}
async function ativarAvisos() {
  try {
    if (!window.isSecureContext || !pushSuportado()) { await estadoAvisos(); render(); return; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { S.avisos = { estado: perm === 'denied' ? 'negado' : 'inativo' }; render(); return; }
    const reg = await regSW(); if (!reg) throw Object.assign(new Error('O aplicativo ainda está sendo instalado neste aparelho. Recarregue a página e tente de novo.'), { status: 1 });
    const { chave } = await api('GET', 'push/chave');
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey) { const atual = new Uint8Array(sub.options.applicationServerKey); const nova = b64urlParaBytes(chave); if (atual.length !== nova.length || atual.some((x, i) => x !== nova[i])) { await sub.unsubscribe(); sub = null; } }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlParaBytes(chave) });
    await api('POST', 'push/assinar', sub.toJSON());
    S.avisos = { estado: 'ativo' }; toast('Avisos ativados neste aparelho.');
  } catch (e) { S.avisos = { estado: 'erro', txt: msgErro(e) }; }
  render();
}
async function desativarAvisos() {
  try { const reg = await regSW(); const sub = reg && await reg.pushManager.getSubscription(); if (sub) { await api('POST', 'push/cancelar', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } } catch (e) {}
  S.avisos = { estado: 'inativo' }; toast('Avisos desativados neste aparelho.'); render();
}
function blocoAvisos(cidada) {
  const a = S.avisos; if (!a) { estadoAvisos(); return ''; }
  if (a.estado === 'verificando') return '';
  const quem = cidada ? 'Receba no celular o aviso de mensagem da equipe, de consulta marcada e de resultado liberado. O aviso não mostra dados de saúde na tela bloqueada.' : 'Receba neste aparelho o aviso de mensagem das mulheres, pedido sigiloso e pressão alta da sua unidade.';
  const titulo = '<h2>' + ico('alertas', 18) + ' ' + (cidada ? 'Receber avisos no celular' : 'Avisos neste aparelho') + '</h2>';
  if (a.estado === 'ativo') return '<section class="card">' + titulo + '<p class="small"><span class="tag t-pec">Ativados</span> Este aparelho recebe os avisos.</p><div><button class="btn ghost sm" data-act="avisos-desativar">Desativar neste aparelho</button></div></section>';
  if (a.estado === 'semhttps') return cidada ? '' : '<section class="card">' + titulo + '<p class="small muted">Os avisos só funcionam pelo endereço com HTTPS (o endereço público). Pelo endereço da rede local, abra o sistema pelo link https.</p></section>';
  if (a.estado === 'ios') return '<section class="card">' + titulo + '<p class="small">' + quem + '</p><p class="small"><b>No iPhone:</b> toque em Compartilhar e depois em <b>Adicionar à Tela de Início</b>. Abra o Portal pelo ícone criado e volte aqui para ativar.</p></section>';
  if (a.estado === 'semsuporte') return cidada ? '' : '<section class="card">' + titulo + '<p class="small muted">Este navegador não recebe avisos. Use o Chrome, o Edge ou o Firefox.</p></section>';
  if (a.estado === 'negado') return '<section class="card">' + titulo + '<p class="small">Os avisos estão bloqueados neste navegador. Para liberar, toque no cadeado ao lado do endereço, em <b>Permissões</b>, e permita as notificações.</p></section>';
  return '<section class="card">' + titulo + '<p class="small">' + quem + '</p>' + (a.estado === 'erro' ? '<div class="banner warn small">' + esc(a.txt || 'Não foi possível ativar.') + '</div>' : '') + '<button class="btn primary block" style="min-height:48px" data-act="avisos-ativar">Ativar avisos</button></section>';
}

/* ====================== Identidade Platibanda ====================== */
// Rua de fachadas: platibandas escalonadas, em arco e em triângulo, nas cores do sertão
function rua(alt, num, classe) {
  const cores = ['#E77F9A', '#23409A', '#E9A72B', '#4FB39E', '#E77F9A', '#23409A', '#4FB39E', '#E9A72B'];
  const alturas = [0.72, 0.96, 0.62, 0.86, 0.68, 0.9, 0.6, 0.8];
  const H = alt || 72, n = num || 8, w = 400 / n;
  const formas = [
    (x, y) => `M${x} ${H}V${y + (H - y) * .38}h${w * .14}v${-(H - y) * .18}h${w * .18}v${-(H - y) * .2}h${w * .36}v${(H - y) * .2}h${w * .18}v${(H - y) * .18}h${w * .14}V${H}z`,
    (x, y) => `M${x} ${H}V${y + (H - y) * .3}h${w * .2}Q${x + w / 2} ${y - (H - y) * .08} ${x + w * .8} ${y + (H - y) * .3}H${x + w}V${H}z`,
    (x, y) => `M${x} ${H}V${y + (H - y) * .35}L${x + w / 2} ${y}L${x + w} ${y + (H - y) * .35}V${H}z`];
  let d = '';
  for (let k = 0; k < n; k++) { const x = k * w, y = H - H * alturas[(k * 5 + Math.floor(k / 8)) % 8]; d += `<path d="${formas[k % 3](x, y)}" fill="${cores[(k + Math.floor(k / 8) * 3) % 8]}"/><path d="M${x + w * .38} ${H}v${-H * .18}a${w * .12} ${w * .12} 0 0 1 ${w * .24} 0V${H}z" fill="rgba(0,0,0,.18)"/>`; }
  return `<svg class="rua${classe ? ' ' + classe : ''}" viewBox="0 0 400 ${H}" preserveAspectRatio="none" style="height:${H}px" aria-hidden="true">${d}</svg>`;
}
// Letra maior (preferência deste aparelho)
function aplicarLetra() { let v = null; try { v = localStorage.getItem('cpm-letra'); } catch (e) {} if (v === 'grande') document.documentElement.dataset.letra = 'grande'; else delete document.documentElement.dataset.letra; }
function alternarLetra() { const g = document.documentElement.dataset.letra === 'grande'; try { localStorage.setItem('cpm-letra', g ? 'normal' : 'grande'); } catch (e) {} aplicarLetra(); render(); }
const botaoTema = (classe) => window.TEMA ? TEMA.botao(classe || 'tema') : '';
const botaoLetra = () => '<button class="letra" data-act="letra" aria-pressed="' + (document.documentElement.dataset.letra === 'grande') + '" aria-label="Letra maior">A+</button>';
aplicarLetra();

/* ====================== Ouvir: leitura em voz alta e mensagens de voz ====================== */
const podeFalar = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let falando = null;
// Voz do aparelho (reserva quando não há gravação): prefere voz feminina, natural, em português do Brasil.
const VOZ_FEMININA = /francisca|thalita|leila|yara|luciana|vit[oó]ria|fernanda|raquel|helo[ií]sa|joana|camila|maria|female|feminin|mulher|google portugu[eê]s do brasil/i;
const VOZ_MASCULINA = /ant[oô]nio|daniel|donato|f[aá]bio|j[uú]lio|humberto|val[eé]rio|nicolau|felipe|ricardo|male\b|masculin/i;
const VOZ_NATURAL = /natural|online|neural|premium|enhanced|aprimorad|wavenet|studio/i;
function vozPreferida() {
  const vs = podeFalar() ? speechSynthesis.getVoices() : [];
  const nota = v => (/^pt[-_]BR/i.test(v.lang) ? 100 : /^pt/i.test(v.lang) ? 40 : -999) + (VOZ_FEMININA.test(v.name) ? 50 : 0) - (VOZ_MASCULINA.test(v.name) ? 80 : 0) + (VOZ_NATURAL.test(v.name) ? 30 : 0) + (v.localService ? 0 : 5);
  return vs.slice().sort((x, y) => nota(y) - nota(x)).find(v => nota(v) > 0) || null;
}
if (podeFalar() && speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', () => {});
// Frases curtas, uma de cada vez: pausas naturais entre elas e sem o corte que alguns navegadores fazem em textos longos.
const frasesParaFala = txt => String(txt || '').replace(/\s*\(\d{2,3}\/\d{2,3}\)/g, '').replace(/([.!?:;])\s*\./g, '$1').split(/(?<=[.!?:;])\s+/).map(f => f.trim()).filter(Boolean);
function falar(txt, chave) {
  if (!podeFalar()) return;
  speechSynthesis.cancel();
  if (falando === chave) { falando = null; render(); return; }
  const voz = vozPreferida(); const frases = frasesParaFala(txt);
  falando = chave;
  frases.forEach((f, i) => {
    const u = new SpeechSynthesisUtterance(f);
    u.lang = 'pt-BR'; u.rate = 0.96; u.pitch = voz && VOZ_FEMININA.test(voz.name) ? 1.0 : 1.15;
    if (voz) u.voice = voz;
    if (i === frases.length - 1) u.onend = () => { if (falando === chave) { falando = null; scheduleRender(); } };
    u.onerror = () => { if (falando === chave) { falando = null; scheduleRender(); } };
    speechSynthesis.speak(u);
  });
  render();
}
// Impressão digital do texto (FNV-1a 32 bits): a gravação só vale para o texto exato que foi gravado.
function impressaoTexto(t) { let h = 0x811c9dc5; t = String(t || ''); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }
const botaoOuvir = (txt, chave, rotulo) => podeFalar() ? '<button type="button" class="ouvir" data-act="falar" data-k="' + esc(chave) + '" data-txt="' + esc(txt) + '" aria-pressed="' + (falando === chave) + '">' + (falando === chave ? '■ Parar' : '▶ ' + (rotulo || 'Ouvir')) + '</button>' : '';
// Uma mensagem de voz por vez
let tocador = null, tocandoId = null;
function tocar(src, id) {
  if (tocador) { tocador.pause(); tocador = null; }
  if (tocandoId === id) { tocandoId = null; render(); return; }
  tocador = new Audio(src); tocandoId = id;
  tocador.onended = tocador.onerror = () => { tocandoId = null; tocador = null; scheduleRender(); };
  tocador.play().catch(() => { tocandoId = null; toast('Não foi possível tocar o áudio neste aparelho.'); render(); });
  render();
}
const ONDA = [8, 15, 22, 12, 18, 9, 20, 14, 6, 17, 11, 21, 8, 15, 10, 19, 7, 13];
const fmtDur = s => Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
function vozHtml(src, id, dur) {
  const on = tocandoId === id;
  return '<div class="voz"><button type="button" class="play" data-act="tocar" data-src="' + esc(src) + '" data-id="' + esc(id) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Parar' : 'Ouvir mensagem de voz') + '">' + (on ? '<svg width="14" height="14" viewBox="0 0 14 14"><rect x="2" y="2" width="10" height="10" fill="#fff"/></svg>' : '<svg width="16" height="16" viewBox="0 0 14 14"><path d="M3 1l10 6-10 6z" fill="#fff"/></svg>') + '</button><span class="onda" aria-hidden="true">' + ONDA.map(h => '<i style="height:' + h + 'px"></i>').join('') + '</span><span class="dur">' + fmtDur(dur || 1) + '</span></div>';
}
// Gravação de mensagem de voz (toque para começar, toque para enviar)
const podeGravar = () => !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
let grav = null;
async function iniciarGravacao(destino) {
  if (!podeGravar()) { toast('Para gravar áudio, abra o sistema pelo endereço com https.'); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const tipo = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo, audioBitsPerSecond: 24000 } : undefined);
    grav = { rec, stream, partes: [], inicio: Date.now(), destino, cancelado: false };
    rec.ondataavailable = e => { if (e.data && e.data.size) grav.partes.push(e.data); };
    rec.onstop = enviarGravacao;
    rec.start(500);
    grav.timer = setInterval(() => { const el = document.getElementById('gravtempo'); if (el && grav) el.textContent = fmtDur((Date.now() - grav.inicio) / 1000); if (grav && Date.now() - grav.inicio > 180000) pararGravacao(false); }, 500);
    render();
  } catch (e) { grav = null; toast('Sem permissão para usar o microfone. Libere o microfone nas configurações do navegador.'); render(); }
}
function pararGravacao(cancelar) { if (!grav) return; grav.cancelado = !!cancelar; clearInterval(grav.timer); try { grav.rec.stop(); } catch (e) {} grav.stream.getTracks().forEach(t => t.stop()); }
async function enviarGravacao() {
  const g = grav; grav = null; render();
  if (!g || g.cancelado) return;
  const dur = Math.round((Date.now() - g.inicio) / 1000);
  if (dur < 1 || !g.partes.length) { toast('Áudio muito curto.'); return; }
  const tipo = (g.rec.mimeType || g.partes[0].type || 'audio/webm').split(';')[0];
  const blob = new Blob(g.partes, { type: tipo });
  const caminho = g.destino === 'portal' ? 'portal/audio' : 'contato/' + encodeURIComponent(g.destino) + '/audio';
  try {
    const r = await fetch('api/' + caminho + '?dur=' + dur, { method: 'POST', headers: { 'X-Cliente': CLIENTE, 'Content-Type': tipo }, body: blob });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.erro || 'Erro ' + r.status); }
    toast('Mensagem de voz enviada.');
    if (g.destino === 'portal' && typeof carregarPortal === 'function') { await carregarPortal(); render(); }
  } catch (e) { toast('Não foi possível enviar o áudio: ' + e.message); }
}
const gravandoPara = d => grav && grav.destino === d;

// Faixa superior (telefones de emergência e atalho), rua de fachadas e cabeçalho do Portal
// v1.19: Guia de navegação (nova aba) e botão que liga/desliga as dicas ao passar o cursor (js/guia.js)
const linksGuia = () => '<a href="guia.html" target="_blank" rel="noopener" class="util-guia">Guia</a>' + (window.TOUR_CONECTA ? TOUR_CONECTA.botao('util-guia') : '') + (window.GUIA_CONECTA ? GUIA_CONECTA.botaoDicas('dicas-bt util-guia so-largo') : '');
function faixaTopo(direita) {
  return '<div class="util"><div class="util-in"><span class="util-tel"><a href="tel:192">SAMU <b>192</b></a><a href="tel:180"><span class="so-largo">Central da </span>Mulher <b>180</b></a></span><span class="util-dir">' + linksGuia() + (direita || '') + '</span></div></div>'
    + rua(52, 8, 'rua-m') + rua(60, 18, 'rua-d');
}
