// Perfis de acesso do lado do serviço, na ordem da hierarquia da Atenção Primária
// (PNAB, Portaria de Consolidação nº 2/2017, Anexo XXII; Lei 11.350/2006 para ACS e ACE).
// escopo: o que o perfil enxerga.
//   tudo      = todos os municípios e unidades (administração, coordenação do consórcio, regulação)
//   municipio = as unidades do município do usuário (secretaria municipal de saúde)
//   unidade   = só a unidade de saúde do usuário
//   microarea = só as pessoas da microárea do ACS (e as solicitações encaminhadas a ele)
//   especialista = só as pessoas dos atendimentos regulados para ele
// Regra de permissão: só o "admin" inclui, exclui ou altera funções (perfis) e códigos
// (usuários, CNES, INE, CBO, microáreas, integrações). Os demais perfis incluem e excluem registros.
export const PERFIS_INFO = {
  admin:       { nome: 'Administrador(a) do sistema', escopo: 'tudo', ui: 'tudo', agenda: true, clinico: true },
  secretario:  { nome: 'Secretário(a) municipal de Saúde', escopo: 'municipio', ui: 'gestao', agenda: true },
  gestao:      { nome: 'Coordenação do consórcio', escopo: 'tudo', ui: 'tudo', agenda: true, clinico: true },
  supervisor:  { nome: 'Supervisor(a) / gerente da UBS', escopo: 'unidade', ui: 'ubs', agenda: true, clinico: true },
  medico:      { nome: 'Médico(a) da Saúde da Família', escopo: 'unidade', ui: 'ubs', agenda: true, clinico: true, exigeCns: true, cbo: '225142' },
  enfermeira:  { nome: 'Enfermeiro(a)', escopo: 'unidade', ui: 'ubs', agenda: true, clinico: true, exigeCns: true, cbo: '223505' },
  dentista:    { nome: 'Cirurgião(ã)-dentista', escopo: 'unidade', ui: 'ubs', agenda: true, clinico: true, exigeCns: true, cbo: '223293' },
  emulti:      { nome: 'Profissional da eMulti', escopo: 'unidade', ui: 'ubs', agenda: true, clinico: true },
  tecenf:      { nome: 'Técnico(a) ou auxiliar de enfermagem', escopo: 'unidade', ui: 'ubs', agenda: true, cbo: '322205' },
  saudebucal:  { nome: 'Técnico(a) ou auxiliar de saúde bucal', escopo: 'unidade', ui: 'ubs', agenda: true, cbo: '322430' },
  recepcao:    { nome: 'Recepção / auxiliar administrativo', escopo: 'unidade', ui: 'ubs', agenda: true },
  acs:         { nome: 'Agente comunitário de saúde (ACS)', escopo: 'microarea', ui: 'ubs', cbo: '515105' },
  ace:         { nome: 'Agente de combate às endemias (ACE)', escopo: 'unidade', ui: 'ubs', cbo: '515140' },
  regulacao:   { nome: 'Regulação', escopo: 'tudo', ui: 'regulacao' },
  especialista:{ nome: 'Especialista', escopo: 'especialista', ui: 'especialista', clinico: true, exigeCns: true },
  // v1.15: equipe do CRAS ou do CREAS. Não vê nenhum dado da saúde: só os encaminhamentos feitos ao seu serviço
  // (campo area = identificador do serviço na rede, ver lib/rede.js).
  assistencia: { nome: 'Assistência social (CRAS/CREAS)', escopo: 'rede', ui: 'rede' },
  cidada:      { nome: 'Cidadã', escopo: 'proprio', ui: 'portal' }
};
export const ORDEM_PERFIS = Object.keys(PERFIS_INFO);
export const PERFIS_EQUIPE = ORDEM_PERFIS.filter(p => p !== 'cidada');
const info = u => (u && PERFIS_INFO[u.perfil]) || {};
export const escopo = u => info(u).escopo;
export const naUnidade = u => ['unidade', 'microarea'].includes(escopo(u));          // ligado a uma UBS
export const ehAdmin = u => !!u && u.perfil === 'admin';
export const veTudo = u => !!u && (u.perfil === 'admin' || u.perfil === 'gestao');   // todos os dados
export const podeAgenda = u => !!info(u).agenda;
export const ehClinico = u => !!info(u).clinico;

// O que cada perfil pode gravar pelo cadastro genérico (/api/doc). Excluir segue a mesma regra.
const UBS_CLINICO = ['pacientes', 'pedidos', 'medidas', 'alertas', 'solicitacoes', 'exames', 'cuidados'];
export const ESCRITA = {
  admin: new Set([...UBS_CLINICO, 'acoes']),
  gestao: new Set([...UBS_CLINICO, 'acoes']),
  secretario: new Set(['pacientes', 'solicitacoes', 'acoes']),
  supervisor: new Set(UBS_CLINICO), medico: new Set(UBS_CLINICO), enfermeira: new Set(UBS_CLINICO), dentista: new Set(UBS_CLINICO), emulti: new Set(UBS_CLINICO),
  tecenf: new Set(['pacientes', 'medidas', 'alertas', 'solicitacoes', 'cuidados']),
  saudebucal: new Set(['pacientes', 'medidas', 'solicitacoes', 'cuidados']),
  recepcao: new Set(['pacientes', 'solicitacoes']),
  acs: new Set(['pacientes', 'solicitacoes', 'cuidados']),
  ace: new Set([]),
  regulacao: new Set(['pedidos']),
  especialista: new Set(['pedidos']),
  assistencia: new Set([])
};
// Quem atende às demandas vencidas de cada tipo (e por isso fica bloqueado quando elas passam do prazo)
export const RESPONDE_AGENDA = u => naUnidade(u) && podeAgenda(u);
