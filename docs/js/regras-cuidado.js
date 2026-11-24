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
    planejamento: { nome: 'Planejamento reprodutivo', quem: 'clinico' }
  };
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
    const intervalo = g.semanas < 28 ? 28 : g.semanas < 36 ? 14 : 7;
    return ult ? ult + intervalo * DIA : null;
  }

  /* ---------- Indicador C3: 11 boas práticas por gestação (100 pontos) ---------- */
  function avaliarC3(pac, cuidados, medidas, agora) {
    const g = gestacao(pac, agora); if (!g || g.fase === 'encerrada') return null;
    if (g.desfecho && g.desfecho.tipo === 'aborto') return null; // excluído do indicador pela nota
    const doPac = cuidados.filter(c => c.pac === undefined || c.pac === pac.id);
    const naGest = t => t >= g.dum && t <= g.fim, noPuerp = t => t > g.fim && t <= g.fimPuerperio;
    const de = (tipo, f) => doPac.filter(c => c.tipo === tipo && f(ms(c.data)));
    const consultas = de('consulta_prenatal', naGest).sort((a, b) => ms(a.data) - ms(b.data));
    const primeira = consultas[0];
    const comPA = consultas.filter(c => c.valor && c.valor.pa).length + medidas.filter(m => m.origem === 'ubs' && naGest(m.at)).length;
    const comPeso = consultas.filter(c => c.valor && c.valor.peso && c.valor.altura).length;
    const visitasGest = primeira ? de('visita_acs', t => naGest(t) && t >= ms(primeira.data)).length : 0;
    const dtpa = de('vacina_dtpa', t => naGest(t) && igEm(g, t) >= 20).length > 0;
    const tri1 = t => naGest(t) && igEm(g, t) < 14, tri3 = t => naGest(t) && igEm(g, t) >= 28;
    const tem = (tipo, f) => de(tipo, f).length > 0;
    const p = [
      { letra: 'A', pontos: 10, titulo: '1ª consulta até a 12ª semana', feito: !!primeira && igEm(g, ms(primeira.data)) <= 12, falta: primeira ? 'A 1ª consulta foi depois da 12ª semana' : g.semanas <= 12 ? 'Fazer a 1ª consulta até a 12ª semana' : 'Prazo da 12ª semana passou' },
      { letra: 'B', pontos: 9, titulo: '7 ou mais consultas na gestação', feito: consultas.length >= 7, falta: consultas.length + ' de 7 consultas' },
      { letra: 'C', pontos: 9, titulo: '7 ou mais aferições de pressão', feito: comPA >= 7, falta: comPA + ' de 7 aferições' },
      { letra: 'D', pontos: 9, titulo: '7 ou mais registros de peso e altura', feito: comPeso >= 7, falta: comPeso + ' de 7 registros' },
      { letra: 'E', pontos: 9, titulo: '3 ou mais visitas do ACS após a 1ª consulta', feito: visitasGest >= 3, falta: visitasGest + ' de 3 visitas' },
      { letra: 'F', pontos: 9, titulo: 'Vacina dTpa a partir da 20ª semana', feito: dtpa, falta: g.semanas < 20 && g.fase === 'gestacao' ? 'Aplicar a partir da 20ª semana' : 'Sem registro' },
      { letra: 'G', pontos: 9, titulo: 'Testes de sífilis, HIV, hepatites B e C no 1º trimestre', feito: ['teste_sifilis', 'teste_hiv', 'teste_hepb', 'teste_hepc'].every(t => tem(t, tri1)), falta: 'Faltam: ' + ['teste_sifilis', 'teste_hiv', 'teste_hepb', 'teste_hepc'].filter(t => !tem(t, tri1)).map(t => TIPOS_CUIDADO[t].nome.replace('Teste de ', '')).join(', ') },
      { letra: 'H', pontos: 9, titulo: 'Testes de sífilis e HIV no 3º trimestre', feito: tem('teste_sifilis', tri3) && tem('teste_hiv', tri3), falta: g.semanas < 28 && g.fase === 'gestacao' ? 'A partir da 28ª semana' : 'Sem registro no 3º trimestre' },
      { letra: 'I', pontos: 9, titulo: 'Consulta no puerpério (até 42 dias)', feito: tem('consulta_puerperal', noPuerp), falta: g.fase === 'gestacao' ? 'Depois do parto' : 'Agendar a consulta de puerpério' },
      { letra: 'J', pontos: 9, titulo: 'Visita do ACS no puerpério', feito: tem('visita_acs', noPuerp), falta: g.fase === 'gestacao' ? 'Depois do parto' : 'Visita domiciliar pendente' },
      { letra: 'K', pontos: 9, titulo: 'Atendimento de saúde bucal na gestação', feito: tem('odonto', naGest), falta: 'Encaminhar à saúde bucal' }
    ];
    const pontos = p.reduce((s, x) => s + (x.feito ? x.pontos : 0), 0);
    return { gestacao: g, praticas: p, pontos, consultas: consultas.length, proximaConsulta: proximaConsulta(g, doPac) };
  }

  /* ---------- Indicador C7: prevenção do câncer (cada prática com a sua faixa etária) ---------- */
  function avaliarC7(pac, exames, cuidados, agora) {
    const idade = idadeEm(pac.nasc, agora); if (idade < 9 || idade > 69) return null;
    const exs = exames.filter(e => e.pac === undefined || e.pac === pac.id), cds = cuidados.filter(c => c.pac === undefined || c.pac === pac.id);
    const dentro = (iso, meses) => ms(iso) >= agora - meses * 30.44 * DIA;
    const p = [];
    if (idade >= 25 && idade <= 64) p.push({ letra: 'A', pontos: 20, titulo: 'Rastreamento do colo do útero', feito: exs.some(e => (e.tipo === 'dnahpv' && dentro(e.data, 60)) || (e.tipo === 'citopatologico' && dentro(e.data, 36))), falta: 'DNA-HPV nos últimos 5 anos ou citologia nos últimos 3' });
    if (idade >= 9 && idade <= 14) p.push({ letra: 'B', pontos: 30, titulo: 'Vacina HPV (dose única)', feito: cds.some(c => c.tipo === 'vacina_hpv'), falta: 'Vacinar' });
    if (idade >= 14) p.push({ letra: 'C', pontos: 30, titulo: 'Consulta de saúde sexual e reprodutiva no último ano', feito: cds.some(c => (c.tipo === 'consulta_ssr' || c.tipo === 'planejamento') && dentro(c.data, 12)), falta: 'Sem consulta nos últimos 12 meses' });
    if (idade >= 50 && idade <= 69) p.push({ letra: 'D', pontos: 20, titulo: 'Mamografia nos últimos 2 anos', feito: exs.some(e => e.tipo === 'mamografia' && dentro(e.data, 24)), falta: 'Solicitar mamografia' });
    const max = p.reduce((s, x) => s + x.pontos, 0), pontos = p.reduce((s, x) => s + (x.feito ? x.pontos : 0), 0);
    return { idade, praticas: p, pontos, maximo: max };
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
    const depois = t => doTipo(t).filter(e => ms(e.data) >= ms(h.data));
    const colpo = depois('colposcopia')[0], cito = depois('citopatologico')[0];
    if (h.hpv === 'negativo') return { etapa: 'rotina', texto: 'DNA-HPV não detectado: repetir em 5 anos.', proximo: ms(h.data) + 5 * ANO, pendente: false };
    if (h.hpv === 'invalido') return { etapa: 'repetir', texto: 'Amostra inválida: repetir a coleta.', pendente: true };
    if (h.hpv === 'pos_16_18') return colpo ? { etapa: 'colposcopia_feita', texto: 'Colposcopia registrada em ' + colpo.data.split('-').reverse().join('/') + '. Seguir a conduta do laudo.', pendente: colpo.conclusao === 'aguardando' } : { etapa: 'colposcopia', texto: 'HPV 16/18 detectado: encaminhar para colposcopia.', pendente: true };
    if (!cito || cito.conclusao === 'aguardando') return { etapa: 'citologia', texto: 'Outros tipos oncogênicos: fazer a citologia (de preferência no mesmo material) e aguardar o resultado.', pendente: true };
    if (cito.conclusao === 'alterado') return colpo ? { etapa: 'colposcopia_feita', texto: 'Citologia alterada e colposcopia registrada. Seguir a conduta do laudo.', pendente: colpo.conclusao === 'aguardando' } : { etapa: 'colposcopia', texto: 'Citologia alterada: encaminhar para colposcopia.', pendente: true };
    return { etapa: 'repetir_1_ano', texto: 'Citologia normal: repetir o DNA-HPV em 1 ano.', proximo: ms(h.data) + ANO, pendente: agora >= ms(h.data) + ANO };
  }

  /* ---------- Escala de Edimburgo (EPDS): só o escore total (0 a 30) e o item 10 são registrados ----------
     A equipe aplica a versão oficial em português. Ponto de corte usado no Brasil: 10 ou mais (validar). */
  function interpretarEpds(escore, item10) {
    const e = Number(escore), i = Number(item10 || 0);
    if (!(e >= 0 && e <= 30)) return null;
    if (i > 0) return { nivel: 'urgente', texto: 'Resposta positiva no item 10 (pensamentos de se machucar): avaliação no mesmo dia.' };
    if (e >= 10) return { nivel: 'atencao', texto: 'Escore 10 ou mais: sugere depressão pós-parto. Agendar avaliação com a equipe.' };
    return { nivel: 'ok', texto: 'Escore abaixo do ponto de corte. Repetir se houver sinais de sofrimento.' };
  }

  raiz.REGRAS_CUIDADO = { TIPOS_CUIDADO, DESFECHOS_GESTACAO, METODOS_PLANEJAMENTO, RESULTADOS_HPV, gestacao, proximaConsulta, avaliarC3, avaliarC7, indicadoresEquipe, condutaHpv, interpretarEpds, isoDe, ms };
})(typeof globalThis !== 'undefined' ? globalThis : this);
