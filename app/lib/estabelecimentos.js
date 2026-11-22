// Estabelecimentos públicos de saúde (SUS) de Tabira e Solidão.
// Fonte: CNES/DataSUS, competência out/2026, consultado em 21/11/2026 pelos guias públicos
// guia.agendarconsulta.com (endereço, telefone, horário, serviços, coordenadas) e meupostinho.com.br (equipes/INE).
// Telefones e horários são os informados ao CNES pela própria rede municipal: confirme antes de ir.
// Estabelecimentos privados (clínicas, laboratórios e o SAMED) não entram nesta lista.

export const FONTE_ESTABELECIMENTOS = 'CNES/DataSUS, competência out/2026 (consulta em 21/11/2026)';

export const TIPOS_ESTABELECIMENTO = {
  ubs: 'Unidade de Saúde da Família',
  posto: 'Posto de saúde',
  hospital: 'Hospital',
  mista: 'Unidade mista (hospital e urgência)',
  caps: 'Saúde mental (CAPS)',
  especialidades: 'Especialidades e exames',
  odonto: 'Saúde bucal especializada',
  reabilitacao: 'Fisioterapia e reabilitação',
  emulti: 'Equipe multiprofissional (eMulti)',
  academia: 'Academia da Saúde',
};
// Ordem de exibição dos grupos
export const ORDEM_TIPOS = ['ubs', 'posto', 'hospital', 'mista', 'especialidades', 'caps', 'odonto', 'reabilitacao', 'emulti', 'academia'];

export const MUNICIPIOS = {
  '2614600': {
    nome: 'Tabira',
    contatos: [
      { nome: 'Prefeitura de Tabira', endereco: 'Rua Albertina Xavier Pires, 239, Centro, CEP 56780-000', telefones: ['(87) 3847-1163'], site: 'https://tabira.pe.gov.br' },
    ],
  },
  '2614402': {
    nome: 'Solidão',
    contatos: [
      { nome: 'Secretaria Municipal de Saúde de Solidão', endereco: 'Rua Luiz Carolino de Siqueira, S/N, Centro, CEP 56795-000', telefones: ['(87) 3830-1126', '(87) 3830-1140'] },
      { nome: 'Prefeitura de Solidão', endereco: 'Rua Luiz Carolino de Siqueira, 184, Centro, CEP 56795-000', telefones: ['(87) 3830-1115', '(87) 3830-1117', '(87) 3830-1140'], email: 'prefeituradesolidao@hotmail.com', site: 'https://solidao.pe.gov.br' },
    ],
  },
};

const SEG_SEX = (manha, tarde) => 'Segunda a sexta, ' + manha + (tarde ? ' e ' + tarde : '');
const ESF = ['Saúde da Família', 'Saúde bucal', 'Vacinação', 'Pré-natal', 'Teleconsulta'];
const ESF_TB = ['Saúde da Família', 'Saúde bucal', 'Vacinação', 'Pré-natal', 'Tuberculose: diagnóstico e tratamento', 'Teleconsulta'];
const APS = ['Atenção primária', 'Vacinação', 'Pré-natal, parto e nascimento', 'Tuberculose: diagnóstico e tratamento', 'Telessaúde'];
const eq = (ine, nome, tipo) => ({ ine, nome, tipo });
const TAB = '2614600', SOL = '2614402';

