/* Regras de cuidado da mulher: um único arquivo usado pelo navegador (script comum) e pelo servidor
   (import em server.js). Expõe globalThis.REGRAS_CUIDADO.

   Fontes (consultadas em 24/11/2026):
   - Indicador C3 Cuidado na Gestação e Puerpério, nota metodológica do cofinanciamento federal da APS (SAPS/MS).
   - Indicador C7 Cuidado da Mulher na Prevenção do Câncer, nota metodológica (SAPS/MS).
   - Diretrizes Brasileiras para o Rastreamento do Câncer do Colo do Útero, parte I: DNA-HPV (INCA/MS, Conitec 977/2025).
   - Calendário de consultas de pré-natal do Ministério da Saúde (mensal até 28 semanas, quinzenal até 36, semanal depois).
   O número oficial dos indicadores é o calculado pelo Siaps a partir do PEC; aqui é um espelho para a equipe agir
   mulher por mulher. Limites clínicos marcados "validar" devem ser confirmados pela coordenação de saúde da mulher. */
(function (raiz) {
  'use strict';
  const DIA = 864e5, SEM = 7 * DIA, ANO = 365.25 * DIA;
  const ms = iso => Date.parse(String(iso).slice(0, 10) + 'T12:00:00Z');
  const isoDe = t => new Date(t).toISOString().slice(0, 10);
  const idadeEm = (nasc, agora) => Math.floor((agora - ms(nasc)) / ANO);

  /* ---------- Protocolos clínicos versionados (v1.18) ----------
     Cada regra que gera alerta, conduta ou indicador tem aqui: versão, data de vigência, fontes e os parâmetros que a
     regra usa. As funções abaixo leem os parâmetros deste catálogo (nenhum número clínico fica solto no código).
     Mudou o protocolo? Aumente a versão e ajuste os parâmetros: a validação anterior deixa de valer e a coordenação
     de saúde da mulher precisa validar de novo (Gestão > Protocolos). Cada alerta e cada registro gerado por uma
     regra guarda "id@versão", para saber depois qual regra estava em vigor. */
  const PROTOCOLOS = {
    'pa-gestacao': { nome: 'Pressão alta na gestação: nível do alerta', versao: '1.0', vigenteDesde: '2026-11-03',
      resumo: 'Atenção: 140/90 ou mais, ou sintoma sem pressão alta. Urgente: 160/110 ou mais, ou 140/90 ou mais com sintoma (dor de cabeça forte, vista embaçada, dor na boca do estômago, inchaço repentino, falta de ar).',
      parametros: { atencaoSist: 140, atencaoDiast: 90, urgenteSist: 160, urgenteDiast: 110 },
      fontes: ['Manual de Gestação de Alto Risco (Ministério da Saúde, 2022)', 'Caderneta da Gestante (Ministério da Saúde)'] },
    'calendario-prenatal': { nome: 'Calendário de consultas do pré-natal', versao: '1.0', vigenteDesde: '2026-11-24',
      resumo: 'Consulta mensal até 28 semanas, quinzenal de 28 a 36 semanas e semanal depois de 36 semanas.',
      parametros: { mensalAte: 28, quinzenalAte: 36, diasMensal: 28, diasQuinzenal: 14, diasSemanal: 7 },
      fontes: ['Calendário de consultas de pré-natal do Ministério da Saúde'] },
    'c3-gestacao': { nome: 'Indicador C3: cuidado na gestação e no puerpério', versao: '1.0', vigenteDesde: '2026-11-24',
      resumo: '11 boas práticas por gestação (100 pontos), como na nota metodológica do cofinanciamento federal da APS. O número oficial é o calculado pelo Siaps.',
      parametros: { semanaPrimeiraConsulta: 12, consultas: 7, afericoesPA: 7, pesoAltura: 7, visitasAcs: 3, semanaDtpa: 20, semanaTerceiroTri: 28, diasPuerperio: 42 },
      fontes: ['Nota metodológica do indicador C3 (SAPS/MS)'] },
    'c7-prevencao': { nome: 'Indicador C7: prevenção do câncer na mulher', versao: '1.0', vigenteDesde: '2026-11-24',
      resumo: 'Colo do útero de 25 a 64 anos (DNA-HPV em 5 anos ou citologia em 3), vacina HPV de 9 a 14 anos, consulta de saúde sexual e reprodutiva a partir de 14 anos e mamografia de 50 a 69 anos em 2 anos.',
      parametros: { coloIdadeMin: 25, coloIdadeMax: 64, hpvMeses: 60, citoMeses: 36, vacinaIdadeMin: 9, vacinaIdadeMax: 14, ssrIdadeMin: 14, ssrMeses: 12, mamaIdadeMin: 50, mamaIdadeMax: 69, mamaMeses: 24 },
      fontes: ['Nota metodológica do indicador C7 (SAPS/MS)', 'Diretrizes Brasileiras para o Rastreamento do Câncer do Colo do Útero, parte I: DNA-HPV (INCA/MS, 2025)'] },
    'dnahpv-conduta': { nome: 'Conduta pelo resultado do DNA-HPV', versao: '1.0', vigenteDesde: '2026-11-24',
      resumo: 'Negativo: repetir em 5 anos. HPV 16/18: colposcopia. Outros tipos oncogênicos: citologia; alterada, colposcopia; normal, repetir o DNA-HPV em 1 ano. Amostra inválida: repetir a coleta.',
      parametros: { repetirNegativoAnos: 5, repetirCitoNormalAnos: 1 },
      fontes: ['Diretrizes Brasileiras para o Rastreamento do Câncer do Colo do Útero, parte I: DNA-HPV (INCA/MS, 2025)'] },
    'epds': { nome: 'Triagem de depressão pós-parto (Escala de Edimburgo)', versao: '1.0', vigenteDesde: '2026-11-24',
      resumo: 'Item 10 positivo: avaliação no mesmo dia. Escore igual ou acima do ponto de corte: agendar avaliação.',
      parametros: { pontoDeCorte: 10 },
      fontes: ['Escala de Depressão Pós-Parto de Edimburgo, versão validada em português'] },
    'especializada-prazos': { nome: 'Encaminhamento à atenção especializada: prazos', versao: '1.0', vigenteDesde: '2026-12-17',
      resumo: 'Suspeita de câncer (mama ou colo do útero): diagnóstico em até 30 dias depois do pedido do exame. Câncer confirmado: tratamento em até 60 dias. Os outros encaminhamentos mostram os dias de espera, sem prazo legal.',
      parametros: { diagnosticoSuspeitaCancerDias: 30, tratamentoCancerDias: 60 },
      fontes: ['Lei nº 13.896/2019 (exames em até 30 dias na suspeita de câncer)', 'Lei nº 12.732/2012 (tratamento do câncer em até 60 dias)'] }
  };
  const P = id => PROTOCOLOS[id].parametros;
  const versaoProtocolo = id => id + '@' + PROTOCOLOS[id].versao;
  function classificarPA(s, d, sintoma) {
    const k = P('pa-gestacao'), alta = s >= k.atencaoSist || d >= k.atencaoDiast;
    if (s >= k.urgenteSist || d >= k.urgenteDiast) return 'urgente';
    if (sintoma && alta) return 'urgente';
    if (alta || sintoma) return 'atencao';
    return 'ok';
  }

  /* Registros de cuidado que a equipe faz no Conecta (espelho do PEC para acompanhar as boas práticas) */
  const TIPOS_CUIDADO = {
    consulta_prenatal: { nome: 'Consulta de pré-natal', quem: 'clinico', gest: true },
    visita_acs: { nome: 'Visita domiciliar do ACS', quem: 'acs' },
    vacina_dtpa: { nome: 'Vacina dTpa', quem: 'clinico', gest: true },
    teste_sifilis: { nome: 'Teste de sífilis', quem: 'clinico' },
    teste_hiv: { nome: 'Teste de HIV', quem: 'clinico' },
    teste_hepb: { nome: 'Teste de hepatite B', quem: 'clinico' },
    teste_hepc: { nome: 'Teste de hepatite C', quem: 'clinico' },
    odonto: { nome: 'Atendimento de saúde bucal', quem: 'bucal' },
    consulta_puerperal: { nome: 'Consulta de puerpério', quem: 'clinico' },
    consulta_ssr: { nome: 'Consulta de saúde sexual e reprodutiva', quem: 'clinico' },
    vacina_hpv: { nome: 'Vacina HPV', quem: 'clinico' },
    epds: { nome: 'Triagem de depressão pós-parto (EPDS)', quem: 'clinico' },
    planejamento: { nome: 'Planejamento reprodutivo', quem: 'clinico' },
    encaminhamento_esp: { nome: 'Encaminhamento à atenção especializada', quem: 'clinico' }
  };
  /* v1.18: encaminhamento acompanhado até o diagnóstico. O caso só sai da lista quando chega o diagnóstico, o tratamento
     ou o cancelamento. Motivos alinhados às ofertas de cuidado integrado (OCI) de ginecologia e oncologia. */
  const MOTIVOS_ESP = { mama: 'Alteração na mama (mamografia ou nódulo)', colo: 'Alteração no colo do útero (colposcopia)', sangramento: 'Sangramento uterino anormal', endometriose: 'Endometriose ou dor pélvica', alto_risco: 'Pré-natal de alto risco', gineco: 'Avaliação ginecológica especializada', outro: 'Outra especialidade' };
  const ETAPAS_ESP = { encaminhado: 'Encaminhada, aguardando vaga', agendado: 'Consulta ou exame marcado', realizado: 'Consulta ou exame feito, aguardando resultado', diagnostico: 'Diagnóstico definido', tratamento: 'Em tratamento', cancelado: 'Cancelado' };
  function situacaoEspecializada(c, agora) {
    const v = c.valor || {}, k = P('especializada-prazos');
    const fim = v.diagnosticoEm ? ms(v.diagnosticoEm) : null, aberto = !['diagnostico', 'tratamento', 'cancelado'].includes(v.etapa);
    const dias = Math.max(0, Math.floor(((fim || agora) - ms(c.data)) / DIA));
    const cancer = v.motivo === 'mama' || v.motivo === 'colo';
    const prazo = cancer ? k.diagnosticoSuspeitaCancerDias : null;
    return { aberto, dias, prazo, atrasado: !!prazo && aberto && dias > prazo, noPrazo: prazo ? (fim ? dias <= prazo : null) : null, protocolo: versaoProtocolo('especializada-prazos') };
  }
  const DESFECHOS_GESTACAO = { parto: 'Parto', aborto: 'Aborto', obito_fetal: 'Óbito fetal', outro: 'Outro desfecho' };
  const METODOS_PLANEJAMENTO = { diu_cobre: 'DIU de cobre', diu_hormonal: 'DIU hormonal', implante: 'Implante', injetavel: 'Injetável', pilula: 'Pílula', preservativo: 'Preservativo', laqueadura: 'Laqueadura', amamentacao: 'Amamentação exclusiva (LAM)', nenhum: 'Não deseja método agora', outro: 'Outro' };

  /* ---------- Gestação ----------
     Fim da gestação: data do desfecho; sem ela, 294 dias (42 semanas) após a DUM. Puerpério: 42 dias depois. */
  function gestacao(pac, agora) {
    const g = pac && pac.gestante; if (!g || !g.dum) return null;
    const dum = Number(g.dum); const fim = g.desfecho && g.desfecho.data ? ms(g.desfecho.data) : dum + 294 * DIA;
    const fimPuerperio = fim + 42 * DIA;
    const aborto = g.desfecho && g.desfecho.tipo === 'aborto';
    const fase = agora <= fim && !g.desfecho ? 'gestacao' : agora <= fimPuerperio && !aborto ? 'puerperio' : 'encerrada';
    const ref = Math.min(agora, fim); const dias = Math.max(0, Math.floor((ref - dum) / DIA));
    const sem = Math.floor(dias / 7);
    return { dum, dpp: dum + 280 * DIA, fim, fimPuerperio, fase, semanas: sem, dias: dias % 7, trimestre: sem < 14 ? 1 : sem < 28 ? 2 : 3,
      risco: g.risco || null, desfecho: g.desfecho || null, diasPuerperio: fase === 'puerperio' ? Math.floor((agora - fim) / DIA) : null };
  }
  const igEm = (g, t) => Math.floor((t - g.dum) / SEM); // semanas de gestação na data t

  /* Próxima consulta recomendada (calendário do MS): mensal até 28 semanas, quinzenal até 36, semanal até o parto */
  function proximaConsulta(g, cuidados) {
    if (!g || g.fase !== 'gestacao') return null;
    const ult = cuidados.filter(c => c.tipo === 'consulta_prenatal').map(c => ms(c.data)).sort((a, b) => b - a)[0];
    const k = P('calendario-prenatal'); const intervalo = g.semanas < k.mensalAte ? k.diasMensal : g.semanas < k.quinzenalAte ? k.diasQuinzenal : k.diasSemanal;
    return ult ? ult + intervalo * DIA : null;
  }

  /* ---------- Indicador C3: 11 boas práticas por gestação (100 pontos) ---------- */
  function avaliarC3(pac, cuidados, medidas, agora) {
    const g = gestacao(pac, agora); if (!g || g.fase === 'encerrada') return null;
    if (g.desfecho && g.desfecho.tipo === 'aborto') return null; // excluído do indicador pela nota
    const doPac = cuidados.filter(c => c.pac === undefined || c.pac === pac.id); const k = P('c3-gestacao');
    const naGest = t => t >= g.dum && t <= g.fim, noPuerp = t => t > g.fim && t <= g.fimPuerperio;
    const de = (tipo, f) => doPac.filter(c => c.tipo === tipo && f(ms(c.data)));
    const consultas = de('consulta_prenatal', naGest).sort((a, b) => ms(a.data) - ms(b.data));
    const primeira = consultas[0];
    const comPA = consultas.filter(c => c.valor && c.valor.pa).length + medidas.filter(m => m.origem === 'ubs' && naGest(m.at)).length;
    const comPeso = consultas.filter(c => c.valor && c.valor.peso && c.valor.altura).length;
    const visitasGest = primeira ? de('visita_acs', t => naGest(t) && t >= ms(primeira.data)).length : 0;
    const dtpa = de('vacina_dtpa', t => naGest(t) && igEm(g, t) >= k.semanaDtpa).length > 0;
    const tri1 = t => naGest(t) && igEm(g, t) < 14, tri3 = t => naGest(t) && igEm(g, t) >= k.semanaTerceiroTri;
    const tem = (tipo, f) => de(tipo, f).length > 0;
    const p = [
      { letra: 'A', pontos: 10, titulo: '1ª consulta até a ' + k.semanaPrimeiraConsulta + 'ª semana', feito: !!primeira && igEm(g, ms(primeira.data)) <= k.semanaPrimeiraConsulta, falta: primeira ? 'A 1ª consulta foi depois da 12ª semana' : g.semanas <= 12 ? 'Fazer a 1ª consulta até a 12ª semana' : 'Prazo da 12ª semana passou' },
      { letra: 'B', pontos: 9, titulo: k.consultas + ' ou mais consultas na gestação', feito: consultas.length >= k.consultas, falta: consultas.length + ' de ' + k.consultas + ' consultas' },
      { letra: 'C', pontos: 9, titulo: k.afericoesPA + ' ou mais aferições de pressão', feito: comPA >= k.afericoesPA, falta: comPA + ' de ' + k.afericoesPA + ' aferições' },
      { letra: 'D', pontos: 9, titulo: k.pesoAltura + ' ou mais registros de peso e altura', feito: comPeso >= k.pesoAltura, falta: comPeso + ' de ' + k.pesoAltura + ' registros' },
      { letra: 'E', pontos: 9, titulo: k.visitasAcs + ' ou mais visitas do ACS após a 1ª consulta', feito: visitasGest >= k.visitasAcs, falta: visitasGest + ' de ' + k.visitasAcs + ' visitas' },
      { letra: 'F', pontos: 9, titulo: 'Vacina dTpa a partir da 20ª semana', feito: dtpa, falta: g.semanas < 20 && g.fase === 'gestacao' ? 'Aplicar a partir da 20ª semana' : 'Sem registro' },
      { letra: 'G', pontos: 9, titulo: 'Testes de sífilis, HIV, hepatites B e C no 1º trimestre', feito: ['teste_sifilis', 'teste_hiv', 'teste_hepb', 'teste_hepc'].every(t => tem(t, tri1)), falta: 'Faltam: ' + ['teste_sifilis', 'teste_hiv', 'teste_hepb', 'teste_hepc'].filter(t => !tem(t, tri1)).map(t => TIPOS_CUIDADO[t].nome.replace('Teste de ', '')).join(', ') },
      { letra: 'H', pontos: 9, titulo: 'Testes de sífilis e HIV no 3º trimestre', feito: tem('teste_sifilis', tri3) && tem('teste_hiv', tri3), falta: g.semanas < 28 && g.fase === 'gestacao' ? 'A partir da 28ª semana' : 'Sem registro no 3º trimestre' },
      { letra: 'I', pontos: 9, titulo: 'Consulta no puerpério (até 42 dias)', feito: tem('consulta_puerperal', noPuerp), falta: g.fase === 'gestacao' ? 'Depois do parto' : 'Agendar a consulta de puerpério' },
      { letra: 'J', pontos: 9, titulo: 'Visita do ACS no puerpério', feito: tem('visita_acs', noPuerp), falta: g.fase === 'gestacao' ? 'Depois do parto' : 'Visita domiciliar pendente' },
      { letra: 'K', pontos: 9, titulo: 'Atendimento de saúde bucal na gestação', feito: tem('odonto', naGest), falta: 'Encaminhar à saúde bucal' }
    ];
    const pontos = p.reduce((s, x) => s + (x.feito ? x.pontos : 0), 0);
    return { gestacao: g, praticas: p, pontos, consultas: consultas.length, proximaConsulta: proximaConsulta(g, doPac), protocolo: versaoProtocolo('c3-gestacao') };
  }

  /* ---------- Indicador C7: prevenção do câncer (cada prática com a sua faixa etária) ---------- */
  function avaliarC7(pac, exames, cuidados, agora) {
    const idade = idadeEm(pac.nasc, agora); if (idade < 9 || idade > 69) return null;
    const exs = exames.filter(e => e.pac === undefined || e.pac === pac.id), cds = cuidados.filter(c => c.pac === undefined || c.pac === pac.id);
    const dentro = (iso, meses) => ms(iso) >= agora - meses * 30.44 * DIA;
    const p = [], k = P('c7-prevencao');
    if (idade >= k.coloIdadeMin && idade <= k.coloIdadeMax) p.push({ letra: 'A', pontos: 20, titulo: 'Rastreamento do colo do útero', feito: exs.some(e => (e.tipo === 'dnahpv' && dentro(e.data, k.hpvMeses)) || (e.tipo === 'citopatologico' && dentro(e.data, k.citoMeses))), falta: 'DNA-HPV nos últimos 5 anos ou citologia nos últimos 3' });
    if (idade >= k.vacinaIdadeMin && idade <= k.vacinaIdadeMax) p.push({ letra: 'B', pontos: 30, titulo: 'Vacina HPV (dose única)', feito: cds.some(c => c.tipo === 'vacina_hpv'), falta: 'Vacinar' });
    if (idade >= k.ssrIdadeMin) p.push({ letra: 'C', pontos: 30, titulo: 'Consulta de saúde sexual e reprodutiva no último ano', feito: cds.some(c => (c.tipo === 'consulta_ssr' || c.tipo === 'planejamento') && dentro(c.data, k.ssrMeses)), falta: 'Sem consulta nos últimos 12 meses' });
    if (idade >= k.mamaIdadeMin && idade <= k.mamaIdadeMax) p.push({ letra: 'D', pontos: 20, titulo: 'Mamografia nos últimos ' + (k.mamaMeses / 12) + ' anos', feito: exs.some(e => e.tipo === 'mamografia' && dentro(e.data, k.mamaMeses)), falta: 'Solicitar mamografia' });
    const max = p.reduce((s, x) => s + x.pontos, 0), pontos = p.reduce((s, x) => s + (x.feito ? x.pontos : 0), 0);
    return { idade, praticas: p, pontos, maximo: max, protocolo: versaoProtocolo('c7-prevencao') };
  }
  /* Indicadores da equipe no formato das notas: C3 = média dos pontos por gestante/puérpera;
     C7 = soma, por prática, de (pontos obtidos ÷ pessoas elegíveis). */
  function indicadoresEquipe(avsC3, avsC7) {
    const c3 = avsC3.length ? avsC3.reduce((s, a) => s + a.pontos, 0) / avsC3.length : null;
    let c7 = null;
    if (avsC7.length) { c7 = 0; for (const L of ['A', 'B', 'C', 'D']) { const eleg = avsC7.map(a => a.praticas.find(x => x.letra === L)).filter(Boolean); if (eleg.length) c7 += eleg.reduce((s, x) => s + (x.feito ? x.pontos : 0), 0) / eleg.length; } }
    const faixa = v => v === null ? null : v > 75 ? 'Ótimo' : v > 50 ? 'Bom' : v > 25 ? 'Suficiente' : 'Regular';
    return { c3, c7, faixaC3: faixa(c3), faixaC7: faixa(c7) };
  }

  /* ---------- DNA-HPV: conduta pelo resultado (Diretrizes INCA/MS 2025) — validar com a coordenação ----------
     negativo → repetir em 5 anos · HPV 16/18 → colposcopia · outros oncogênicos → citologia (de preferência no
     mesmo material): alterada → colposcopia; normal → repetir o DNA-HPV em 1 ano. */
  const RESULTADOS_HPV = { negativo: 'Não detectado', pos_16_18: 'Detectado: HPV 16 e/ou 18', pos_outros: 'Detectado: outros tipos oncogênicos', invalido: 'Amostra inválida' };
  function condutaHpv(exames, agora) {
    const doTipo = t => exames.filter(e => e.tipo === t && e.data).sort((a, b) => ms(b.data) - ms(a.data));
    const h = doTipo('dnahpv')[0]; if (!h || !h.hpv) return null;
    const depois = t => doTipo(t).filter(e => ms(e.data) >= ms(h.data)); const k = P('dnahpv-conduta');
    const colpo = depois('colposcopia')[0], cito = depois('citopatologico')[0];
    if (h.hpv === 'negativo') return { etapa: 'rotina', texto: 'DNA-HPV não detectado: repetir em ' + k.repetirNegativoAnos + ' anos.', proximo: ms(h.data) + k.repetirNegativoAnos * ANO, pendente: false, protocolo: versaoProtocolo('dnahpv-conduta') };
    if (h.hpv === 'invalido') return { etapa: 'repetir', texto: 'Amostra inválida: repetir a coleta.', pendente: true };
    if (h.hpv === 'pos_16_18') return colpo ? { etapa: 'colposcopia_feita', texto: 'Colposcopia registrada em ' + colpo.data.split('-').reverse().join('/') + '. Seguir a conduta do laudo.', pendente: colpo.conclusao === 'aguardando' } : { etapa: 'colposcopia', texto: 'HPV 16/18 detectado: encaminhar para colposcopia.', pendente: true };
    if (!cito || cito.conclusao === 'aguardando') return { etapa: 'citologia', texto: 'Outros tipos oncogênicos: fazer a citologia (de preferência no mesmo material) e aguardar o resultado.', pendente: true };
    if (cito.conclusao === 'alterado') return colpo ? { etapa: 'colposcopia_feita', texto: 'Citologia alterada e colposcopia registrada. Seguir a conduta do laudo.', pendente: colpo.conclusao === 'aguardando' } : { etapa: 'colposcopia', texto: 'Citologia alterada: encaminhar para colposcopia.', pendente: true };
    return { etapa: 'repetir_1_ano', texto: 'Citologia normal: repetir o DNA-HPV em ' + (k.repetirCitoNormalAnos === 1 ? '1 ano' : k.repetirCitoNormalAnos + ' anos') + '.', proximo: ms(h.data) + k.repetirCitoNormalAnos * ANO, pendente: agora >= ms(h.data) + k.repetirCitoNormalAnos * ANO, protocolo: versaoProtocolo('dnahpv-conduta') };
  }

  /* ---------- Escala de Edimburgo (EPDS): só o escore total (0 a 30) e o item 10 são registrados ----------
     A equipe aplica a versão oficial em português. Ponto de corte usado no Brasil: 10 ou mais (validar). */
  function interpretarEpds(escore, item10) {
    const e = Number(escore), i = Number(item10 || 0);
    if (!(e >= 0 && e <= 30)) return null;
    if (i > 0) return { nivel: 'urgente', texto: 'Resposta positiva no item 10 (pensamentos de se machucar): avaliação no mesmo dia.' };
    const corte = P('epds').pontoDeCorte;
    if (e >= corte) return { nivel: 'atencao', texto: 'Escore ' + corte + ' ou mais: sugere depressão pós-parto. Agendar avaliação com a equipe.' };
    return { nivel: 'ok', texto: 'Escore abaixo do ponto de corte. Repetir se houver sinais de sofrimento.' };
  }

  raiz.REGRAS_CUIDADO = { PROTOCOLOS, versaoProtocolo, classificarPA, MOTIVOS_ESP, ETAPAS_ESP, situacaoEspecializada, TIPOS_CUIDADO, DESFECHOS_GESTACAO, METODOS_PLANEJAMENTO, RESULTADOS_HPV, gestacao, proximaConsulta, avaliarC3, avaliarC7, indicadoresEquipe, condutaHpv, interpretarEpds, isoDe, ms };
})(typeof globalThis !== 'undefined' ? globalThis : this);
