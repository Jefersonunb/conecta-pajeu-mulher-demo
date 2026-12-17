// Rede de proteção, cidadania e participação social (v1.15).
//  1. Rede de direitos: catálogo público de serviços (CRAS, CREAS, delegacias, Ministério Público, Defensoria,
//     Judiciário, Conselho Tutelar, canais nacionais) e o guia "qual porta procurar". A gestão completa telefones.
//  2. Encaminhamento intersetorial: a equipe de saúde encaminha a mulher ao CRAS ou ao CREAS só com o consentimento
//     dela. O serviço recebe o mínimo (motivo e contato seguro), nunca o prontuário, e devolve a contrarreferência.
//     A mulher vê e pode revogar no Portal; ao revogar, o contato some do registro do serviço.
//  3. Comunicação à autoridade policial (Lei 10.778/2003, art. 1º, § 4º, incluído pela Lei 13.931/2019): registro,
//     prazo de 24 horas e ofício. Sem identificação nominal, salvo exceção do art. 3º (risco, a juízo da autoridade
//     sanitária, com conhecimento prévio da mulher). A polícia não tem conta no sistema.
//  4. Ministério Público e controle social: relatório agregado da rede, sem nomes e com números pequenos suprimidos.
//  5. Participação social: consultas públicas, avaliação dos serviços, propostas com devolutiva e agenda dos conselhos.
//     Nada escrito pela população é publicado sem moderação, e dados pessoais são retirados ao gravar.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const TIPOS_SERVICO = {
  emergencia:   { nome: 'Emergência', oque: 'Polícia, SAMU e linhas de 24 horas.' },
  cras:         { nome: 'CRAS', longo: 'Centro de Referência de Assistência Social', oque: 'CadÚnico, Bolsa Família, BPC, benefícios eventuais, acompanhamento das famílias e grupos de convivência.' },
  creas:        { nome: 'CREAS', longo: 'Centro de Referência Especializado de Assistência Social', oque: 'Acompanhamento de mulheres, crianças, pessoas idosas e com deficiência que tiveram direitos violados, inclusive violência.' },
  deam:         { nome: 'Delegacia da Mulher', oque: 'Registro de ocorrência e pedido de medida protetiva, com equipe especializada.' },
  delegacia:    { nome: 'Delegacia de Polícia', oque: 'Registro de ocorrência e pedido de medida protetiva.' },
  defensoria:   { nome: 'Defensoria Pública', oque: 'Advogada ou advogado de graça: medida protetiva, pensão, guarda, divórcio e outros direitos.' },
  mp:           { nome: 'Ministério Público', oque: 'Defende os direitos da população e cobra o funcionamento dos serviços públicos; também pede medida protetiva.' },
  judiciario:   { nome: 'Justiça', oque: 'Decide medidas protetivas e processos. Fora do expediente, há plantão judiciário.' },
  conselho_tutelar: { nome: 'Conselho Tutelar', oque: 'Proteção de crianças e adolescentes com direitos ameaçados ou violados.' },
  ouvidoria:    { nome: 'Ouvidoria', oque: 'Reclamações, denúncias e sugestões sobre os serviços públicos.' },
  linha:        { nome: 'Canal nacional', oque: 'Atendimento por telefone ou WhatsApp.' }
};
// Quem pode receber encaminhamento com dados dentro do sistema (tem equipe com conta). Os outros: orientação.
export const RECEBE_ENCAMINHAMENTO = new Set(['cras', 'creas']);
export const CATEGORIAS = {
  violencia: 'Violência doméstica ou familiar',
  protecao_social: 'Vulnerabilidade social (renda, alimentação, moradia)',
  beneficios: 'CadÚnico, Bolsa Família ou BPC',
  crianca: 'Criança ou adolescente com direitos ameaçados',
  cuidado: 'Pessoa idosa ou com deficiência, ou cuidadora sobrecarregada',
  outro: 'Outro motivo'
};
export const STATUS_ENC = {
  enviado: 'Enviado, aguardando o serviço', orientado: 'Orientada a procurar o serviço', recebido: 'Recebido pelo serviço',
  acompanhamento: 'Em acompanhamento', concluido: 'Concluído', nao_localizada: 'Não foi possível contato',
  recusado: 'A mulher não quis o atendimento', revogado: 'Autorização retirada pela mulher', cancelado: 'Cancelado pela unidade'
};
const FINAIS = new Set(['concluido', 'nao_localizada', 'recusado', 'revogado', 'cancelado']);
export const TIPOS_VIOLENCIA = { fisica: 'Física', psicologica: 'Psicológica', sexual: 'Sexual', patrimonial: 'Patrimonial', moral: 'Moral', outra: 'Outra' };
export const TEMAS_PROPOSTA = { saude: 'Saúde da mulher', assistencia: 'Assistência social', seguranca: 'Segurança e violência', educacao: 'Educação e trabalho', territorio: 'Território, água e clima', outro: 'Outro tema' };
export const PRAZO_COMUNICACAO_MS = 24 * 3600e3;
export const PRAZO_RECEBIMENTO_MS = 7 * 24 * 3600e3;
const MUN_TABIRA = '2614600', MUN_SOLIDAO = '2614402';