export const ESTABELECIMENTOS = [
  // ---------------- Tabira: Saúde da Família ----------------
  { cnes: '7460589', nome: "ESF Caixa D'Água", tipo: 'ubs', ibge: TAB, endereco: 'Rua Manoel Andrelino Nogueira, 354', bairro: "Caixa D'Água", cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ESF, equipes: [eq('0001516248', 'ESF Caixa D\'Água', 'Saúde da Família'), eq('0002116065', 'ESB Caixa D\'Água', 'Saúde Bucal')], coords: [-7.5854511, -37.5412946] },
  { cnes: '2635631', nome: 'ESF Centro 01', tipo: 'ubs', ibge: TAB, endereco: 'Rua Jojo Cordeiro, S/N', bairro: 'Centro', cep: '56780-000', telefones: ['(87) 3847-1287'], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ESF.concat('Coleta de exames'), equipes: [eq('0000159581', 'ESF Centro 01', 'Saúde da Família'), eq('0002001160', 'ESB Centro I', 'Saúde Bucal')], coords: [-7.591, -37.539] },
  { cnes: '6735371', nome: 'ESF Fátima I', tipo: 'ubs', ibge: TAB, endereco: 'Rua Neco Pereira, S/N', bairro: 'Fátima I', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ESF, equipes: [eq('0000159611', 'ESF Bairro de Fátima I', 'Saúde da Família'), eq('0002074222', 'USB Fátima I', 'Saúde Bucal')], coords: [-7.5807292, -37.5349696] },
  { cnes: '2348543', nome: 'ESF Fátima II', tipo: 'ubs', ibge: TAB, endereco: 'Rua José Ricardo do Nascimento, S/N', bairro: 'Cohab', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ESF_TB, equipes: [eq('0000159557', 'ESF Bairro de Fátima', 'Saúde da Família'), eq('0001736663', 'USB Bairro de Fátima', 'Saúde Bucal')], coords: [-7.583241792, -37.534210682] },
  { cnes: '7716192', nome: 'ESF Granja', tipo: 'ubs', ibge: TAB, endereco: 'Rua Quitéria Martins Cordeiro, 138', bairro: 'Granja', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: APS, equipes: [eq('0001574051', 'ESF Granja', 'Saúde da Família'), eq('0002105225', 'ESB Granja', 'Saúde Bucal')], coords: [-7.59483379, -37.537837029] },
  { cnes: '2348535', nome: 'ESF Ilha do Rato', tipo: 'ubs', ibge: TAB, endereco: 'Sítio Ilha do Rato, S/N', bairro: 'Zona rural', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ESF, equipes: [eq('0000159549', 'USF Ilha do Rato', 'Saúde da Família'), eq('0001736299', 'USB Ilha do Rato', 'Saúde Bucal')], coords: [-7.487750182, -37.579679489] },
  { cnes: '2348551', nome: 'ESF João Cordeiro', tipo: 'ubs', ibge: TAB, endereco: 'Rua Antônio Cordeiro da Silva, S/N', bairro: 'João Cordeiro', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: APS, equipes: [eq('0000159565', 'USF Bairro João Cordeiro', 'Saúde da Família'), eq('0001736523', 'USB Bairro João Cordeiro', 'Saúde Bucal')], coords: [-7.5991307, -37.5354376] },
  { cnes: '0415456', nome: 'ESF Jureminha', tipo: 'ubs', ibge: TAB, endereco: 'Rua Patrício Alves Pequeno, 307', bairro: 'Jureminha', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ESF_TB, equipes: [eq('0002135833', 'USF Jureminha', 'Saúde da Família'), eq('0002105233', 'USB Jureminha', 'Saúde Bucal')], coords: [-7.6017185, -37.5386156] },
  { cnes: '0457051', nome: 'ESF Missões', tipo: 'ubs', ibge: TAB, endereco: 'Rua Antônio Pereira Amorim, S/N', bairro: 'Missões', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ['Saúde da Família', 'Saúde bucal', 'Vacinação', 'Teleconsulta'], equipes: [eq('0002148323', 'USF do Bairro das Missões', 'Saúde da Família'), eq('0002116073', 'ESB do Bairro das Missões', 'Saúde Bucal')], coords: [-7.585709106, -37.537407875] },
  { cnes: '3264394', nome: 'ESF Pocinhos', tipo: 'ubs', ibge: TAB, endereco: 'Sítio Pocinhos dos Nunes, S/N', bairro: 'Zona rural', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '13h às 16h'), servicos: ESF, equipes: [eq('0002278847', 'ESF Pocinhos', 'Saúde da Família'), eq('0002281910', 'ESB Pocinhos', 'Saúde Bucal')], coords: [-7.559929234, -37.54832983] },
  { cnes: '2348519', nome: 'ESF Povoado de Borborema', tipo: 'ubs', ibge: TAB, endereco: 'Rua Central, S/N, Povoado de Borborema', bairro: 'Zona rural', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ESF_TB, equipes: [eq('0000159522', 'USF Povoado de Borborema', 'Saúde da Família'), eq('0001735233', 'USB Povoado de Borborema', 'Saúde Bucal')], coords: [-7.489345781, -37.530026436] },
  { cnes: '2348527', nome: 'ESF Povoado de Brejinho', tipo: 'ubs', ibge: TAB, endereco: 'Rua Central, S/N, Povoado de Brejinho', bairro: 'Distrito', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: APS, equipes: [eq('0000159530', 'USF Povoado de Brejinho', 'Saúde da Família'), eq('0001736140', 'USB Povoado de Brejinho', 'Saúde Bucal')], coords: [-7.581433838, -37.476317883] },
  { cnes: '2348578', nome: 'ESF Riacho do Gado', tipo: 'ubs', ibge: TAB, endereco: 'Rua Dom Mota, S/N', bairro: 'Riacho do Gado', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ['Atenção primária', 'Vacinação', 'Pré-natal, parto e nascimento', 'Telessaúde'], equipes: [eq('0000159573', 'USF Povoado Riacho do Gado', 'Saúde da Família'), eq('0001734539', 'USB Povoado Riacho do Gado', 'Saúde Bucal')], coords: [-7.616634406, -37.544660568] },
  { cnes: '2703513', nome: 'ESF Viturino Gomes', tipo: 'ubs', ibge: TAB, endereco: 'Rua José Ângelo de Assunção, S/N', bairro: 'Vitorino Gomes', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ESF_TB, equipes: [eq('0000159603', 'USF Bairro Viturino Gomes', 'Saúde da Família'), eq('0002026686', 'ESB Viturino Gomes', 'Saúde Bucal')], coords: [-7.590516073, -37.54390955] },
  // ---------------- Tabira: outros serviços ----------------
  { cnes: '2712733', nome: 'Posto de Saúde de Campos Novos', tipo: 'posto', ibge: TAB, endereco: 'Povoado de Campos Novos, 20', bairro: 'Zona rural', cep: '56780-000', telefones: [], horario: null, servicos: ['Atendimento ambulatorial'], equipes: [], coords: null },
  { cnes: '7284888', nome: 'Amigo do Peito de Tabira', tipo: 'posto', ibge: TAB, endereco: 'Rua Albertina Xavier Pires, 239', bairro: 'Centro', cep: '56780-000', telefones: ['(87) 3847-2722'], horario: null, servicos: ['Atendimento ambulatorial'], equipes: [], coords: null },
  { cnes: '2348497', nome: 'Hospital Dr. Luiz José da Silva Neto', tipo: 'hospital', ibge: TAB, endereco: 'Avenida Raimundo Ferreira, 167', bairro: 'Centro', cep: '56780-000', telefones: ['(81) 3847-1034'], telefoneObs: 'O CNES registra o DDD 81; em Tabira o DDD é 87. Confirme o número.', horario: null, servicos: ['Parto', 'Pré-natal', 'Mamografia', 'Ultrassonografia', 'Estabilização de paciente grave', 'Raio X', 'Eletrocardiograma', 'Eletroencefalograma', 'Exames de laboratório'], equipes: [], coords: [-7.596514072, -37.54077673] },
  { cnes: '5507189', nome: 'Ambulatório Médico de Especialidades', tipo: 'especialidades', ibge: TAB, endereco: 'Rua Albertina Xavier Pires, 221', bairro: 'Centro', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 17h'), servicos: ['Ultrassonografia', 'Eletrocardiograma', 'Teste ergométrico', 'Exames do aparelho digestivo', 'Atendimento psicossocial'], equipes: [], coords: [-7.5901831, -37.5408763] },
  { cnes: '6799426', nome: 'CAPS I Renascer', tipo: 'caps', ibge: TAB, endereco: 'Rodovia PE-304, S/N', bairro: 'Sítio Pocinhos', cep: '56780-000', telefones: ['(87) 3847-2722'], horario: SEG_SEX('7h às 17h'), servicos: ['Atendimento psicossocial', 'Tratamento do fumante'], equipes: [], coords: [-7.559652708, -37.54150629] },
  { cnes: '7295758', nome: 'CEO Dr. Aline Cândida dos A. Jucá Cordeiro', tipo: 'odonto', ibge: TAB, endereco: 'Avenida Raimundo Ferreira, 167', bairro: 'Centro', cep: '56780-000', telefones: ['(87) 3847-2722'], horario: 'Segunda a sexta, 7h às 17h; sábado, 7h às 12h', servicos: ['Saúde bucal especializada', 'Atendimento à pessoa com deficiência', 'Cirurgia oral', 'Dentística', 'Radiologia odontológica', 'Prótese dentária'], equipes: [], coords: [-7.596620419, -37.540798187] },
  { cnes: '7295731', nome: 'Clínica de Fisioterapia Antônio Tota do Nascimento', tipo: 'reabilitacao', ibge: TAB, endereco: 'Avenida Raimundo Ferreira, 167', bairro: 'Centro', cep: '56780-000', telefones: ['(87) 3847-2722'], horario: SEG_SEX('7h às 17h'), servicos: ['Fisioterapia cardiorrespiratória', 'Fisioterapia neurológica', 'Fisioterapia musculoesquelética', 'Fisioterapia em oftalmologia', 'Promoção da saúde'], equipes: [], coords: [-7.59657788, -37.540755272] },
  { cnes: '7496818', nome: 'eMulti Complementar de Tabira I', tipo: 'emulti', ibge: TAB, endereco: 'Avenida Raimundo Ferreira, 167', bairro: 'Centro', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ['Atenção multiprofissional', 'Fisioterapia obstétrica e neonatal', 'Fisioterapia cardiorrespiratória', 'Fisioterapia neurológica', 'Consulta ambulatorial'], equipes: [], coords: [-7.595748375, -37.54049778] },
  { cnes: '4225449', nome: 'eMulti Complementar de Tabira II', tipo: 'emulti', ibge: TAB, endereco: 'Avenida Raimundo Ferreira, S/N', bairro: 'Centro', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '13h às 16h'), servicos: ['Atenção multiprofissional', 'Fisioterapia obstétrica e neonatal', 'Fisioterapia cardiorrespiratória', 'Consulta ambulatorial'], equipes: [], coords: [-7.59923654, -37.541270256] },
  { cnes: '8111111', nome: 'eMulti Estratégica de Tabira', tipo: 'emulti', ibge: TAB, endereco: 'Avenida Raimundo Ferreira, S/N', bairro: 'Centro', cep: '56780-000', telefones: [], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ['Atenção multiprofissional', 'Fisioterapia obstétrica e neonatal', 'Fisioterapia em oncologia', 'Consulta ambulatorial'], equipes: [], coords: [-7.591047814, -37.540261745] },
  { cnes: '6874762', nome: 'Academia da Saúde de Tabira', tipo: 'academia', ibge: TAB, endereco: 'Rua Bom Jesus, 167', bairro: 'São Pedro', cep: '56780-000', telefones: ['(87) 3847-2722'], horario: SEG_SEX('7h às 12h', '14h às 17h'), servicos: ['Atividade física orientada', 'Promoção da saúde'], equipes: [], coords: [-7.584305291, -37.536485195] },
  { cnes: '0374954', nome: 'Academia da Saúde Riacho do Gado', tipo: 'academia', ibge: TAB, endereco: 'Rua Dom Mota, S/N', bairro: 'Riacho do Gado', cep: '56780-000', telefones: [], horario: SEG_SEX('6h às 9h', '16h às 21h'), servicos: ['Atividade física orientada', 'Promoção da saúde'], equipes: [], coords: [-7.6182468, -37.5459011] },
  // ---------------- Solidão ----------------
  { cnes: '2714701', nome: 'ESF Centro', tipo: 'ubs', ibge: SOL, endereco: 'Avenida Fidéles Nobre, S/N', bairro: 'Riacho Verde', cep: '56795-000', telefones: ['(87) 3830-1117'], horario: SEG_SEX('8h às 16h'), servicos: ['Saúde da Família', 'Saúde bucal', 'Atenção multiprofissional', 'Vacinação', 'Pré-natal', 'Teleconsulta'], equipes: [], coords: [-7.601156, -37.6545389] },
  { cnes: '6513484', nome: 'ESF Pelo Sinal', tipo: 'ubs', ibge: SOL, endereco: 'Povoado de Pelo Sinal, 100', bairro: 'Zona rural', cep: '56795-000', telefones: [], horario: SEG_SEX('8h às 16h'), servicos: ['Saúde da Família', 'Saúde bucal', 'Atenção multiprofissional', 'Vacinação', 'Pré-natal', 'Teleconsulta'], equipes: [], coords: [-7.63052, -37.652572] },
  { cnes: '2714884', nome: 'ESF São Francisco', tipo: 'ubs', ibge: SOL, endereco: 'Povoado São Francisco, S/N', bairro: 'Zona rural', cep: '56795-000', telefones: ['(87) 3847-1596'], horario: SEG_SEX('8h às 16h'), servicos: ['Saúde da Família', 'Saúde bucal', 'Atenção multiprofissional', 'Vacinação', 'Pré-natal', 'Teleconsulta'], equipes: [], coords: [-7.553553, -37.708438] },
  { cnes: '2639300', nome: 'Unidade Mista Maria Jesuíno da Silva', tipo: 'mista', ibge: SOL, endereco: 'Rua Luiz Carolino de Siqueira, S/N', bairro: 'Centro', cep: '56795-000', telefones: ['(87) 3830-1117'], horario: null, servicos: ['Urgência (sala de estabilização)', 'Internação', 'Sala de parto normal', 'Mamografia', 'Preventivo (citopatológico)', 'Raio X', 'Eletrocardiograma', 'Exames de laboratório', 'Fisioterapia', 'Saúde bucal', 'Atendimento psicossocial'], equipes: [], coords: [-7.600726, -37.650301] },
  { cnes: '7498225', nome: 'eMulti Estratégica de Solidão', tipo: 'emulti', ibge: SOL, endereco: 'Rua Jesuíno Pereira, 19', bairro: 'Centro', cep: '56795-000', telefones: ['(87) 3830-1225'], horario: 'Segunda a quinta, 8h às 12h; sexta, 8h às 16h', servicos: ['Atenção multiprofissional', 'Terapias especiais', 'Reabilitação', 'Promoção da saúde'], equipes: [], coords: [-7.600153, -37.652886] },
  { cnes: '7742061', nome: 'Academia da Saúde de Solidão', tipo: 'academia', ibge: SOL, endereco: 'Rua Eliseu Luiz de Lima, S/N', bairro: 'Riacho Verde', cep: '56795-000', telefones: ['(87) 3830-1225'], horario: SEG_SEX('8h às 16h'), servicos: ['Atividade física orientada', 'Promoção da saúde'], equipes: [], coords: [-7.601917, -37.646029] },
  { cnes: '7281315', nome: 'Polo Academia da Saúde de Solidão', tipo: 'academia', ibge: SOL, endereco: 'Rua Eliseu Luiz de Lima, 100', bairro: 'Riacho Verde', cep: '56795-000', telefones: [], horario: 'Segunda e sexta, 7h às 21h', servicos: ['Atividade física orientada', 'Promoção da saúde'], equipes: [], coords: [-7.600284, -37.650114] },
].map(e => ({ ...e, municipio: MUNICIPIOS[e.ibge].nome }));

export const estabelecimentoPorCnes = cnes => ESTABELECIMENTOS.find(e => e.cnes === cnes) || null;
