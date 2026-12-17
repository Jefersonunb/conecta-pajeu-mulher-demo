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
      { titulo: 'Disque Social 121 (MDS)', url: 'https://www.gov.br/mds/pt-br/canais_atendimento/disque-social-121' }] },  // ---------------- v1.18 (17/12/2026): ciclo de vida e direitos (análise de maturidade; fontes oficiais em cada um) ----------------
  { id: 'aborto-legal', titulo: 'Aborto nos casos previstos em lei', resumo: 'Três situações em que o SUS deve atender, de graça e com sigilo.', corpo: [
    'No Brasil, o aborto é permitido em três situações, e o atendimento é um direito no SUS, gratuito e sigiloso:',
    ['Gravidez que resultou de estupro', 'Gravidez que põe em risco a vida da gestante', 'Feto com anencefalia (decisão do Supremo Tribunal Federal, de 2012)'],
    'Em caso de estupro, não é preciso boletim de ocorrência nem autorização de juiz para ser atendida. A gravidez de menina com menos de 14 anos é sempre considerada resultado de estupro pela lei.',
    'Se uma profissional não quiser fazer o procedimento por motivo de consciência, o serviço tem que garantir o atendimento com outra pessoa.',
    'Depois de uma violência sexual, procure um serviço de saúde o quanto antes, de preferência em até 72 horas: há remédios que evitam a gravidez, o HIV e outras infecções.',
    'Para saber qual é o serviço de referência mais perto, pergunte à sua equipe de saúde, ao CREAS ou ligue 180.'],
    fontes: [
      { titulo: 'Código Penal, art. 128 (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del2848compilado.htm' },
      { titulo: 'Lei nº 12.845/2013: atendimento obrigatório às pessoas em situação de violência sexual (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/lei/l12845.htm' },
      { titulo: 'Atenção humanizada ao abortamento: norma técnica (Ministério da Saúde)', url: 'https://bvsms.saude.gov.br/bvs/publicacoes/atencao_humanizada_abortamento_norma_tecnica_2ed.pdf' }] },
  { id: 'laqueadura', titulo: 'Laqueadura e vasectomia', resumo: 'A partir de 21 anos ou com dois filhos, sem autorização do companheiro.', corpo: [
    'A laqueadura (ligadura das trompas) e a vasectomia são feitas de graça pelo SUS. Desde 2023, a lei mudou:',
    ['Pode pedir quem tem 21 anos ou mais, ou quem tem pelo menos dois filhos vivos', 'Não precisa de autorização do marido, da esposa ou do companheiro', 'Entre o pedido e a cirurgia há um prazo mínimo de 60 dias, com conversa com a equipe sobre os outros métodos', 'A laqueadura pode ser feita no parto, se o pedido foi feito 60 dias antes e houver condições médicas'],
    'São métodos para quem não quer mais ter filhos: reverter é difícil e nem sempre funciona. Se você ainda tem dúvida, o DIU e o implante também evitam a gravidez por anos e podem ser retirados quando quiser.',
    'Converse com a equipe da sua unidade para começar o pedido.'],
    fontes: [
      { titulo: 'Lei nº 14.443/2022: planejamento familiar (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2022/lei/l14443.htm' }] },
  { id: 'dignidade-menstrual', titulo: 'Absorvente de graça na Farmácia Popular', resumo: 'Programa Dignidade Menstrual: 40 absorventes a cada 56 dias.', corpo: [
    'Pessoas que menstruam, de 10 a 49 anos, com baixa renda, podem pegar absorventes de graça nas farmácias do Farmácia Popular. Têm direito:',
    ['Quem está no CadÚnico com renda de até meio salário mínimo por pessoa', 'Estudantes de baixa renda da rede pública', 'Pessoas em situação de rua'],
    'Primeiro, gere a autorização no aplicativo ou no site Meu SUS Digital, ou peça na sua unidade de saúde. Depois, leve a autorização e um documento com foto e CPF a uma farmácia com o cartaz do Farmácia Popular.',
    'São 40 absorventes a cada 56 dias, o suficiente para dois ciclos. Menstruar não pode ser motivo para faltar à escola ou ao trabalho.'],
    fontes: [
      { titulo: 'Programa Dignidade Menstrual (Ouvidoria-Geral do SUS)', url: 'https://www.gov.br/saude/ouvsus/programa-dignidade-menstrual' },
      { titulo: 'Em dois anos, mais de 3 milhões de pessoas receberam absorventes na Farmácia Popular (Agência Gov, 14/04/2026)', url: 'https://agenciagov.ebc.com.br/noticias/202604/mais-de-tres-milhoes-de-pessoas-receberam-absorventes-gratuitamente-do-farmacia-popular' },
      { titulo: 'Lei nº 14.214/2021: Programa de Proteção e Promoção da Saúde Menstrual (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14214.htm' }] },
  { id: 'endometriose', titulo: 'Cólica forte não é normal', resumo: 'Endometriose e sangramento fora do comum têm tratamento no SUS.', corpo: [
    'Cólica que faz você faltar ao trabalho ou à escola, ou que não melhora com remédio comum, precisa ser investigada. Pode ser endometriose, uma doença que afeta cerca de 1 em cada 10 mulheres.',
    'Procure a sua unidade se tiver:',
    ['Cólica muito forte na menstruação', 'Dor na relação sexual', 'Dor para evacuar ou urinar durante a menstruação', 'Dificuldade para engravidar', 'Menstruação muito forte, que dura muitos dias, ou sangramento fora de época', 'Qualquer sangramento depois da menopausa'],
    'O SUS trata a endometriose com remédios hormonais e, quando precisa, com cirurgia. Em 2025 entraram no SUS o desogestrel e o DIU com levonorgestrel para esse tratamento.',
    'Quando a investigação precisa de especialista, a equipe encaminha pelo programa Agora Tem Especialistas, que tem um pacote de cuidado em ginecologia com consulta e exames.'],
    fontes: [
      { titulo: 'Portaria SECTICS/MS nº 43/2025: desogestrel para endometriose (Conitec)', url: 'https://www.gov.br/conitec/pt-br/midias/relatorios/portaria/2025/portaria-sectics-ms-no-43-de-30-de-maio-de-2025' },
      { titulo: 'SUS vai ofertar novos tratamentos para endometriose (Agência Brasil, 09/07/2025)', url: 'https://agenciabrasil.ebc.com.br/saude/noticia/2025-07/sus-vai-ofertar-novos-tratamentos-para-endometriose/' }] },
  { id: 'prep', titulo: 'PrEP: remédio que previne o HIV', resumo: 'Mulheres também podem usar, de graça no SUS.', corpo: [
    'A PrEP é um remédio tomado antes de uma possível exposição ao HIV. Usado do jeito certo, ele protege muito contra a infecção. É de graça no SUS.',
    'Pode ser indicada para você se, por exemplo:',
    ['Nem sempre usa camisinha', 'Já teve sífilis ou outra infecção sexualmente transmissível', 'Já precisou da PEP (o remédio de urgência) mais de uma vez', 'Tem parceiro que vive com HIV e não está em tratamento'],
    'Para mulheres, a PrEP é tomada todos os dias. Médicas, enfermeiras e farmacêuticas do SUS podem prescrever, e adolescentes também podem usar.',
    'A PrEP não protege contra outras infecções nem evita a gravidez: continue com a camisinha e o método que você escolheu. Converse na sua unidade.'],
    fontes: [
      { titulo: 'Profilaxia Pré-Exposição: PrEP (Ministério da Saúde)', url: 'https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/a/aids-hiv/prep' },
      { titulo: 'Orientações para ginecologistas, obstetras e demais profissionais sobre a PrEP (Ministério da Saúde, 2025)', url: 'https://www.gov.br/aids/pt-br/central-de-conteudo/publicacoes/2025/orientacoes-para-ginecologistas-obstetras-e-demais-profissionais-sobre-a-profilaxia-pre-exposicao-prep-ao-hiv.pdf' }] },
  { id: 'violencia-digital', titulo: 'Violência pela internet também é crime', resumo: 'Foto íntima espalhada, perseguição, ameaça: guarde as provas e denuncie.', corpo: [
    'A violência contra a mulher também acontece pelo celular e pela internet. É crime:',
    ['Espalhar foto ou vídeo íntimo sem autorização, mesmo que a foto tenha sido enviada por você', 'Gravar ou fotografar a intimidade de alguém sem consentimento', 'Perseguir, vigiar ou mandar mensagens sem parar para ameaçar ou controlar', 'Humilhar, ameaçar ou chantagear para causar medo ou sofrimento'],
    'O que fazer:',
    ['Tire prints com data, hora e o endereço da página ou do perfil. Não apague as conversas', 'Peça à rede social ou ao aplicativo a retirada do conteúdo', 'Denuncie na delegacia ou no Ligue 180, também pelo WhatsApp (61) 9610-0180', 'A medida protetiva também vale para quem sofre violência pela internet'],
    'A culpa nunca é de quem teve a intimidade exposta.'],
    fontes: [
      { titulo: 'Lei nº 13.718/2018: divulgação de cena de sexo ou nudez sem consentimento (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13718.htm' },
      { titulo: 'Lei nº 14.132/2021: crime de perseguição (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14132.htm' },
      { titulo: 'Ligue 180: como funciona a Central de Atendimento à Mulher (Agência Gov, 2026)', url: 'https://agenciagov.ebc.com.br/noticias/202608/lei-maria-da-penha-como-funciona-a-central-de-atendimento-a-mulher-ligue-180' }] },
  { id: 'violencia-politica', titulo: 'Violência política contra a mulher é crime', resumo: 'Candidatas e mulheres eleitas têm proteção da lei. Qualquer pessoa pode denunciar.', corpo: [
    'Desde 2021, é crime assediar, constranger, humilhar, perseguir ou ameaçar uma candidata ou uma mulher com mandato, por ela ser mulher, para atrapalhar a campanha ou o mandato. A pena aumenta se a vítima estiver grávida, tiver mais de 60 anos ou tiver deficiência.',
    'Qualquer pessoa pode denunciar, não precisa ser a vítima. Conte o que aconteceu, com nomes, datas, lugares e provas (prints, vídeos, testemunhas).',
    'Onde denunciar:',
    ['Ministério Público Eleitoral, pelo site MPF Serviços', 'Ligue 180', 'Delegacia de polícia, se houver ameaça ou agressão'],
    'Conselheiras de saúde, lideranças comunitárias e mulheres que participam de conferências e conselhos também têm direito a participar sem ameaça. Em caso de violência, procure a delegacia e o Ligue 180.'],
    fontes: [
      { titulo: 'Lei nº 14.192/2021: violência política contra a mulher (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14192.htm' },
      { titulo: 'Lei que tornou crime a violência política de gênero completa cinco anos (MPF, 2026)', url: 'https://www.mpf.mp.br/o-mpf/unidades/procuradoria-geral-da-republica-pgr/noticias/lei-que-tornou-crime-a-violencia-politica-de-genero-completa-cinco-anos-1' }] },
  { id: 'plano-de-parto', titulo: 'Plano de parto e Caderneta da Gestante no celular', resumo: 'Escreva como você quer ser cuidada no parto.', corpo: [
    'O plano de parto é um documento em que você escreve suas preferências: quem vai acompanhar, posições, alívio da dor, contato pele a pele com o bebê e amamentação logo após o nascimento.',
    'Desde maio de 2026, a Caderneta Brasileira da Gestante também está no aplicativo Meu SUS Digital, com o plano de parto, orientações sobre violência obstétrica, direitos e rede de apoio. A caderneta de papel continua valendo.',
    'Lembre seus direitos:',
    ['Ter um acompanhante de sua escolha no pré-parto, no parto e no pós-parto', 'Saber desde o pré-natal em qual maternidade vai ter o bebê', 'Ser informada e consentir antes de qualquer procedimento'],
    'Se sofrer desrespeito, grosseria ou procedimento sem consentimento, isso é violência obstétrica. Você pode registrar na Ouvidoria do SUS, pelo 136.'],
    fontes: [
      { titulo: 'Ministério da Saúde lança a primeira versão digital da Caderneta Brasileira da Gestante (Agência Gov, 12/05/2026)', url: 'https://agenciagov.ebc.com.br/noticias/202605/ministerio-da-saude-lanca-a-primeira-versao-digital-da-caderneta-brasileira-da-gestante' },
      { titulo: 'Lei nº 11.108/2005: direito a acompanhante no parto (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2005/lei/l11108.htm' }] },
  { id: 'saude-mental-mulher', titulo: 'Tristeza, ansiedade e cansaço que não passam', resumo: 'Sofrimento emocional tem cuidado no SUS, perto de você.', corpo: [
    'Sobrecarga com a casa, os filhos e o trabalho, violência, luto e dificuldades com dinheiro pesam na saúde mental. Sentir isso não é fraqueza.',
    'Procure a sua unidade se, por mais de duas semanas, você:',
    ['Sente tristeza ou desânimo a maior parte do dia', 'Perdeu o interesse pelo que gostava', 'Tem medo ou preocupação que não deixam você dormir ou fazer as coisas', 'Está usando álcool ou remédios para aguentar'],
    'A equipe da unidade escuta, acompanha e, se precisar, encaminha ao CAPS, o serviço de saúde mental do SUS. Em Tabira, o CAPS I Renascer atende de segunda a sexta.',
    'Se tiver pensamentos de se machucar, procure ajuda agora: ligue 188 (CVV, gratuito, 24 horas) ou 192 (SAMU).'],
    fontes: [
      { titulo: 'CVV: Centro de Valorização da Vida (ligue 188)', url: 'https://cvv.org.br' }] },
  { id: 'diversidade', titulo: 'Mulheres lésbicas, bissexuais e trans no SUS', resumo: 'Nome social, atendimento sem discriminação e os mesmos cuidados.', corpo: [
    'Toda pessoa tem direito a ser atendida no SUS sem discriminação, e a ser chamada pelo nome social, que deve constar no cadastro.',
    'Alguns cuidados valem para todas:',
    ['Mulheres lésbicas e bissexuais também fazem o preventivo do câncer do colo do útero, na mesma idade das outras mulheres', 'Homens trans e pessoas não binárias que têm colo do útero também fazem o preventivo', 'Camisinha, PrEP e testes rápidos são para todas as pessoas'],
    'Se você sofrer discriminação num serviço de saúde, registre na Ouvidoria do SUS (136) ou no Disque 100 (Direitos Humanos).'],
    fontes: [
      { titulo: 'Portaria nº 2.836/2011: Política Nacional de Saúde Integral LGBT (Ministério da Saúde)', url: 'https://bvsms.saude.gov.br/bvs/saudelegis/gm/2011/prt2836_01_12_2011.html' },
      { titulo: 'Portaria nº 1.820/2009: direitos e deveres dos usuários da saúde, com o nome social (Ministério da Saúde)', url: 'https://bvsms.saude.gov.br/bvs/saudelegis/gm/2009/prt1820_13_08_2009.html' }] },
  { id: 'adolescente', titulo: 'Adolescente: você pode ser atendida na unidade', resumo: 'Consulta com sigilo, métodos para evitar a gravidez e proteção.', corpo: [
    'Adolescentes podem ir à unidade de saúde e ser atendidas, inclusive sem os pais na sala. O que você conta fica em sigilo, a não ser que haja risco para a sua vida ou para a de outra pessoa.',
    'Na unidade você encontra, de graça:',
    ['Camisinha masculina e feminina, sem precisar de receita', 'Pílula, injeção e DIU, com orientação da equipe', 'Pílula do dia seguinte, para emergência', 'Testes rápidos de HIV, sífilis e hepatites', 'Vacina contra o HPV, até os 14 anos (e de 15 a 19 anos, quem ainda não tomou)'],
    'Relação sexual com menina ou menino com menos de 14 anos é crime, mesmo que ela ou ele concorde. Se alguém abusar de você, conte para uma pessoa de confiança, para a equipe de saúde ou para o Conselho Tutelar, ou ligue 100.'],
    fontes: [
      { titulo: 'Estatuto da Criança e do Adolescente, Lei nº 8.069/1990 (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/leis/l8069.htm' },
      { titulo: 'Código Penal, art. 217-A: estupro de vulnerável (Planalto)', url: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del2848compilado.htm' }] },
];

// Temas do Saiba mais (ordem de exibição)
export const TEMAS_CONTEUDO = { gravidez: 'Gravidez', posparto: 'Depois do parto e o bebê', prevencao: 'Prevenção e vacinas', protecao: 'Direitos e proteção', vida: 'Fases da vida' };
const TEMA_POR_ID = {
  'gravidez-alerta': 'gravidez', prenatal: 'gravidez', 'vacinas-gestacao': 'gravidez', 'pressao-gravidez': 'gravidez', 'diabetes-gestacional': 'gravidez', 'suplementos-gestacao': 'gravidez', 'sifilis-hiv-gestacao': 'gravidez', 'dengue-gestacao': 'gravidez',
  puerperio: 'posparto', amamentacao: 'posparto',
  preventivo: 'prevencao', mama: 'prevencao', 'hpv-vacina': 'prevencao',
  violencia: 'protecao', 'direitos-gestante': 'protecao', pep: 'protecao', 'medida-protetiva': 'protecao', cadunico: 'protecao',
  planejamento: 'vida', climaterio: 'vida', laqueadura: 'vida', 'dignidade-menstrual': 'vida', endometriose: 'vida', 'saude-mental-mulher': 'vida', adolescente: 'vida',
  prep: 'prevencao', 'plano-de-parto': 'gravidez',
  'aborto-legal': 'protecao', 'violencia-digital': 'protecao', 'violencia-politica': 'protecao', diversidade: 'protecao',
};
for (const c of CONTEUDOS_PADRAO) c.tema = TEMA_POR_ID[c.id] || 'vida';