// Canais e serviços regionais conferidos em 30/11/2026 (fonte de cada um no campo "fonte").
// "conferir: true" = falta confirmar endereço ou telefone com o serviço; a gestão completa em Rede > Serviços.
const REGIONAIS = [
  { id: 'linha-190', tipo: 'emergencia', nome: 'Polícia Militar: 190', tel: '190', horario: '24 horas', obs: 'Em perigo agora.' },
  { id: 'linha-192', tipo: 'emergencia', nome: 'SAMU: 192', tel: '192', horario: '24 horas', obs: 'Emergência de saúde.' },
  { id: 'linha-180', tipo: 'linha', nome: 'Central de Atendimento à Mulher: Ligue 180', tel: '180', whatsapp: '(61) 9610-0180', horario: '24 horas', obs: 'Orientação, denúncia e endereços da rede. Gratuito e sem precisar dizer o nome.', site: 'https://www.gov.br/pt-br/servicos/denunciar-e-buscar-ajuda-a-vitimas-de-violencia-contra-mulheres', fonte: 'https://www.gov.br/pt-br/servicos/denunciar-e-buscar-ajuda-a-vitimas-de-violencia-contra-mulheres' },
  { id: 'linha-100', tipo: 'linha', nome: 'Disque Direitos Humanos: 100', tel: '100', whatsapp: '(61) 99611-0100', horario: '24 horas, todos os dias', obs: 'Violações contra crianças e adolescentes, pessoas idosas, pessoas com deficiência e outros grupos.', site: 'https://www.gov.br/mdh/pt-br/servicos/denunciar-violacao-de-direitos-humanos-disque-100', fonte: 'https://www.gov.br/mdh/pt-br/servicos/denunciar-violacao-de-direitos-humanos-disque-100' },
  { id: 'linha-121', tipo: 'linha', nome: 'Disque Social: 121', tel: '121', horario: 'Segunda a sexta, das 7h às 19h', obs: 'Bolsa Família, CadÚnico e programas sociais.', site: 'https://www.gov.br/mds/pt-br/canais_atendimento/disque-social-121', fonte: 'https://www.gov.br/mds/pt-br/canais_atendimento/disque-social-121' },
  { id: 'linha-136', tipo: 'ouvidoria', nome: 'Ouvidoria do SUS: 136', tel: '136', obs: 'Reclamações, denúncias, sugestões e elogios sobre o SUS.', site: 'https://www.gov.br/saude' },
  { id: 'deam-afogados', tipo: 'deam', nome: '13ª Delegacia de Polícia da Mulher', mun: '2600104', abrange: 'Pajeú', end: 'Rua Valdevino J. Praxedes, s/n, Manoela Valadares, Afogados da Ingazeira', tel: '(87) 3838-8713 / (87) 3838-8782', horario: 'Horário administrativo. Fora dele: delegacia de plantão ou 190.', fonte: 'https://www.folhape.com.br/noticia/amp/477534/gov-pe-entrega-requalificacao-1a-delegacia-mulher-lanca-programa-197/' },
  { id: 'delegacia-tabira', tipo: 'delegacia', nome: 'Delegacia de Polícia Civil de Tabira', mun: MUN_TABIRA, conferir: true, obs: 'Confirme endereço e horário com a prefeitura. Em perigo agora: 190.' },
  { id: 'defensoria-afogados', tipo: 'defensoria', nome: 'Defensoria Pública de Pernambuco: Núcleo de Afogados da Ingazeira', mun: '2600104', abrange: 'Pajeú', end: 'Rua Padre Luiz Gonzaga de Campos Góes, 579, Manoela Valadares, Afogados da Ingazeira', email: 'afogadosdaingazeira@defensoria.pe.gov.br', conferir: true, fonte: 'https://smargiassi.com.br/pe/afogados-da-ingazeira/' },
  { id: 'mppe-tabira', tipo: 'mp', nome: 'Promotoria de Justiça de Tabira (MPPE)', mun: MUN_TABIRA, abrange: 'Tabira e Solidão', conferir: true, obs: 'Faz parte da 3ª Circunscrição Ministerial, com sede em Afogados da Ingazeira.', fonte: 'https://cj.estrategia.com/portal/wp-content/uploads/2025/10/20201857/pepromotorconvocacao1.pdf' },
  { id: 'ouvidoria-mppe', tipo: 'ouvidoria', nome: 'Ouvidoria do Ministério Público de Pernambuco', tel: '127 (Disque MP)', whatsapp: '(81) 99679-0221', site: 'https://www.mppe.mp.br', obs: 'Denúncias, reclamações e falhas na rede de serviços.', fonte: 'https://transparencia.mppe.mp.br/documents/d/transparencia-mppe/pesquisa-satisfacao-cidadao-2022' },
  { id: 'forum-tabira', tipo: 'judiciario', nome: 'Fórum da Comarca de Tabira (TJPE)', mun: MUN_TABIRA, abrange: 'Tabira e Solidão (termo judiciário)', conferir: true, obs: 'Fora do expediente, o plantão judiciário da região fica em Afogados da Ingazeira.', fonte: 'https://portal.tjpe.jus.br/web/corregedoria/leiloes-judiciais/leiloes/13-circunscricao' },
  { id: 'casa-justica-tabira', tipo: 'judiciario', nome: 'Casa de Justiça e Cidadania de Tabira (TJPE)', mun: MUN_TABIRA, horario: 'Segunda a sexta, das 8h às 14h', conferir: true, obs: 'Orientação e conciliação, de graça.', fonte: 'https://portal.tjpe.jus.br/web/conciliar/casa-de-justica' },
  { id: 'ct-tabira', tipo: 'conselho_tutelar', nome: 'Conselho Tutelar de Tabira', mun: MUN_TABIRA, conferir: true },
  { id: 'ct-solidao', tipo: 'conselho_tutelar', nome: 'Conselho Tutelar de Solidão', mun: MUN_SOLIDAO, conferir: true }
];
// Guia "qual porta procurar": situação → tipos de serviço, na ordem
export const PORTAS = [
  { id: 'perigo', titulo: 'Estou em perigo agora', tipos: ['emergencia', 'linha'], texto: 'Ligue 190. Se houver ferimento, ligue 192. O 180 orienta 24 horas, de graça.' },
  { id: 'violencia', titulo: 'Sofri violência e quero proteção', tipos: ['deam', 'delegacia', 'defensoria', 'creas', 'mp'], texto: 'Você pode pedir medida protetiva na delegacia, na Defensoria ou no Ministério Público, mesmo sem boletim de ocorrência. O CREAS acompanha você e sua família. A unidade de saúde atende os ferimentos e, em violência sexual, o atendimento deve ser em até 72 horas.' },
  { id: 'beneficios', titulo: 'Preciso de CadÚnico, Bolsa Família, BPC ou ajuda com renda', tipos: ['cras', 'linha'], texto: 'O CRAS da sua cidade faz o cadastro e a atualização, sempre de graça.' },
  { id: 'crianca', titulo: 'Uma criança ou adolescente está em risco', tipos: ['conselho_tutelar', 'creas', 'linha'], texto: 'Procure o Conselho Tutelar ou ligue 100. Em perigo agora: 190.' },
  { id: 'idosa', titulo: 'Uma pessoa idosa ou com deficiência sofre maus-tratos', tipos: ['creas', 'linha', 'mp'], texto: 'O CREAS acompanha a família. O Disque 100 recebe denúncias 24 horas.' },
  { id: 'advogado', titulo: 'Preciso de advogado e não posso pagar', tipos: ['defensoria', 'judiciario'], texto: 'A Defensoria Pública atende de graça: pensão, guarda, divórcio, medida protetiva e outros direitos.' },
  { id: 'falha', titulo: 'Um serviço público falhou ou não me atendeu', tipos: ['ouvidoria', 'mp'], texto: 'Registre na ouvidoria. A Promotoria de Justiça cobra o funcionamento dos serviços.' }
];

// Serviços de assistência social dos 17 municípios (Censo SUAS, na base da Sala de Cooperação Social)
function servicosSuas(arqTerritorio) {
  let D; try { D = JSON.parse(fs.readFileSync(arqTerritorio, 'utf8')); } catch { return []; }
  const nomeMun = Object.fromEntries((D.municipios || []).map(m => [String(m.codigo), m.nome]));
  const out = [], vistos = new Map();
  for (const e of D.equipamentos || []) {
    if (e.cat !== 'assistencia') continue;
    const tipo = (e.ofertas || []).includes('CREAS') ? 'creas' : 'cras';
    const mun = String(e.mun);
    const base = tipo + '-' + mun; const n = (vistos.get(base) || 0) + 1; vistos.set(base, n);
    const titulo = (e.nome || '').replace(/\s+/g, ' ').replace(/\s*-\s*$/, '').trim();
    const rua = String(e.end || '').replace(/\s+/g, ' ').trim();
    out.push({ id: base + '-' + n, tipo, nome: titulo.toUpperCase() === titulo ? titulo.toLowerCase().replace(/(^|\s|-)([a-zà-ú])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E)\b/g, w => w.toLowerCase()).replace(/\bCras\b/g, 'CRAS').replace(/\bCreas\b/g, 'CREAS') : titulo,
      mun, end: rua ? rua.replace(/(^|\s)([A-ZÀ-Ú]{2,})/g, (m, a, b) => a + b.charAt(0) + b.slice(1).toLowerCase()) + ', ' + (nomeMun[mun] || '') : '', lat: e.y, lon: e.x, conferir: true, fonte: 'Censo SUAS (base da Sala de Cooperação Social do Pajeú)' });
  }
  return out;
}

