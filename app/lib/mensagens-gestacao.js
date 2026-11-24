// Mensagens educativas por semana de gestação e dia de puerpério (inspiradas no MomConnect, África do Sul).
// Só vão para quem autorizou (cadastro: "Receber mensagens educativas"). Texto curto, para ler no celular,
// alinhado às boas práticas do pré-natal do Ministério da Saúde. A coordenação pode revisar o texto aqui.
// Toda mensagem lembra os sinais de alerta de forma breve; nenhuma substitui a consulta.
const ALERTA = 'Sangramento, dor de cabeça forte, vista embaçada, febre, perda de líquido ou bebê mexendo menos: procure a maternidade ou ligue 192.';

export const MENSAGENS_GESTACAO = [
  { semana: 8, txt: 'Você está com cerca de 8 semanas de gestação. Se ainda não fez a primeira consulta de pré-natal, procure sua unidade: o ideal é até a 12ª semana. Leve o cartão do SUS.' },
  { semana: 10, txt: 'Na primeira consulta, a equipe pede os testes de sífilis, HIV e hepatites B e C. São rápidos, gratuitos e protegem você e o bebê. Tratar cedo faz toda a diferença.' },
  { semana: 12, txt: 'Com 12 semanas, a primeira consulta já deveria ter acontecido. Se ainda não foi, vá à unidade esta semana. O ácido fólico e o sulfato ferroso receitados ajudam na formação do bebê.' },
  { semana: 14, txt: 'Cuidar da boca também é pré-natal. Peça na unidade uma consulta com a equipe de saúde bucal: na gestação a gengiva fica mais sensível.' },
  { semana: 16, txt: 'Nesta fase, as consultas de pré-natal são uma vez por mês. Em cada uma, a equipe mede sua pressão e seu peso. Anote as dúvidas para levar.' },
  { semana: 18, txt: 'Alimentação de verdade: feijão, verduras, frutas e água. Evite bebida alcoólica e cigarro. Se precisar de ajuda para parar, a unidade apoia.' },
  { semana: 20, txt: 'A partir de agora, você pode tomar a vacina dTpa, que protege o bebê contra a coqueluche nos primeiros meses. Peça na sala de vacina da sua unidade.' },
  { semana: 22, txt: 'O agente comunitário de saúde pode visitar você em casa durante a gestação. Se ele ainda não passou, avise a unidade. ' + ALERTA },
  { semana: 24, txt: 'Lembrete: a pressão alta na gravidez pode não dar sintomas. Não falte às consultas. Se a equipe pediu para você medir a pressão em casa, envie pelo Portal.' },
  { semana: 26, txt: 'Conhecer a maternidade de referência antes do parto ajuda a chegar tranquila. Pergunte à sua unidade qual é a sua e como chegar.' },
  { semana: 28, txt: 'Chegou o terceiro trimestre. É hora de repetir os testes de sífilis e HIV, e as consultas passam a ser a cada 15 dias. ' + ALERTA },
  { semana: 30, txt: 'Você tem direito a acompanhante de sua escolha no parto (Lei 11.108/2005). Converse em casa sobre quem vai com você.' },
  { semana: 32, txt: 'Comece a separar a bolsa da maternidade: documentos, cartão da gestante, roupas para você e para o bebê. ' + ALERTA },
  { semana: 34, txt: 'Amamentar logo na primeira hora protege o bebê. Na unidade, você pode tirar dúvidas sobre a pega e a posição.' },
  { semana: 36, txt: 'A partir de agora, as consultas são toda semana até o parto. Sinais de trabalho de parto: contrações regulares que não passam, perda de líquido ou sangue. ' + ALERTA },
  { semana: 38, txt: 'O bebê pode chegar a qualquer momento. Deixe a bolsa e os documentos à mão e combine o transporte. ' + ALERTA },
  { semana: 40, txt: 'Com 40 semanas, continue indo às consultas. Se passar de 41 semanas, a equipe vai combinar com você os próximos passos.' }
];
export const MENSAGENS_PUERPERIO = [
  { dia: 2, txt: 'Parabéns pelo bebê! Nos primeiros dias, sangramento parecido com menstruação é normal. Sangramento forte, febre ou dor que não passa: procure a maternidade ou ligue 192.' },
  { dia: 5, txt: 'A primeira semana depois do parto é importante: marque a consulta de puerpério e a do bebê na sua unidade. O teste do pezinho deve ser feito entre o 3º e o 5º dia.' },
  { dia: 14, txt: 'Tristeza, choro fácil e cansaço podem acontecer nas primeiras semanas. Se durar mais de duas semanas ou você pensar em se machucar, fale com a equipe hoje ou ligue 188 (CVV).' },
  { dia: 30, txt: 'Já pensou em planejamento reprodutivo? A unidade oferece métodos gratuitos, como DIU, implante e pílula. Converse na consulta de puerpério.' },
  { dia: 40, txt: 'Seu acompanhamento de puerpério está terminando. Se ainda não fez a consulta, procure a unidade esta semana. O agente comunitário também pode visitar você.' }
];
