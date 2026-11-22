// LEDI APS (e-SUS APS): Ficha de Atendimento Individual (FAI) em Thrift binário, dentro do DadoTransporte.
// Esquemas gerados dos .thrift oficiais (lib/ledi-esquemas.json). Regras conforme o dicionário de dados
// em integracao.esusaps.bridge.ufsc.tech (consultado em nov/2026, layout 8.7.0).
import fs from 'node:fs';
import crypto from 'node:crypto';
import { serializar, desserializar } from './thrift.js';
import { cnsValido, cpfValido } from './dominio.js';

const { esquemas, _origem } = JSON.parse(fs.readFileSync(new URL('./ledi-esquemas.json', import.meta.url), 'utf8'));
export { esquemas, _origem as origemEsquemas };

export const TIPO_FAI = 4; // TipoDadoSerializado: Modelo de Informação de Atendimento Individual
export function versaoLedi() {
  const [major, minor, revision] = String(process.env.LEDI_VERSAO || '8.7.0').split('.').map(Number);
  return { major, minor, revision };
}
/** Identificação do sistema terceiro no LEDI (configurada em Gestão > Integrações). */
export function instalacao(p = {}) {
  return {
    contraChave: p.contraChave || 'CONECTA-PAJEU-MULHER',
    uuidInstalacao: p.uuidInstalacao,
    cpfOuCnpj: String(p.cnpj || '').replace(/\D/g, ''),
    nomeOuRazaoSocial: p.razaoSocial || '',
    versaoSistema: 'Conecta Pajeú Mulher ' + (p.versao || ''),
    nomeBancoDados: 'SQLite'
  };
}

// Tabelas do dicionário de dados usadas nas validações
const CBO_FAI = new Set(['223505', '223565', '223530', '223545', '223550', '223555', '223560', '225105', '225110', '225154', '225120', '225125', '225142', '225130', '225135', '225140', '225155', '225160', '225165', '225170', '225180', '225250', '225185', '225195', '225103', '225255', '225109', '225350', '225112', '225118', '225265', '225121', '225270', '225275', '225124', '225127', '225133', '2231F9', '225136', '225139', '225285', '251510']);
const CONDUTAS = new Set([1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14]);
const TIPO_ATEND = new Set([1, 2, 4, 5, 6]);
const SEXO = new Set([0, 1, 4, 5]);

const horaRecife = ms => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'America/Recife' }).format(ms));
const turnoDe = ms => { const h = horaRecife(ms); return h < 12 ? 1 : h < 18 ? 2 : 3; };