const limparTexto = (t, max) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, max);
// Retira e-mail, CPF e números de telefone de textos que a população escreve
export function semDadosPessoais(t) {
  return String(t || '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[contato removido]')
    .replace(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g, '[documento removido]')
    .replace(/(\(?\d{2}\)?\s?)?9?\d{4}[-\s]?\d{4}/g, '[telefone removido]');
}
const supr = n => (n > 0 && n < 5 ? '<5' : n); // supressão de números pequenos em relatórios para fora da saúde

export function criarRede(ctx) {
  const { db, json, lerCorpo, auditar, auth, doc, unidade, podeAcessarPaciente, notificar, limitado, PERFIS_INFO, arqTerritorio } = ctx;
  db.exec(`
    CREATE TABLE IF NOT EXISTS rede_servicos (id TEXT PRIMARY KEY, corpo TEXT NOT NULL, atualizado INTEGER NOT NULL, por TEXT);
    CREATE TABLE IF NOT EXISTS rede_encaminhamentos (id TEXT PRIMARY KEY, paciente TEXT NOT NULL, servico TEXT NOT NULL, un TEXT, status TEXT NOT NULL, criado INTEGER NOT NULL, atualizado INTEGER NOT NULL, corpo TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS rede_enc_servico ON rede_encaminhamentos (servico);
    CREATE INDEX IF NOT EXISTS rede_enc_pac ON rede_encaminhamentos (paciente);
    CREATE TABLE IF NOT EXISTS rede_comunicacoes (id TEXT PRIMARY KEY, paciente TEXT NOT NULL, un TEXT, status TEXT NOT NULL, criado INTEGER NOT NULL, prazo INTEGER NOT NULL, corpo TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS part_consultas (id TEXT PRIMARY KEY, corpo TEXT NOT NULL, criado INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS part_votos (consulta TEXT NOT NULL, opcao INTEGER NOT NULL, texto TEXT, municipio TEXT, at INTEGER NOT NULL, origem TEXT NOT NULL, PRIMARY KEY (consulta, origem));
    CREATE TABLE IF NOT EXISTS part_manifestacoes (id TEXT PRIMARY KEY, tipo TEXT NOT NULL, status TEXT NOT NULL, at INTEGER NOT NULL, corpo TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS part_agenda (id TEXT PRIMARY KEY, corpo TEXT NOT NULL, quando INTEGER NOT NULL);
  `);
  const st = {
    svAll: db.prepare('SELECT * FROM rede_servicos'), svSet: db.prepare('INSERT INTO rede_servicos (id, corpo, atualizado, por) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET corpo = excluded.corpo, atualizado = excluded.atualizado, por = excluded.por'),
    encIns: db.prepare('INSERT INTO rede_encaminhamentos (id, paciente, servico, un, status, criado, atualizado, corpo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    encUpd: db.prepare('UPDATE rede_encaminhamentos SET status = ?, atualizado = ?, corpo = ? WHERE id = ?'),
    encGet: db.prepare('SELECT * FROM rede_encaminhamentos WHERE id = ?'),
    encPac: db.prepare('SELECT * FROM rede_encaminhamentos WHERE paciente = ? ORDER BY criado DESC'),
    encSv: db.prepare('SELECT * FROM rede_encaminhamentos WHERE servico = ? ORDER BY criado DESC LIMIT 500'),
    encAll: db.prepare('SELECT * FROM rede_encaminhamentos ORDER BY criado DESC LIMIT 2000'),
    comIns: db.prepare('INSERT INTO rede_comunicacoes (id, paciente, un, status, criado, prazo, corpo) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    comUpd: db.prepare('UPDATE rede_comunicacoes SET status = ?, corpo = ? WHERE id = ?'),
    comGet: db.prepare('SELECT * FROM rede_comunicacoes WHERE id = ?'),
    comAll: db.prepare('SELECT * FROM rede_comunicacoes ORDER BY criado DESC LIMIT 2000'),
    csAll: db.prepare('SELECT * FROM part_consultas ORDER BY criado DESC'), csGet: db.prepare('SELECT * FROM part_consultas WHERE id = ?'),
    csSet: db.prepare('INSERT INTO part_consultas (id, corpo, criado) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET corpo = excluded.corpo'),
    voto: db.prepare('INSERT OR IGNORE INTO part_votos (consulta, opcao, texto, municipio, at, origem) VALUES (?, ?, ?, ?, ?, ?)'),
    votos: db.prepare('SELECT opcao, COUNT(*) AS n FROM part_votos WHERE consulta = ? GROUP BY opcao'),
    votosTexto: db.prepare("SELECT texto, municipio, at FROM part_votos WHERE consulta = ? AND texto IS NOT NULL AND texto != '' ORDER BY at DESC LIMIT 300"),
    mfIns: db.prepare('INSERT INTO part_manifestacoes (id, tipo, status, at, corpo) VALUES (?, ?, ?, ?, ?)'),
    mfUpd: db.prepare('UPDATE part_manifestacoes SET status = ?, corpo = ? WHERE id = ?'),
    mfGet: db.prepare('SELECT * FROM part_manifestacoes WHERE id = ?'),
    mfAll: db.prepare('SELECT * FROM part_manifestacoes ORDER BY at DESC LIMIT 1000'),
    agAll: db.prepare('SELECT * FROM part_agenda ORDER BY quando'), agSet: db.prepare('INSERT INTO part_agenda (id, corpo, quando) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET corpo = excluded.corpo, quando = excluded.quando'),
    agDel: db.prepare('DELETE FROM part_agenda WHERE id = ?')
  };
  const id = p => p + crypto.randomBytes(6).toString('hex');
  // v1.18: encaminhamentos e comunicações ficam cifrados no banco quando há CHAVE_DADOS (ctx.cofreDados)
  const cz = ctx.cofreDados || { cifrar: x => x, decifrar: x => x };
  const ler = r => r && { ...JSON.parse(cz.decifrar(r.corpo)), id: r.id };

  /* ----- catálogo de serviços (padrão + ajustes da gestão) ----- */
  const PADRAO = [...REGIONAIS, ...servicosSuas(arqTerritorio)];
  function servicos(incluirInativos = false) {
    const aj = new Map(st.svAll.all().map(r => [r.id, { ...JSON.parse(r.corpo), atualizadoEm: r.atualizado, atualizadoPor: r.por }]));
    const lista = PADRAO.map(s => aj.has(s.id) ? { ...s, ...aj.get(s.id), id: s.id, padrao: true } : { ...s, padrao: true });
    for (const [k, v] of aj) if (!PADRAO.some(s => s.id === k)) lista.push({ ...v, id: k });
    return lista.filter(s => incluirInativos || s.ativo !== false);
  }
  const servico = sid => servicos(true).find(s => s.id === sid) || null;
  const publicoSv = s => { const { atualizadoPor, ...r } = s; return r; };

  /* ----- quem é quem ----- */
  const ehAssist = u => !!u && u.perfil === 'assistencia';
  const ehGestor = u => !!u && ['admin', 'gestao', 'secretario'].includes(u.perfil);
  const gestorDoMun = (u, mun) => !!u && (['admin', 'gestao'].includes(u.perfil) || (u.perfil === 'secretario' && (!mun || u.municipio === String(mun))));
  const ehClin = u => !!u && !!(PERFIS_INFO[u.perfil] || {}).clinico;
  const podeEncaminhar = u => !!u && !ehAssist(u) && !['regulacao', 'especialista', 'ace', 'cidada'].includes(u.perfil);
  const munDaUn = un => (unidade(un) || {}).ibge || null;
  const equipeDoServico = sid => auth.listarEquipe().filter(x => x.ativo && x.perfil === 'assistencia' && x.area === sid).map(x => x.id);

  // Visão do encaminhamento para cada lado (minimização: cada um vê só o que precisa)
  function encPara(u, r) {
    const e = ler(r); const sv = servico(e.servico) || { nome: e.servicoNome || 'Serviço' };
    const base = { id: e.id, status: r.status, statusNome: STATUS_ENC[r.status], criado: r.criado, atualizado: r.atualizado, servico: e.servico, servicoNome: sv.nome, servicoTipo: sv.tipo, categoria: e.categoria, categoriaNome: CATEGORIAS[e.categoria], modo: e.modo, historico: e.historico || [], contrarreferencia: e.contrarreferencia || '' };
    if (u.perfil === 'cidada') {
      // no Portal, motivo de violência aparece com nome neutro (o aparelho pode não ser só dela)
      return { ...base, categoriaNome: e.categoria === 'violencia' ? 'Atendimento especializado' : base.categoriaNome, compartilhado: e.compartilhar || {}, podeRevogar: e.modo === 'enviado' && !FINAIS.has(r.status), contrarreferencia: undefined, historico: undefined };
    }
    const un = unidade(r.un) || {};
    if (ehAssist(u)) return { ...base, origem: { unidade: un.nome || '', municipio: un.municipio || '', telefone: un.telefone || '' }, motivo: e.motivo, contato: e.contato || null, prazo: r.criado + PRAZO_RECEBIMENTO_MS };
    const p = doc('pacientes', r.paciente) || {};
    return { ...base, pac: r.paciente, pacNome: p.nome || '', un: r.un, unNome: un.nome || '', motivo: e.motivo, contato: e.contato || null, compartilhar: e.compartilhar || {}, consentimento: e.consentimento, por: e.porNome };
  }
  function comPara(r) { const c = ler(r); const p = doc('pacientes', r.paciente) || {}; const un = unidade(r.un) || {}; return { ...c, status: r.status, criado: r.criado, prazo: r.prazo, pac: r.paciente, pacNome: p.nome || '', un: r.un, unNome: un.nome || '', municipio: un.municipio || '', atrasada: r.status === 'pendente' && Date.now() > r.prazo }; }
  const comNoEscopo = (u, r) => ['admin', 'gestao'].includes(u.perfil) || podeAcessarPaciente(u, r.paciente);

  function registrar(e, quem, txt) { e.historico = (e.historico || []).concat({ at: Date.now(), quem, txt }).slice(-50); }

  /* ----- relatório agregado da rede (Ministério Público, conselhos, gestão) ----- */
  function relatorio(u, munFiltro) {
    const mun = u.perfil === 'secretario' ? u.municipio : (munFiltro || null);
    const svs = servicos(true); const svMap = new Map(svs.map(s => [s.id, s]));
    const encs = st.encAll.all().filter(r => !mun || munDaUn(r.un) === mun);
    const porTipo = {}, porCat = {}, porStatus = {}; const tempos = []; let parados = 0;
    for (const r of encs) {
      const e = ler(r); const sv = svMap.get(r.servico) || {};
      const k = sv.tipo || 'outro'; porTipo[k] = (porTipo[k] || 0) + 1;
      porCat[e.categoria] = (porCat[e.categoria] || 0) + 1; porStatus[r.status] = (porStatus[r.status] || 0) + 1;
      const rec = (e.historico || []).find(h => /^Recebido/.test(h.txt)); if (rec) tempos.push((rec.at - r.criado) / 864e5);
      if (r.status === 'enviado' && Date.now() - r.criado > PRAZO_RECEBIMENTO_MS) parados++;
    }
    tempos.sort((a, b) => a - b);
    const coms = st.comAll.all().filter(r => !mun || munDaUn(r.un) === mun);
    const com = { total: coms.length, pendentes: 0, atrasadas: 0, noPrazo: 0, foraDoPrazo: 0, excepcionais: 0 };
    for (const r of coms) { const c = ler(r); if (r.status === 'pendente') { com.pendentes++; if (Date.now() > r.prazo) com.atrasadas++; } else if (c.enviadaEm) { if (c.enviadaEm <= r.prazo) com.noPrazo++; else com.foraDoPrazo++; } if (c.identificacao === 'excepcional') com.excepcionais++; }
    const mfs = st.mfAll.all().map(ler).filter(m => !mun || m.municipio === mun);
    const aval = {}; for (const m of mfs.filter(m => m.tipo === 'avaliacao')) { const a = aval[m.servico] || (aval[m.servico] = { n: 0, soma: 0 }); a.n++; a.soma += m.nota; }
    const avaliacoes = Object.entries(aval).map(([sid, a]) => ({ servico: (svMap.get(sid) || {}).nome || nomeUnidade(sid) || sid, n: a.n, media: a.n >= 5 ? Math.round(10 * a.soma / a.n) / 10 : null })).sort((a, b) => b.n - a.n);
    const props = mfs.filter(m => m.tipo === 'proposta');
    return {
      geradoEm: Date.now(), municipio: mun, aviso: 'Números agregados, sem nomes. Valores de 1 a 4 aparecem como "<5" para evitar identificar pessoas em municípios pequenos.',
      encaminhamentos: { total: supr(encs.length), porTipo: Object.fromEntries(Object.entries(porTipo).map(([k, v]) => [k, supr(v)])), porCategoria: Object.fromEntries(Object.entries(porCat).map(([k, v]) => [CATEGORIAS[k] || k, supr(v)])), porStatus: Object.fromEntries(Object.entries(porStatus).map(([k, v]) => [STATUS_ENC[k] || k, supr(v)])), medianaDiasAteRecebimento: tempos.length >= 5 ? Math.round(10 * tempos[Math.floor(tempos.length / 2)]) / 10 : null, semRecebimentoHaMaisDe7Dias: supr(parados) },
      comunicacoes: Object.fromEntries(Object.entries(com).map(([k, v]) => [k, supr(v)])),
      participacao: { avaliacoes, propostas: supr(props.length), propostasPublicadas: supr(props.filter(p => p.status === 'publicada').length), propostasRespondidas: supr(props.filter(p => p.resposta).length), consultas: st.csAll.all().length }
    };
  }
  const nomeUnidade = uid => (unidade(uid) || {}).nome || null;
  function relatorioCsv(r) {
    const L = [['Seção', 'Indicador', 'Valor']];
    L.push(['Encaminhamentos', 'Total', r.encaminhamentos.total]);
    for (const [k, v] of Object.entries(r.encaminhamentos.porTipo)) L.push(['Encaminhamentos', 'Para ' + ((TIPOS_SERVICO[k] || {}).nome || k), v]);
    for (const [k, v] of Object.entries(r.encaminhamentos.porCategoria)) L.push(['Encaminhamentos', 'Motivo: ' + k, v]);
    for (const [k, v] of Object.entries(r.encaminhamentos.porStatus)) L.push(['Encaminhamentos', 'Situação: ' + k, v]);
    L.push(['Encaminhamentos', 'Mediana de dias até o serviço receber', r.encaminhamentos.medianaDiasAteRecebimento ?? 'menos de 5 casos']);
    L.push(['Encaminhamentos', 'Sem recebimento há mais de 7 dias', r.encaminhamentos.semRecebimentoHaMaisDe7Dias]);
    const nomesCom = { total: 'Total', pendentes: 'Pendentes', atrasadas: 'Pendentes com prazo vencido', noPrazo: 'Enviadas em até 24 horas', foraDoPrazo: 'Enviadas depois de 24 horas', excepcionais: 'Com identificação excepcional (art. 3º)' };
    for (const [k, v] of Object.entries(r.comunicacoes)) L.push(['Comunicações à autoridade policial (Lei 13.931/2019)', nomesCom[k] || k, v]);
    for (const a of r.participacao.avaliacoes) L.push(['Avaliação dos serviços', a.servico + ' (' + a.n + ' avaliações)', a.media ?? 'menos de 5 avaliações']);
    L.push(['Participação', 'Propostas recebidas', r.participacao.propostas], ['Participação', 'Propostas publicadas', r.participacao.propostasPublicadas], ['Participação', 'Propostas com resposta', r.participacao.propostasRespondidas], ['Participação', 'Consultas públicas', r.participacao.consultas]);
    return '﻿' + L.map(l => l.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
  }

  /* ----- participação: visão pública ----- */
  function consultaPublica(r, comResultado) {
    const c = ler(r); const aberta = c.status === 'aberta' && (!c.fecha || Date.now() < c.fecha);
    const out = { id: c.id, titulo: c.titulo, pergunta: c.pergunta, opcoes: c.opcoes, municipio: c.municipio || null, fecha: c.fecha || null, aberta, devolutiva: c.devolutiva || '' };
    if (comResultado || !aberta) { const v = Object.fromEntries(st.votos.all(c.id).map(x => [x.opcao, x.n])); out.resultado = c.opcoes.map((_, i) => v[i] || 0); out.total = out.resultado.reduce((a, b) => a + b, 0); }
    return out;
  }
  function participacaoPublica() {
    const consultas = st.csAll.all().filter(r => ler(r).status !== 'rascunho').map(r => consultaPublica(r, false));
    const mfs = st.mfAll.all().map(r => ({ ...ler(r), status: r.status, at: r.at }));
    const propostas = mfs.filter(m => m.tipo === 'proposta' && m.status === 'publicada').map(m => ({ id: m.id, tema: TEMAS_PROPOSTA[m.tema] || m.tema, municipio: m.municipioNome || '', texto: m.texto, at: m.at, resposta: m.resposta || '', respostaEm: m.respostaEm || null })).slice(0, 100);
    const comentarios = mfs.filter(m => m.tipo === 'avaliacao' && m.status === 'publicada' && m.texto).map(m => ({ servico: (servico(m.servico) || {}).nome || nomeUnidade(m.servico) || '', nota: m.nota, texto: m.texto, at: m.at, resposta: m.resposta || '' })).slice(0, 60);
    const aval = {}; for (const m of mfs.filter(m => m.tipo === 'avaliacao')) { const a = aval[m.servico] || (aval[m.servico] = { n: 0, soma: 0 }); a.n++; a.soma += m.nota; }
    const notas = Object.entries(aval).filter(([, a]) => a.n >= 5).map(([sid, a]) => ({ servico: sid, nome: (servico(sid) || {}).nome || nomeUnidade(sid) || '', n: a.n, media: Math.round(10 * a.soma / a.n) / 10 }));
    const agenda = st.agAll.all().map(ler).filter(a => a.quando > Date.now() - 864e5);
    return { consultas, propostas, comentarios, notas, agenda, temas: TEMAS_PROPOSTA };
  }

  /* ----- rotas públicas (sem login) ----- */
  async function rotasPublicas(req, res, p, ip) {
    if (p === '/api/rede/servicos' && req.method === 'GET') return json(res, 200, { servicos: servicos().map(publicoSv), tipos: TIPOS_SERVICO, portas: PORTAS }), true;
    if (p === '/api/participe' && req.method === 'GET') return json(res, 200, participacaoPublica()), true;
    if (p === '/api/participe/avaliacao' && req.method === 'POST') {
      const c = await lerCorpo(req) || {};
      if (c.site) return json(res, 200, { ok: true }), true; // armadilha para robôs
      if (limitado('aval:' + ip, 10)) return json(res, 429, { erro: 'Muitas avaliações deste aparelho. Tente mais tarde.' }), true;
      const nota = Number(c.nota); const sid = String(c.servico || '');
      if (!(nota >= 1 && nota <= 5)) return json(res, 400, { erro: 'Escolha uma nota de 1 a 5.' }), true;
      const sv = servico(sid); const un = !sv && unidade(sid);
      if (!sv && !un) return json(res, 400, { erro: 'Escolha o serviço que você quer avaliar.' }), true;
      const texto = semDadosPessoais(limparTexto(c.texto, 600));
      st.mfIns.run(id('mf'), 'avaliacao', texto ? 'nova' : 'sem_texto', Date.now(), JSON.stringify({ tipo: 'avaliacao', servico: sid, nota, texto, municipio: (sv && sv.mun) || (un && un.ibge) || null }));
      return json(res, 201, { ok: true, moderacao: !!texto }), true;
    }
    if (p === '/api/participe/proposta' && req.method === 'POST') {
      const c = await lerCorpo(req) || {};
      if (c.site) return json(res, 200, { ok: true }), true;
      if (limitado('prop:' + ip, 5)) return json(res, 429, { erro: 'Muitas propostas deste aparelho. Tente mais tarde.' }), true;
      const texto = semDadosPessoais(limparTexto(c.texto, 1500));
      if (texto.length < 15) return json(res, 400, { erro: 'Escreva a sua proposta com um pouco mais de detalhe.' }), true;
      const tema = TEMAS_PROPOSTA[c.tema] ? c.tema : 'outro';
      const municipio = /^\d{7}$/.test(String(c.municipio || '')) ? String(c.municipio) : null;
      st.mfIns.run(id('mf'), 'proposta', 'nova', Date.now(), JSON.stringify({ tipo: 'proposta', tema, municipio, municipioNome: limparTexto(c.municipioNome, 60), texto }));
      return json(res, 201, { ok: true }), true;
    }
    const m = p.match(/^\/api\/participe\/consulta\/(cs[a-f0-9]{12})$/);
    if (m && req.method === 'POST') {
      const r = st.csGet.get(m[1]); if (!r) return json(res, 404, { erro: 'Consulta não encontrada.' }), true;
      const cs = ler(r); if (cs.status !== 'aberta' || (cs.fecha && Date.now() > cs.fecha)) return json(res, 400, { erro: 'Esta consulta já foi encerrada.' }), true;
      const c = await lerCorpo(req) || {};
      if (c.site) return json(res, 200, { ok: true }), true;
      const op = Number(c.opcao); if (!Number.isInteger(op) || op < 0 || op >= cs.opcoes.length) return json(res, 400, { erro: 'Escolha uma das opções.' }), true;
      // um voto por aparelho (identificador aleatório guardado no navegador) e limite por endereço de rede
      const origem = crypto.createHash('sha256').update(String(c.aparelho || '').slice(0, 64) + '|' + m[1]).digest('hex');
      if (!c.aparelho || limitado('voto:' + ip, 30)) return json(res, 429, { erro: 'Não foi possível registrar agora. Tente mais tarde.' }), true;
      const r2 = st.voto.run(m[1], op, semDadosPessoais(limparTexto(c.texto, 600)) || null, /^\d{7}$/.test(String(c.municipio || '')) ? String(c.municipio) : null, Date.now(), origem);
      return json(res, 201, { ok: true, jaVotou: r2.changes === 0, consulta: consultaPublica(r, true) }), true;
    }
    return false;
  }

  /* ----- Portal da cidadã ----- */
  async function rotasPortal(req, res, p, u, ip) {
    if (p === '/api/portal/rede' && req.method === 'GET') return json(res, 200, { encaminhamentos: st.encPac.all(u.paciente).map(r => encPara(u, r)) }), true;
    const m = p.match(/^\/api\/portal\/rede\/(en[a-f0-9]{12})\/revogar$/);
    if (m && req.method === 'POST') {
      const r = st.encGet.get(m[1]); if (!r || r.paciente !== u.paciente) return json(res, 404, { erro: 'Encaminhamento não encontrado.' }), true;
      if (FINAIS.has(r.status)) return json(res, 400, { erro: 'Este encaminhamento já foi encerrado.' }), true;
      const e = ler(r); delete e.contato; e.compartilhar = {}; e.revogadoEm = Date.now(); registrar(e, 'A própria mulher', 'Autorização retirada pela mulher no Portal. O contato foi apagado do registro do serviço.');
      st.encUpd.run('revogado', Date.now(), cz.cifrar(JSON.stringify(e)), r.id);
      auditar(u, 'Retirou a autorização de um encaminhamento à rede', { paciente: u.paciente, ip, alvo: r.id });
      notificar(equipeDoServico(r.servico), { titulo: 'Conecta Pajeú', corpo: 'Uma autorização de encaminhamento foi retirada pela mulher.' });
      return json(res, 200, { ok: true }), true;
    }
    return false;
  }

  /* ----- equipe, assistência social e gestão ----- */
  async function rotas(req, res, p, u, ip, url) {
    if (!p.startsWith('/api/rede') && !p.startsWith('/api/participe/')) return false;
    let m;
    if (p === '/api/rede/pendencias' && req.method === 'GET') return json(res, 200, pendencias(u)), true;
    // Encaminhamentos
    if (p === '/api/rede/encaminhamentos' && req.method === 'GET') {
      let rows;
      if (ehAssist(u)) rows = st.encSv.all(u.area);
      else if (url.searchParams.get('pac')) { const pac = url.searchParams.get('pac'); if (!podeAcessarPaciente(u, pac)) return json(res, 403, { erro: 'Fora do seu escopo.' }), true; rows = st.encPac.all(pac); }
      else rows = st.encAll.all().filter(r => ['admin', 'gestao'].includes(u.perfil) || podeAcessarPaciente(u, r.paciente));
      return json(res, 200, { encaminhamentos: rows.map(r => encPara(u, r)), servico: ehAssist(u) ? servico(u.area) : null }), true;
    }
    if (p === '/api/rede/encaminhamentos' && req.method === 'POST') {
      if (!podeEncaminhar(u)) return json(res, 403, { erro: 'Seu perfil não faz encaminhamentos.' }), true;
      const c = await lerCorpo(req) || {};
      const pac0 = doc('pacientes', String(c.pac || '')); const pac = pac0 && { ...pac0, id: String(c.pac) };
      if (!pac || !podeAcessarPaciente(u, c.pac)) return json(res, 404, { erro: 'Mulher não encontrada no seu escopo.' }), true;
      const sv = servico(String(c.servico || '')); if (!sv || sv.ativo === false) return json(res, 400, { erro: 'Escolha o serviço da rede.' }), true;
      if (!CATEGORIAS[c.categoria]) return json(res, 400, { erro: 'Escolha o motivo do encaminhamento.' }), true;
      const modo = RECEBE_ENCAMINHAMENTO.has(sv.tipo) && c.modo !== 'orientado' ? 'enviado' : 'orientado';
      const motivo = limparTexto(c.motivo, 400);
      const e = { categoria: c.categoria, motivo, modo, servicoNome: sv.nome, porNome: u.nome, porId: u.id };
      if (modo === 'enviado') {
        if (c.consentimento !== true) return json(res, 400, { erro: 'Para enviar ao serviço, a mulher precisa autorizar. Marque a autorização ou escolha só orientar.' }), true;
        if (!motivo) return json(res, 400, { erro: 'Escreva em poucas palavras o motivo (sem detalhes clínicos).' }), true;
        const comp = { nome: c.compartilhar && c.compartilhar.nome !== false, telefone: !!(c.compartilhar && c.compartilhar.telefone) };
        const tel = limparTexto(c.telefone || pac.tel || '', 20);
        if (comp.telefone && !tel.replace(/\D/g, '')) return json(res, 400, { erro: 'Informe o telefone que a mulher autorizou.' }), true;
        e.compartilhar = comp;
        e.contato = { nome: comp.nome ? pac.nome : null, telefone: comp.telefone ? tel : null, horario: comp.telefone ? limparTexto(c.horario, 120) : null, seguranca: limparTexto(c.seguranca, 200) || null };
        e.consentimento = { em: Date.now(), por: u.nome, texto: 'A mulher foi informada e autorizou o envio destes dados ao serviço.' };
      }
      const eid = id('en'); registrar(e, u.nome, modo === 'enviado' ? 'Encaminhado ao serviço com autorização da mulher.' : 'Mulher orientada a procurar o serviço (nenhum dado enviado).');
      st.encIns.run(eid, pac.id, sv.id, pac.un, modo, Date.now(), Date.now(), cz.cifrar(JSON.stringify(e)));
      auditar(u, (modo === 'enviado' ? 'Encaminhou à rede: ' : 'Orientou a procurar: ') + sv.nome, { paciente: pac.id, ip, alvo: eid });
      if (modo === 'enviado') notificar(equipeDoServico(sv.id), { titulo: 'Conecta Pajeú', corpo: 'Novo encaminhamento da saúde para o seu serviço.' });
      return json(res, 201, encPara(u, st.encGet.get(eid))), true;
    }
    if ((m = p.match(/^\/api\/rede\/encaminhamentos\/(en[a-f0-9]{12})$/)) && req.method === 'PUT') {
      const r = st.encGet.get(m[1]); if (!r) return json(res, 404, { erro: 'Encaminhamento não encontrado.' }), true;
      const c = await lerCorpo(req) || {}; const e = ler(r); let novo = r.status;
      if (FINAIS.has(r.status)) return json(res, 400, { erro: 'Este encaminhamento já foi encerrado.' }), true;
      if (ehAssist(u)) {
        if (r.servico !== u.area) return json(res, 403, { erro: 'Encaminhamento de outro serviço.' }), true;
        if (!['recebido', 'acompanhamento', 'concluido', 'nao_localizada', 'recusado'].includes(c.status)) return json(res, 400, { erro: 'Situação inválida.' }), true;
        novo = c.status; if (c.contrarreferencia) e.contrarreferencia = limparTexto(c.contrarreferencia, 800);
        registrar(e, u.nome + ' (' + ((servico(u.area) || {}).nome || 'serviço') + ')', STATUS_ENC[novo] + (c.contrarreferencia ? '. Retorno à saúde: ' + limparTexto(c.contrarreferencia, 200) : ''));
        // encerrado no serviço: o contato da mulher não fica guardado além do necessário
        if (['concluido', 'nao_localizada', 'recusado'].includes(novo)) { delete e.contato; }
      } else {
        if (!podeAcessarPaciente(u, r.paciente) || !podeEncaminhar(u)) return json(res, 403, { erro: 'Fora do seu escopo.' }), true;
        if (c.status !== 'cancelado') return json(res, 400, { erro: 'A unidade só pode cancelar o encaminhamento.' }), true;
        novo = 'cancelado'; delete e.contato; registrar(e, u.nome, 'Cancelado pela unidade' + (c.motivo ? ': ' + limparTexto(c.motivo, 200) : '.'));
      }
      st.encUpd.run(novo, Date.now(), cz.cifrar(JSON.stringify(e)), r.id);
      auditar(u, 'Atualizou encaminhamento à rede: ' + STATUS_ENC[novo], { paciente: r.paciente, ip, alvo: r.id });
      return json(res, 200, encPara(u, st.encGet.get(r.id))), true;
    }
    // Comunicação à autoridade policial (Lei 13.931/2019)
    if (p === '/api/rede/comunicacoes' && req.method === 'GET') {
      if (ehAssist(u)) return json(res, 403, { erro: 'Sem acesso.' }), true;
      const pac = url.searchParams.get('pac');
      const rows = st.comAll.all().filter(r => (!pac || r.paciente === pac) && comNoEscopo(u, r));
      return json(res, 200, { comunicacoes: rows.map(comPara) }), true;
    }
    if (p === '/api/rede/comunicacoes' && req.method === 'POST') {
      if (!podeEncaminhar(u) || u.perfil === 'acs' || u.perfil === 'recepcao') return json(res, 403, { erro: 'A comunicação é feita pela equipe que atendeu (enfermagem, medicina, supervisão).' }), true;
      const c = await lerCorpo(req) || {};
      const pac0 = doc('pacientes', String(c.pac || '')); const pac = pac0 && { ...pac0, id: String(c.pac) };
      if (!pac || !podeAcessarPaciente(u, c.pac)) return json(res, 404, { erro: 'Mulher não encontrada no seu escopo.' }), true;
      const atendidaEm = Number(c.atendidaEm) || Date.now();
      if (atendidaEm > Date.now() + 60e3 || atendidaEm < Date.now() - 90 * 864e5) return json(res, 400, { erro: 'Confira a data do atendimento.' }), true;
      const tipos = (Array.isArray(c.tipos) ? c.tipos : []).filter(t => TIPOS_VIOLENCIA[t]);
      if (!tipos.length) return json(res, 400, { erro: 'Marque o tipo de violência.' }), true;
      const ident = c.identificacao === 'excepcional' ? 'excepcional' : 'sem';
      const corpo = { tipos, atendidaEm, sinan: limparTexto(c.sinan, 40) || null, identificacao: ident, destino: servico(String(c.destino || '')) ? String(c.destino) : 'deam-afogados', municipioFato: limparTexto(c.municipioFato, 60) || null, porNome: u.nome, porId: u.id, historico: [] };
      if (ident === 'excepcional') {
        const just = limparTexto(c.justificativa, 600);
        if (!just || c.ciencia !== true || !limparTexto(c.autoridade, 120)) return json(res, 400, { erro: 'A identificação é excepcional (art. 3º da Lei 10.778/2003): precisa do risco descrito, do nome da autoridade sanitária que decidiu e de a mulher ter sido avisada antes.' }), true;
        corpo.justificativa = just; corpo.autoridade = limparTexto(c.autoridade, 120); corpo.ciencia = { em: Date.now(), por: u.nome };
      }
      registrar(corpo, u.nome, 'Comunicação registrada' + (ident === 'excepcional' ? ' com identificação excepcional' : ' sem identificação nominal') + '.');
      const cid = id('cm'); st.comIns.run(cid, pac.id, pac.un, 'pendente', Date.now(), atendidaEm + PRAZO_COMUNICACAO_MS, cz.cifrar(JSON.stringify(corpo)));
      auditar(u, 'Registrou comunicação à autoridade policial (Lei 13.931/2019)' + (ident === 'excepcional' ? ' com identificação excepcional' : ''), { paciente: pac.id, ip, alvo: cid });
      return json(res, 201, comPara(st.comGet.get(cid))), true;
    }
    if ((m = p.match(/^\/api\/rede\/comunicacoes\/(cm[a-f0-9]{12})$/)) && req.method === 'PUT') {
      const r = st.comGet.get(m[1]); if (!r || !comNoEscopo(u, r) || ehAssist(u)) return json(res, 404, { erro: 'Comunicação não encontrada.' }), true;
      if (r.status !== 'pendente') return json(res, 400, { erro: 'Esta comunicação já foi registrada como enviada.' }), true;
      const c = await lerCorpo(req) || {}; const corpo = ler(r);
      const meio = limparTexto(c.meio, 80); if (!meio) return json(res, 400, { erro: 'Informe como a comunicação foi enviada (ofício entregue, e-mail institucional...).' }), true;
      corpo.meio = meio; corpo.protocolo = limparTexto(c.protocolo, 80) || null; corpo.enviadaEm = Number(c.enviadaEm) || Date.now(); corpo.enviadaPor = u.nome;
      registrar(corpo, u.nome, 'Enviada por ' + meio + (corpo.protocolo ? ', protocolo ' + corpo.protocolo : '') + '.');
      st.comUpd.run('enviada', cz.cifrar(JSON.stringify(corpo)), r.id);
      auditar(u, 'Registrou o envio da comunicação à autoridade policial', { paciente: r.paciente, ip, alvo: r.id });
      return json(res, 200, comPara(st.comGet.get(r.id))), true;
    }
    // Catálogo de serviços (gestão completa telefones e endereços)
    if (p === '/api/rede/servicos/todos' && req.method === 'GET') return json(res, 200, { servicos: servicos(true), tipos: TIPOS_SERVICO, categorias: CATEGORIAS, tiposViolencia: TIPOS_VIOLENCIA, recebe: [...RECEBE_ENCAMINHAMENTO] }), true;
    if ((m = p.match(/^\/api\/rede\/servicos\/([a-z0-9-]{3,60})$/)) && req.method === 'PUT') {
      const atual = servico(m[1]);
      const c = await lerCorpo(req) || {};
      const mun = atual ? atual.mun : (/^\d{7}$/.test(String(c.mun || '')) ? String(c.mun) : null);
      if (!gestorDoMun(u, mun)) return json(res, 403, { erro: 'Só a gestão do município ou do consórcio altera a rede de serviços.' }), true;
      if (!atual && !TIPOS_SERVICO[c.tipo]) return json(res, 400, { erro: 'Escolha o tipo de serviço.' }), true;
      const corpo = {}; for (const k of ['nome', 'end', 'tel', 'whatsapp', 'email', 'horario', 'obs', 'site', 'abrange']) if (c[k] !== undefined) corpo[k] = limparTexto(c[k], k === 'obs' ? 300 : 160);
      if (c.site && !/^https:\/\//.test(corpo.site)) return json(res, 400, { erro: 'O site precisa começar com https://' }), true;
      if (!atual) { corpo.tipo = c.tipo; corpo.mun = mun; if (!corpo.nome) return json(res, 400, { erro: 'Informe o nome do serviço.' }), true; }
      if (typeof c.ativo === 'boolean') corpo.ativo = c.ativo;
      if (typeof c.conferido === 'boolean') corpo.conferir = !c.conferido;
      const prev = st.svAll.all().find(r => r.id === m[1]);
      st.svSet.run(m[1], JSON.stringify({ ...(prev ? JSON.parse(prev.corpo) : {}), ...corpo }), Date.now(), u.nome);
      auditar(u, 'Atualizou a rede de serviços: ' + (corpo.nome || (atual && atual.nome) || m[1]), { ip });
      return json(res, 200, servico(m[1])), true;
    }
    // Relatório agregado
    if (p === '/api/rede/relatorio' && req.method === 'GET') {
      if (!ehGestor(u)) return json(res, 403, { erro: 'Só a gestão.' }), true;
      const r = relatorio(u, url.searchParams.get('mun'));
      auditar(u, 'Gerou o relatório agregado da rede', { ip });
      if (url.searchParams.get('formato') === 'csv') { res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="relatorio-rede-pajeu.csv"', 'Cache-Control': 'no-store' }); res.end(relatorioCsv(r)); return true; }
      return json(res, 200, r), true;
    }
    // Participação: moderação e administração
    if (p === '/api/participe/gestao' && req.method === 'GET') {
      if (!ehGestor(u)) return json(res, 403, { erro: 'Só a gestão.' }), true;
      const mfs = st.mfAll.all().map(r => ({ ...ler(r), status: r.status, at: r.at })).filter(x => gestorDoMun(u, x.municipio))
        .map(x => ({ ...x, servicoNome: x.servico ? ((servico(x.servico) || {}).nome || nomeUnidade(x.servico) || '') : '' }));
      const consultas = st.csAll.all().map(r => ({ ...ler(r), ...consultaPublica(r, true), comentarios: st.votosTexto.all(r.id) })).filter(x => gestorDoMun(u, x.municipio));
      return json(res, 200, { manifestacoes: mfs, consultas, agenda: st.agAll.all().map(ler), temas: TEMAS_PROPOSTA }), true;
    }
    if ((m = p.match(/^\/api\/participe\/manifestacoes\/(mf[a-f0-9]{12})$/)) && req.method === 'PUT') {
      const r = st.mfGet.get(m[1]); if (!r) return json(res, 404, { erro: 'Não encontrada.' }), true;
      const x = ler(r); if (!gestorDoMun(u, x.municipio)) return json(res, 403, { erro: 'Fora do seu município.' }), true;
      const c = await lerCorpo(req) || {};
      if (!['publicada', 'arquivada'].includes(c.status)) return json(res, 400, { erro: 'Escolha publicar ou não publicar.' }), true;
      if (c.texto !== undefined) x.texto = semDadosPessoais(limparTexto(c.texto, 1500)); // a moderação pode retirar trechos
      if (c.resposta !== undefined) { x.resposta = limparTexto(c.resposta, 1500); x.respostaEm = Date.now(); x.respostaPor = u.nome; }
      st.mfUpd.run(c.status, JSON.stringify(x), r.id);
      auditar(u, (c.status === 'publicada' ? 'Publicou ' : 'Arquivou ') + (x.tipo === 'proposta' ? 'proposta' : 'avaliação') + ' da participação social', { ip });
      return json(res, 200, { ok: true }), true;
    }
    if ((m = p.match(/^\/api\/participe\/consultas(?:\/(cs[a-f0-9]{12}))?$/)) && ['POST', 'PUT'].includes(req.method)) {
      const c = await lerCorpo(req) || {};
      const prev = m[1] ? st.csGet.get(m[1]) : null; if (m[1] && !prev) return json(res, 404, { erro: 'Consulta não encontrada.' }), true;
      const antes = prev ? ler(prev) : {};
      const municipio = prev ? antes.municipio : (/^\d{7}$/.test(String(c.municipio || '')) ? String(c.municipio) : (u.perfil === 'secretario' ? u.municipio : null));
      if (!ehGestor(u) || !gestorDoMun(u, municipio)) return json(res, 403, { erro: 'Só a gestão.' }), true;
      const opcoes = prev && Number(st.votos.all(prev.id).reduce((a, b) => a + b.n, 0)) > 0 ? antes.opcoes : (Array.isArray(c.opcoes) ? c.opcoes : String(c.opcoes || '').split('\n')).map(o => limparTexto(o, 120)).filter(Boolean).slice(0, 8);
      const titulo = limparTexto(c.titulo ?? antes.titulo, 120), pergunta = limparTexto(c.pergunta ?? antes.pergunta, 400);
      if (!titulo || !pergunta || opcoes.length < 2) return json(res, 400, { erro: 'Informe título, pergunta e pelo menos duas opções (uma por linha).' }), true;
      const status = ['rascunho', 'aberta', 'encerrada'].includes(c.status) ? c.status : (antes.status || 'rascunho');
      const fecha = c.fecha !== undefined ? (Number(c.fecha) || null) : (antes.fecha || null);
      const corpo = { titulo, pergunta, opcoes, municipio, status, fecha, devolutiva: c.devolutiva !== undefined ? limparTexto(c.devolutiva, 1500) : (antes.devolutiva || ''), por: u.nome };
      const cid = prev ? prev.id : id('cs'); st.csSet.run(cid, JSON.stringify(corpo), prev ? prev.criado : Date.now());
      auditar(u, (prev ? 'Atualizou' : 'Criou') + ' consulta pública: ' + titulo, { ip });
      return json(res, prev ? 200 : 201, consultaPublica(st.csGet.get(cid), true)), true;
    }
    if ((m = p.match(/^\/api\/participe\/agenda(?:\/(ag[a-f0-9]{12}))?$/)) && ['POST', 'PUT', 'DELETE'].includes(req.method)) {
      if (!ehGestor(u)) return json(res, 403, { erro: 'Só a gestão.' }), true;
      if (req.method === 'DELETE') { if (m[1]) st.agDel.run(m[1]); auditar(u, 'Retirou evento da agenda da participação', { ip }); return json(res, 200, { ok: true }), true; }
      const c = await lerCorpo(req) || {};
      const quando = Number(c.quando); if (!quando) return json(res, 400, { erro: 'Informe a data e a hora.' }), true;
      const corpo = { titulo: limparTexto(c.titulo, 140), local: limparTexto(c.local, 160), pauta: limparTexto(c.pauta, 600), municipio: limparTexto(c.municipio, 60), quando };
      if (!corpo.titulo) return json(res, 400, { erro: 'Informe o nome do conselho, conferência ou audiência.' }), true;
      const aid = m[1] || id('ag'); st.agSet.run(aid, JSON.stringify(corpo), quando);
      auditar(u, 'Publicou evento na agenda da participação: ' + corpo.titulo, { ip });
      return json(res, 201, { ...corpo, id: aid }), true;
    }
    return false;
  }

  // Pendências da rede para a tela inicial da equipe (comunicações vencendo e encaminhamentos parados)
  function pendencias(u) {
    if (ehAssist(u)) return { aReceber: st.encSv.all(u.area).filter(r => r.status === 'enviado').length };
    const coms = st.comAll.all().filter(r => r.status === 'pendente' && comNoEscopo(u, r));
    return { comunicacoesPendentes: coms.length, comunicacoesAtrasadas: coms.filter(r => Date.now() > r.prazo).length };
  }
  return { rotasPublicas, rotasPortal, rotas, servico, servicos, pendencias, relatorio };
}
