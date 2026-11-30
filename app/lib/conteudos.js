// Conteúdos educativos padrão do Portal da Cidadã (linguagem simples).
// A coordenação revisa e edita em Gestão > Conteúdos; a versão editada fica no banco.
/*   v1.5 (21/11/2026): 11 folhetos novos, cada um com as fontes oficiais consultadas (campo fontes).
   Base: Caderneta da Gestante e orientações do Ministério da Saúde e do INCA (rastreamento
   de mama e colo do útero, revisados em 2025), Lei Maria da Penha (11.340/2006) e
   Lei do Minuto Seguinte (12.845/2013). Revisar com a coordenação de saúde da mulher. */
export const CONTEUDOS_PADRAO = [
  { id: 'gravidez-alerta', titulo: 'Sinais de alerta na gravidez', resumo: 'Quando procurar a maternidade sem esperar a consulta.', corpo: [
    'Procure a maternidade ou o pronto-atendimento, ou ligue 192 (SAMU), se tiver:',
    ['Sangramento pela vagina', 'Perda de líquido pela vagina', 'Dor de cabeça forte, vista embaçada ou pontos de luz', 'Inchaço de repente no rosto ou nas mãos', 'Febre', 'Dor forte na barriga', 'O bebê mexendo bem menos que o normal', 'Contrações antes de 37 semanas', 'Convulsão ou desmaio'],
    'Não espere a próxima consulta. Leve o cartão da gestante.'] },
  { id: 'prenatal', titulo: 'Pré-natal', resumo: 'Por que começar cedo e ir a todas as consultas.', corpo: [
    'Comece o pré-natal assim que souber da gravidez, de preferência nas primeiras 12 semanas. Vá a todas as consultas que a equipe marcar, mesmo se estiver se sentindo bem.',
    'No pré-natal você faz exames, toma as vacinas da gestação, mede a pressão e acompanha o crescimento do bebê. Leve sempre o cartão da gestante.',
    'Em Pernambuco, o programa Colo de Mãe acompanha as gestantes. A inscrição é pelo aplicativo PE.GOV ou pelo telefone 155. Pergunte à sua equipe.'] },
  { id: 'puerperio', titulo: 'Depois do parto: corpo e emoções', resumo: 'Tristeza que não passa merece cuidado.', corpo: [
    'Faça a consulta de puerpério na primeira semana depois do parto e leve o bebê para a primeira consulta.',
    'Choro fácil e cansaço nos primeiros dias são comuns e costumam passar. Se a tristeza durar mais de duas semanas, se você perder o interesse por tudo ou não conseguir cuidar de si e do bebê, fale com a equipe da sua unidade: isso tem tratamento.',
    'Se tiver pensamentos de se machucar ou de machucar o bebê, procure ajuda agora: ligue 188 (CVV, gratuito, 24 horas) ou 192, ou vá a um serviço de saúde.'] },
  { id: 'preventivo', titulo: 'Prevenção do câncer do colo do útero', resumo: 'Quem deve fazer e de quanto em quanto tempo.', corpo: [
    'Mulheres de 25 a 64 anos que já tiveram relação sexual devem fazer o exame de prevenção.',
    'O SUS está trocando o preventivo comum pelo teste de DNA-HPV. Quando o teste dá negativo, ele só precisa ser repetido depois de 5 anos. Onde o teste ainda não chegou, o preventivo comum é repetido a cada 3 anos, depois de dois exames normais seguidos.',
    'A vacina contra o HPV é oferecida no SUS para meninas e meninos de 9 a 14 anos. Mesmo vacinada, a mulher deve fazer o exame.',
    'Sangramento fora da menstruação ou depois da relação: procure a unidade, em qualquer idade.'] },
  { id: 'mama', titulo: 'Mamografia e cuidado com as mamas', resumo: 'O que mudou na recomendação da mamografia.', corpo: [
    'Dos 50 aos 74 anos, a mamografia é recomendada a cada 2 anos.',
    'Dos 40 aos 49 anos, você pode fazer a mamografia pelo SUS se decidir junto com a equipe, depois de conversar sobre os benefícios e os riscos.',
    'Em qualquer idade, procure a unidade se notar: caroço na mama ou na axila, pele repuxada ou com aspecto de casca de laranja, saída de líquido pelo bico do peito, ou mudança no bico.'] },
  { id: 'planejamento', titulo: 'Planejar ou evitar a gravidez', resumo: 'Métodos gratuitos no SUS.', corpo: [
    'O SUS oferece de graça: camisinha masculina e feminina, pílula, injeção mensal e trimestral, DIU de cobre e a pílula do dia seguinte. Converse com a equipe para escolher o método que combina com você.',
    'A pílula do dia seguinte é para emergência e funciona melhor quanto antes for tomada, até 3 dias depois da relação.',
    'A camisinha é o único método que também protege contra HIV e outras infecções.'] },
  { id: 'violencia', titulo: 'Violência contra a mulher', resumo: 'Seus direitos e onde buscar ajuda.', corpo: [
    'Violência não é só agressão física. Pela Lei Maria da Penha, também é violência: humilhar, ameaçar, controlar, forçar relação sexual, tomar ou destruir seu dinheiro e documentos, e espalhar mentiras sobre você.',
    'Ligue 180: Central de Atendimento à Mulher. É gratuito, funciona 24 horas e você não precisa dizer seu nome. Em perigo agora, ligue 190.',
    'Violência sexual: procure um serviço de saúde o quanto antes, de preferência em até 72 horas. O atendimento é imediato e gratuito e não depende de boletim de ocorrência (Lei do Minuto Seguinte). Inclui prevenção de gravidez, de HIV e de outras infecções.',
    'Você também pode pedir, por aqui, um contato sigiloso da equipe de saúde.'] },
  // ---------------- v1.5: novos folhetos (pesquisa de 21/11/2026, fontes oficiais em cada um) ----------------
  { id: 'vacinas-gestacao', titulo: 'Vacinas na gravidez', resumo: 'Cinco vacinas que protegem você e o bebê, de graça no SUS.', corpo: [
    'As vacinas da gestação protegem você e também o bebê nos primeiros meses de vida, quando ele ainda não pode tomar todas as vacinas. Leve o cartão de vacina na primeira consulta do pré-natal.',
    'Vacinas da gestante no SUS:',
    ['Hepatite B: até 3 doses, conforme as que você já tomou', 'dT (difteria e tétano) e dTpa (difteria, tétano e coqueluche): a dTpa é dada a partir da 20ª semana, em toda gravidez', 'Gripe (influenza): 1 dose por ano', 'Covid-19: 1 dose em cada gravidez', 'VSR (vírus sincicial respiratório): 1 dose em cada gravidez. Protege o bebê da bronquiolite e da pneumonia até os 6 meses'],
    'A equipe da sua unidade diz o momento certo de cada vacina. Vacinar na gravidez é seguro.'],
    fontes: [
      { titulo: 'Calendário Nacional de Vacinação 2026: gestante (Ministério da Saúde)', url: 'https://www.gov.br/saude/pt-br/vacinacao/arquivos/calendario-nacional-de-vacinacao-gestante' },
      { titulo: 'Estratégia de vacinação contra o VSR em gestantes (Ministério da Saúde, 2026)', url: 'https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/v/vsr/publicacoes/estrategia-de-vacinacao-contra-o-virus-sincicial-respiratorio-em-gestantes' }] },
  { id: 'sifilis-hiv-gestacao', titulo: 'Sífilis, HIV e hepatites na gravidez', resumo: 'Testes rápidos no pré-natal, para você e para o parceiro.', corpo: [
    'Muitas vezes essas infecções não dão sintoma. Por isso, toda gestante faz os testes rápidos no pré-natal. O resultado sai na hora e é sigiloso.',
    'Quando fazer o teste de sífilis:',
    ['Na primeira consulta do pré-natal', 'No terceiro trimestre (por volta de 28 semanas)', 'Na hora do parto'],
    'A sífilis tem cura. O tratamento é de graça na unidade. Se não for tratada, ela passa para o bebê.',
    'O parceiro também precisa fazer o teste e, se der positivo, se tratar. Sem isso, a infecção volta para a gestante. Leve o parceiro ao pré-natal do parceiro na sua unidade.'],
    fontes: [
      { titulo: 'Sífilis: teste rápido e tratamento na gestação (Fiocruz/IFF)', url: 'https://portaldeboaspraticas.iff.fiocruz.br/atencao-mulher/principais-questoes-sobre-sifilis-teste-rapido-e-tratamento-na-gestacao' },
      { titulo: 'Campanha sífilis: gestante e parceiro (Ministério da Saúde)', url: 'https://www.gov.br/aids/pt-br/central-de-conteudo/campanhas-de-saude/2021/sifilis/pecas-da-campanha/folder-whatsapp.pdf' }] },
  { id: 'pressao-gravidez', titulo: 'Pressão alta na gravidez', resumo: 'Pré-eclâmpsia: como prevenir e quando correr para a maternidade.', corpo: [
    'Na gravidez, pressão de 14 por 9 (140/90) ou mais é pressão alta. Depois da 20ª semana, a pressão alta pode virar pré-eclâmpsia, uma das principais causas de morte de gestantes no Brasil.',
    'Vá à maternidade na hora, ou ligue 192, se tiver:',
    ['Pressão de 16 por 11 (160/110) ou mais', 'Dor de cabeça forte que não passa', 'Vista embaçada ou pontos de luz', 'Dor forte na boca do estômago', 'Inchaço de repente no rosto ou nas mãos'],
    'O SUS agora oferece cálcio para todas as gestantes, a partir da 12ª semana até o parto, para ajudar a prevenir a pré-eclâmpsia. Tome o cálcio pelo menos 2 horas longe do sulfato ferroso. Peça na sua unidade.',
    'Meça a pressão em todas as consultas. Se a equipe pedir, envie suas medidas pelo Portal, em Minha pressão.'],
    fontes: [
      { titulo: 'Nota Técnica Conjunta nº 251/2024: suplementação de cálcio na gestação (Ministério da Saúde)', url: 'https://portaldeboaspraticas.iff.fiocruz.br/biblioteca/nota-tecnica-conjunta-no-251-2024-suplementacao-de-calcio-durante-a-gestacao/' },
      { titulo: 'Nova recomendação sobre cálcio na gestação (Conselho Federal de Nutricionistas)', url: 'https://cfn.org.br/nova-recomendacao-do-ministerio-da-saude-sobre-suplementacao-de-calcio-na-gestacao/' }] },
  { id: 'diabetes-gestacional', titulo: 'Açúcar no sangue na gravidez', resumo: 'Diabetes gestacional: os dois exames que toda gestante faz.', corpo: [
    'O diabetes gestacional é o açúcar alto no sangue que aparece na gravidez. Quase sempre não dá sintoma, por isso toda gestante faz os exames, mesmo sem ter casos na família.',
    'Os exames:',
    ['Glicemia de jejum: no começo do pré-natal', 'Curva glicêmica (teste com 75 g de glicose): entre 24 e 28 semanas, se o primeiro exame estiver normal'],
    'Se der alterado, o tratamento começa com alimentação e atividade física, com acompanhamento da equipe. Às vezes também é preciso remédio. Cuidar do açúcar protege você e o bebê.'],
    fontes: [
      { titulo: 'Como realizar o rastreamento de diabetes na gestação (TelessaúdeRS/UFRGS)', url: 'https://www.ufrgs.br/telessauders/?p=33485' }] },
  { id: 'suplementos-gestacao', titulo: 'Ácido fólico, ferro e cálcio', resumo: 'Os suplementos gratuitos da gestante, e quando tomar cada um.', corpo: [
    'A unidade de saúde entrega de graça os suplementos da gravidez. Eles ajudam a prevenir anemia, problemas na formação do bebê e pressão alta.',
    ['Ácido fólico: o ideal é começar antes de engravidar ou logo no início. Ajuda a formar a coluna e o cérebro do bebê', 'Sulfato ferroso (ferro): desde o começo do pré-natal até 3 meses depois do parto. Previne a anemia', 'Cálcio: a partir da 12ª semana até o parto. Ajuda a prevenir a pré-eclâmpsia'],
    'Tome o cálcio pelo menos 2 horas antes ou depois do ferro, para um não atrapalhar o outro. A equipe diz a dose certa para você.',
    'Está pensando em engravidar? Converse com a equipe para começar o ácido fólico antes.'],
    fontes: [
      { titulo: 'Programa Nacional de Suplementação de Ferro (Ministério da Saúde)', url: 'https://goias.gov.br/saude/wp-content/uploads/sites/34/2017/01/ok_atalho-pnsf-atualizado-2016-8fc.pdf' },
      { titulo: 'Anemia ferropriva na gestação (Fiocruz/IFF)', url: 'https://portaldeboaspraticas.iff.fiocruz.br/wp-content/uploads/2024/03/ANEMIA_FERROPRIVA_GESTACAO.pdf' },
      { titulo: 'Nota Técnica nº 251/2024: cálcio na gestação (Ministério da Saúde)', url: 'https://portaldeboaspraticas.iff.fiocruz.br/biblioteca/nota-tecnica-conjunta-no-251-2024-suplementacao-de-calcio-durante-a-gestacao/' }] },
  { id: 'dengue-gestacao', titulo: 'Dengue na gravidez', resumo: 'Gestante com febre deve procurar a unidade no mesmo dia.', corpo: [
    'Na gravidez a dengue pode ser mais grave. Toda gestante com suspeita de dengue precisa ser avaliada e acompanhada de perto pela equipe.',
    'Teve febre, dor no corpo ou atrás dos olhos, manchas na pele? Procure a unidade no mesmo dia. Beba bastante líquido e não tome remédio por conta própria.',
    'Atenção: os sinais de perigo costumam aparecer quando a febre baixa. Vá à maternidade ou ligue 192 se tiver:',
    ['Dor forte na barriga', 'Vômitos que não param', 'Sangramento no nariz, na gengiva ou pela vagina', 'Tontura ou desmaio', 'Falta de ar', 'Muito sono ou agitação'],
    'Para prevenir: use repelente, roupas que cubram o corpo e acabe com a água parada em casa.'],
    fontes: [
      { titulo: 'Manual de dengue na gestação e no puerpério (Febrasgo e Ministério da Saúde, 2024)', url: 'https://portaldeboaspraticas.iff.fiocruz.br/biblioteca/manual-de-prevencao-diagnostico-e-tratamento-da-dengue-na-gestacao-e-no-puerperio-febrasgo-2024/' },
      { titulo: 'Dengue e gestação (Fiocruz/IFF)', url: 'https://portaldeboaspraticas.iff.fiocruz.br/atencao-mulher/dengue-e-gestacao/' }] },
  { id: 'direitos-gestante', titulo: 'Seus direitos na gravidez e no parto', resumo: 'Acompanhante, doula, maternidade certa e trabalho.', corpo: [
    'No pré-natal e no parto você tem direitos garantidos por lei:',
    ['Acompanhante de sua escolha no trabalho de parto, no parto e no pós-parto (Lei 11.108/2005)', 'Doula no parto e no pós-parto, sem perder o direito ao acompanhante (Lei 15.381/2026)', 'Saber desde o pré-natal em qual maternidade vai ter o bebê e ser atendida, e poder visitar antes (Lei 11.634/2007)', 'Receber explicação e concordar antes de qualquer procedimento', 'Ter o seu plano de parto considerado pela maternidade', 'Ser tratada com respeito, sem discriminação, e ter seus costumes e sua fé respeitados'],
    'No trabalho com carteira assinada:',
    ['Sair para consultas e exames do pré-natal sem desconto no salário', 'Licença-maternidade de pelo menos 120 dias', 'Não ser demitida sem justa causa desde a confirmação da gravidez até 5 meses depois do parto'],
    'Gestante de 12 a 18 anos tem direito de continuar estudando e de receber apoio.',
    'Direito desrespeitado? Fale com a equipe da sua unidade ou ligue 136 (Ouvidoria do SUS).'],
    fontes: [
      { titulo: 'Parto: conheça os direitos da mulher (UNICEF Brasil)', url: 'https://www.unicef.org/brazil/parto-conheca-os-direitos-da-mulher' },
      { titulo: 'Lei do Acompanhante e vinculação à maternidade (Folha de Pernambuco)', url: 'https://www.folhape.com.br/noticia/amp/233537/lei-determina-que-mulher-tem-direito-a-acompanhante-no-trabalho-de/' }] },
  { id: 'amamentacao', titulo: 'Amamentação', resumo: 'Só o peito até os 6 meses, e até os 2 anos ou mais.', corpo: [
    'O leite do peito é o alimento completo do bebê. Até os 6 meses ele não precisa de mais nada: nem água, nem chá, nem suco.',
    'Depois dos 6 meses, a criança começa a comer outros alimentos e continua mamando até os 2 anos ou mais.',
    'Amamentar protege o bebê de doenças e infecções, ajuda no crescimento e também faz bem para a saúde da mãe.',
    'O começo pode ser difícil. Se sentir dor, tiver rachadura no bico, peito empedrado ou achar que o leite é pouco, procure a sua unidade. A equipe ajuda a ajeitar a pega e a posição.',
    'Volta ao trabalho? Dá para tirar o leite e guardar. Pergunte à equipe como fazer.'],
    fontes: [
      { titulo: 'Campanha Nacional de Amamentação (Ministério da Saúde)', url: 'https://www.gov.br/saude/pt-br/campanhas-da-saude/2024/amamentacao/campanha-nacional-de-amamentacao/cartaz-horizontal-onibus-campanha-nacional-de-amamentacao-64x46cm.pdf' },
      { titulo: 'Guia Alimentar para Crianças Menores de 2 Anos (Ministério da Saúde)', url: 'https://www.saude.mg.gov.br/wp-content/uploads/2018/03/23-03-guia_alimentar_2anos-85b.pdf' }] },
  { id: 'hpv-vacina', titulo: 'Vacina contra o HPV para seus filhos', resumo: 'Dose única de 9 a 14 anos; quem tem de 15 a 19 ainda pode tomar.', corpo: [
    'O HPV é um vírus que pode causar câncer do colo do útero e outros cânceres. A vacina protege meninas e meninos, de preferência antes do início da vida sexual.',
    ['De 9 a 14 anos: uma dose só, de graça na unidade de saúde', 'De 15 a 19 anos que ainda não tomaram: podem se vacinar no resgate do Ministério da Saúde, que vai até 31 de dezembro de 2026', 'Pessoas com HIV, transplantadas, em tratamento de câncer e vítimas de violência sexual também têm direito, conforme a orientação da equipe'],
    'Não sabe se seu filho tomou? Veja a caderneta de vacinação ou o aplicativo Meu SUS Digital, ou pergunte na unidade.',
    'Mesmo vacinada, a mulher de 25 a 64 anos continua fazendo o exame de prevenção do colo do útero.'],
    fontes: [
      { titulo: 'Vacinação contra o HPV para jovens de 15 a 19 anos é prorrogada até dezembro (Agência Gov)', url: 'https://agenciagov.ebc.com.br/noticias/202607/vacinacao-contra-o-hpv-para-jovens-de-15-a-19-anos-e-prorrogada-ate-dezembro' },
      { titulo: 'Calendário de vacinação: adolescentes e jovens (Ministério da Saúde)', url: 'https://www.gov.br/saude/pt-br/vacinacao/arquivos/calendario-nacional-de-vacinacao-adolescentes-jovens' }] },
  { id: 'pep', titulo: 'A camisinha estourou? Violência sexual?', resumo: 'PEP: remédio que evita o HIV, se começar em até 72 horas.', corpo: [
    'A PEP é um remédio que diminui a chance de pegar HIV depois de uma situação de risco: violência sexual, camisinha que estourou ou relação sem camisinha.',
    'É urgente: o melhor é começar nas primeiras 2 horas, e no máximo em até 72 horas (3 dias). O remédio é tomado por 28 dias, de graça no SUS.',
    'No atendimento você também recebe cuidados para evitar sífilis, hepatites, outras infecções e a gravidez, se precisar.',
    'Procure a sua unidade ou o pronto-atendimento. Em caso de violência sexual, o atendimento é imediato e não precisa de boletim de ocorrência.',
    'Tem exposição frequente ao HIV? Pergunte sobre a PrEP, o remédio tomado antes, que previne a infecção.'],
    fontes: [
      { titulo: 'PEP: profilaxia pós-exposição ao HIV (Ministério da Saúde)', url: 'https://www.gov.br/aids/pt-br/assuntos/prevencao-combinada/pep-profilaxia-pos-exposicao-ao-hiv/pep' },
      { titulo: 'Profilaxia Pré-Exposição: PrEP (Ministério da Saúde)', url: 'https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/a/aids-hiv/prep' }] },
  { id: 'climaterio', titulo: 'Menopausa e climatério', resumo: 'Calorões, sono e humor: o que é normal e o que o SUS oferece.', corpo: [
    'O climatério é a fase de mudança que costuma começar por volta dos 40 anos. A menopausa é a última menstruação, confirmada depois de 12 meses sem menstruar, em média aos 50 anos.',
    'O que pode aparecer:',
    ['Calorões e suor à noite', 'Dificuldade para dormir', 'Mudanças no humor', 'Secura na vagina e ardor ao urinar', 'Dores nas juntas'],
    'A base do cuidado são hábitos: comer bem, fazer atividade física, cuidar do sono, diminuir o álcool e parar de fumar.',
    'Se os sintomas atrapalham sua vida, converse com a equipe da sua unidade. Existem tratamentos, como a terapia hormonal, que é decidida junto com a equipe, e o estriol vaginal para a secura, que é oferecido pelo SUS.',
    'Sangramento depois da menopausa não é normal: procure a unidade.'],
    fontes: [
      { titulo: 'Nota Técnica Conjunta nº 72/2026: transição menopausal e menopausa (Ministério da Saúde)', url: 'https://www.gov.br/saude/pt-br/centrais-de-conteudo/publicacoes/notas-tecnicas/2026/nota-tecnica-conjunta-no-72-2026-dgci-desf-depros' },
      { titulo: 'Manual de atenção às mulheres na transição menopausal e menopausa (Ministério da Saúde, 2026)', url: 'https://www.gov.br/saude/pt-br/centrais-de-conteudo/publicacoes/guias-e-manuais/2026/manual-de-atencao-as-mulheres-na-transicao-menopausal-e-menopausa.pdf' }] },
  // v1.15 (30/11/2026): rede de proteção e direitos sociais
  { id: 'medida-protetiva', titulo: 'Medida protetiva: proteção sem esperar o processo', resumo: 'Não precisa de boletim de ocorrência para pedir.', corpo: [
    'A medida protetiva de urgência é uma ordem para proteger você: por exemplo, o agressor sair de casa, não se aproximar e não falar com você nem com sua família.',
    'Desde 2023, a lei diz que a medida protetiva é concedida mesmo sem boletim de ocorrência, sem inquérito e sem processo. O que vale é o risco que você está vivendo.',
    'Onde pedir:',
    ['Na delegacia (a Delegacia da Mulher do Pajeú fica em Afogados da Ingazeira) ou na delegacia da sua cidade', 'Na Defensoria Pública, que atende de graça quem não pode pagar advogado', 'No Ministério Público (Promotoria de Justiça)', 'Ligando 180 para receber orientação'],
    'Se há risco para a sua vida, o agressor pode ser afastado de casa na hora. Em cidade que não é sede de comarca, como Solidão, o delegado ou, sem delegado, o policial pode determinar o afastamento, e o juiz é avisado em até 24 horas.',
    'Em perigo agora: ligue 190.'],
    fontes: [
      { titulo: 'Lei nº 14.550/2023: medidas protetivas sem boletim de ocorrência (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/lei/l14550.htm' },
      { titulo: 'Lei nº 13.827/2019: afastamento do agressor pelo delegado ou policial (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2019/lei/l13827.htm' },
      { titulo: 'Ligue 180: Central de Atendimento à Mulher (gov.br)', url: 'https://www.gov.br/pt-br/servicos/denunciar-e-buscar-ajuda-a-vitimas-de-violencia-contra-mulheres' }] },
  { id: 'cadunico', titulo: 'CadÚnico, Bolsa Família e outros benefícios', resumo: 'O cadastro é feito no CRAS e é sempre gratuito.', corpo: [
    'O Cadastro Único (CadÚnico) é a porta de entrada para o Bolsa Família, a Tarifa Social de Energia, o BPC e mais de 40 programas sociais.',
    'O cadastro e a atualização são feitos no CRAS da sua cidade ou no posto do CadÚnico. São gratuitos: ninguém pode cobrar por isso. Desconfie de mensagens com links pedindo dados ou pagamento.',
    'Leve documento com foto e CPF de todas as pessoas da casa e um comprovante de endereço, se tiver.',
    'Dúvidas: Disque Social 121 (ligação gratuita, de segunda a sexta, das 7h às 19h).'],
    fontes: [
      { titulo: 'Cadastro Único (Ministério do Desenvolvimento e Assistência Social)', url: 'https://www.gov.br/mds/pt-br/acoes-e-programas/cadastro-unico' },
      { titulo: 'Disque Social 121 (MDS)', url: 'https://www.gov.br/mds/pt-br/canais_atendimento/disque-social-121' }] },
];

// Temas do Saiba mais (ordem de exibição)
export const TEMAS_CONTEUDO = { gravidez: 'Gravidez', posparto: 'Depois do parto e o bebê', prevencao: 'Prevenção e vacinas', protecao: 'Direitos e proteção', vida: 'Fases da vida' };
const TEMA_POR_ID = {
  'gravidez-alerta': 'gravidez', prenatal: 'gravidez', 'vacinas-gestacao': 'gravidez', 'pressao-gravidez': 'gravidez', 'diabetes-gestacional': 'gravidez', 'suplementos-gestacao': 'gravidez', 'sifilis-hiv-gestacao': 'gravidez', 'dengue-gestacao': 'gravidez',
  puerperio: 'posparto', amamentacao: 'posparto',
  preventivo: 'prevencao', mama: 'prevencao', 'hpv-vacina': 'prevencao',
  violencia: 'protecao', 'direitos-gestante': 'protecao', pep: 'protecao', 'medida-protetiva': 'protecao', cadunico: 'protecao',
  planejamento: 'vida', climaterio: 'vida',
};
for (const c of CONTEUDOS_PADRAO) c.tema = TEMA_POR_ID[c.id] || 'vida';