/**
 * Monta a FAI de uma teleinterconsulta: a enfermeira da UBS é a profissional responsável
 * (lotacaoFormPrincipal); a mulher está presente (tipoParticipacaoCidadao = 2) e o especialista
 * participa por chamada de vídeo (tipoParticipacaoProfissionalConvidado = 3).
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// uuidFicha no formato recomendado pelo LEDI: <CNES>-<UUID> (44 caracteres). Se o registro não trouxer
// um UUID canônico, deriva um estável a partir dele (o reenvio usa o mesmo uuid e não duplica).
function uuidDe(semente) {
  if (UUID_RE.test(semente || '')) return semente.toLowerCase();
  const h = crypto.createHash('sha256').update(String(semente || crypto.randomUUID())).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${'89ab'[parseInt(h[16], 16) % 4]}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
export function montarFAI({ pedido, paciente, unidade, medida, inst = instalacao() }) {
  if (!pedido || !pedido.registro) throw Object.assign(new Error('Atendimento ainda não assinado.'), { status: 409 });
  const fim = pedido.concluidoEm || Date.now();
  const ini = pedido.quando && pedido.quando <= fim ? Math.max(pedido.quando, fim - 3 * 3600e3) : fim - 20 * 60e3;
  const reg = pedido.registro;
  const cid = String(reg.cid || '').replace(/\./g, '').toUpperCase();
  const condutas = [1];
  if (/encaminh|referência|referenc|maternidade|hospital/i.test(reg.p || '')) condutas.push(4);
  const child = {
    dataNascimento: Date.parse(paciente.nasc + 'T12:00:00Z'),
    localDeAtendimento: 1, // UBS
    sexo: 1, // feminino
    turno: turnoDe(ini),
    tipoAtendimento: 2, // consulta agendada
    condutas,
    problemasCondicoes: [{ cid10: cid, isAvaliado: true }],
    dataHoraInicialAtendimento: ini,
    dataHoraFinalAtendimento: fim,
    tipoParticipacaoCidadao: 2, // presencial
    tipoParticipacaoProfissionalConvidado: 3, // chamada de vídeo
    stCidadaoNaoPossuiCpf: false
  };
  if (paciente.cpf && cpfValido(paciente.cpf)) child.cpfCidadao = String(paciente.cpf).replace(/\D/g, '');
  else child.cns = String(paciente.cns || '').replace(/\D/g, '');
  if (paciente.gestante && paciente.gestante.dum) {
    child.dumDaGestante = paciente.gestante.dum;
    const ig = Math.floor((ini - paciente.gestante.dum) / (7 * 864e5));
    if (ig >= 1 && ig <= 42) child.idadeGestacional = ig;
  }
  if (medida && medida.s && medida.d) child.medicoes = { pressaoArterialSistolica: medida.s, pressaoArterialDiastolica: medida.d };
  const master = {
    uuidFicha: unidade.cnes + '-' + uuidDe(reg.ids && reg.ids.ficha),
    tpCdsOrigem: 3,
    headerTransport: {
      lotacaoFormPrincipal: { profissionalCNS: unidade.enfCns, cboCodigo_2002: unidade.enfCbo, cnes: unidade.cnes, ine: unidade.ine },
      dataAtendimento: ini,
      codigoIbgeMunicipio: unidade.ibge
    },
    atendimentosIndividuais: [child]
  };
  const bytesFicha = serializar('FichaAtendimentoIndividualMasterThrift', master, esquemas);
  const transporte = {
    uuidDadoSerializado: master.uuidFicha,
    tipoDadoSerializado: TIPO_FAI,
    cnesDadoSerializado: unidade.cnes,
    codIbge: unidade.ibge,
    ineDadoSerializado: unidade.ine,
    numLote: 0,
    dadoSerializado: bytesFicha,
    remetente: inst,
    originadora: inst,
    versao: versaoLedi()
  };
  const bytes = serializar('DadoTransporteThrift', transporte, esquemas);
  return { master, transporte, bytes, nomeArquivo: master.uuidFicha + '.esus', erros: validar(transporte, master) };
}

export function lerArquivo(bytes) {
  const transporte = desserializar('DadoTransporteThrift', bytes, esquemas);
  if (transporte.tipoDadoSerializado !== TIPO_FAI) throw new Error('Tipo de ficha não suportado: ' + transporte.tipoDadoSerializado);
  const master = desserializar('FichaAtendimentoIndividualMasterThrift', transporte.dadoSerializado, esquemas);
  return { transporte, master };
}

// Versão legível (JSON) do que vai no arquivo .esus
export function previa(transporte, master) {
  const t = Object.assign({}, transporte, { dadoSerializado: `<${transporte.dadoSerializado.length} bytes: FichaAtendimentoIndividualMasterThrift abaixo>` });
  return { _formato: 'LEDI APS · DadoTransporteThrift (TBinaryProtocol) contendo FichaAtendimentoIndividualMasterThrift', transporte: t, ficha: master };
}

/** Regras do dicionário de dados (subconjunto). Devolve lista de mensagens de erro. */
export function validar(transporte, master, agora = Date.now()) {
  const e = [];
  const exigir = (cond, msg) => { if (!cond) e.push(msg); };
  exigir(transporte.tipoDadoSerializado === TIPO_FAI, 'tipoDadoSerializado deve ser 4 (Atendimento Individual).');
  exigir(/^\d{7}$/.test(transporte.cnesDadoSerializado || ''), 'cnesDadoSerializado deve ter 7 dígitos.');
  exigir(/^\d{7}$/.test(transporte.codIbge || ''), 'codIbge deve ter 7 dígitos.');
  exigir(!transporte.ineDadoSerializado || /^\d{10}$/.test(transporte.ineDadoSerializado), 'ineDadoSerializado deve ter 10 dígitos.');
  exigir(transporte.uuidDadoSerializado === master.uuidFicha, 'uuidDadoSerializado deve ser igual ao uuidFicha.');
  exigir(/^(\d{7}-)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(master.uuidFicha || ''), 'uuidFicha deve ser um UUID (de preferência no formato CNES-UUID, até 44 caracteres).');
  const ri = transporte.remetente || {};
  exigir(ri.contraChave && ri.nomeOuRazaoSocial && /^(\d{11}|\d{14})$/.test(ri.cpfOuCnpj || '') && !/^0+$/.test(ri.cpfOuCnpj), 'Identificação do remetente incompleta: informe o CNPJ e a razão social do consórcio em Gestão > Integrações.');
  exigir(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ri.uuidInstalacao || ''), 'uuidInstalacao ausente ou inválido.');
  exigir(master.tpCdsOrigem === 3, 'tpCdsOrigem deve ser 3 (sistemas terceiros).');
  const h = master.headerTransport || {}; const p = h.lotacaoFormPrincipal || {};
  exigir(!!h.lotacaoFormPrincipal, 'headerTransport.lotacaoFormPrincipal é obrigatório.');
  exigir(cnsValido(p.profissionalCNS), 'CNS da enfermeira responsável ausente ou inválido: complete o cadastro dela em Gestão > Usuários.');
  exigir(CBO_FAI.has(p.cboCodigo_2002), `CBO ${p.cboCodigo_2002} não pode registrar a FAI (Tabela 3).`);
  exigir(p.cnes === transporte.cnesDadoSerializado, 'CNES do profissional principal deve ser igual ao cnesDadoSerializado.');
  exigir((p.ine || null) === (transporte.ineDadoSerializado || null), 'INE do profissional principal deve ser igual ao ineDadoSerializado.');
  exigir(h.codigoIbgeMunicipio === transporte.codIbge, 'codigoIbgeMunicipio do cabeçalho deve ser igual ao codIbge do transporte.');
  exigir(typeof h.dataAtendimento === 'number' && h.dataAtendimento <= agora, 'dataAtendimento é obrigatória e não pode ser futura.');
  const lista = master.atendimentosIndividuais || [];
  exigir(lista.length >= 1, 'A ficha precisa de pelo menos um atendimento.');
  lista.forEach((a, i) => {
    const q = `atendimento ${i + 1}: `;
    exigir(Number.isInteger(a.localDeAtendimento) && a.localDeAtendimento >= 1 && a.localDeAtendimento <= 10, q + 'localDeAtendimento deve estar entre 1 e 10.');
    exigir(SEXO.has(a.sexo), q + 'sexo inválido.');
    exigir([1, 2, 3].includes(a.turno), q + 'turno inválido.');
    exigir(TIPO_ATEND.has(a.tipoAtendimento), q + 'tipoAtendimento deve ser 1, 2, 4, 5 ou 6.');
    const c = a.condutas || [];
    exigir(c.length >= 1 && c.length <= 12 && new Set(c).size === c.length && c.every(x => CONDUTAS.has(x)), q + 'condutas: de 1 a 12 códigos válidos, sem repetição.');
    exigir(!(a.cns && a.cpfCidadao), q + 'informe CNS ou CPF do cidadão, não os dois.');
    if (a.cns) exigir(cnsValido(a.cns), q + 'CNS do cidadão inválido.');
    if (a.cpfCidadao) exigir(cpfValido(a.cpfCidadao), q + 'CPF do cidadão inválido.');
    exigir(typeof a.stCidadaoNaoPossuiCpf === 'boolean', q + 'stCidadaoNaoPossuiCpf é obrigatório.');
    exigir(typeof a.dataHoraInicialAtendimento === 'number' && typeof a.dataHoraFinalAtendimento === 'number', q + 'datas inicial e final do atendimento são obrigatórias.');
    exigir(a.dataHoraInicialAtendimento >= h.dataAtendimento, q + 'dataHoraInicialAtendimento não pode ser anterior à dataAtendimento.');
    exigir(a.dataHoraInicialAtendimento <= a.dataHoraFinalAtendimento, q + 'início do atendimento não pode ser posterior ao fim.');
    exigir(a.dataHoraFinalAtendimento <= agora, q + 'dataHoraFinalAtendimento não pode ser futura.');
    if (a.sexo === 0) exigir(a.dumDaGestante == null && a.idadeGestacional == null, q + 'DUM e idade gestacional não podem ser preenchidas para sexo masculino.');
    if (a.dumDaGestante != null) exigir(a.dumDaGestante <= h.dataAtendimento, q + 'DUM não pode ser posterior à dataAtendimento.');
    if (a.idadeGestacional != null) exigir(a.idadeGestacional >= 1 && a.idadeGestacional <= 42, q + 'idadeGestacional deve estar entre 1 e 42.');
    const pcs = a.problemasCondicoes || [];
    exigir(pcs.length >= 1, q + 'problemasCondicoes precisa de pelo menos um item.');
    pcs.forEach(pc => { exigir(!!(pc.ciap || pc.cid10), q + 'cada problema/condição exige CIAP ou CID10.'); exigir(typeof pc.isAvaliado === 'boolean', q + 'isAvaliado é obrigatório.'); });
    const m = a.medicoes;
    if (m && (m.pressaoArterialSistolica != null || m.pressaoArterialDiastolica != null)) {
      exigir(m.pressaoArterialSistolica != null && m.pressaoArterialDiastolica != null, q + 'pressão sistólica e diastólica vão juntas.');
      exigir([m.pressaoArterialSistolica, m.pressaoArterialDiastolica].every(v => v >= 0 && v <= 999), q + 'pressão arterial entre 0 e 999.');
    }
    for (const k of ['tipoParticipacaoCidadao', 'tipoParticipacaoProfissionalConvidado']) if (a[k] != null) exigir(a[k] >= 1 && a[k] <= 7, q + k + ' deve estar entre 1 e 7.');
  });
  return e;
}
