/* Guia de navegação e dicas ao passar o cursor (v1.19).
   Uma única fonte de textos (GUIA) alimenta as duas coisas:
   1. a página guia.html, que explica cada área, seção, subseção e funcionalidade;
   2. a janela de dica que abre quando o cursor passa sobre uma seção, aba, botão ou cartão e fica aberta enquanto o
      cursor estiver sobre ele (ou sobre a própria janela). Pelo teclado, a dica aparece ao focar o item com Tab.
   As dicas são encontradas pelo nome que aparece na tela (sem diferença de acento, maiúscula ou número entre
   parênteses), pela ação do botão (data-act) ou por um texto próprio (atributo data-dica). */
(function () {
  'use strict';
  // escopo: 'portal' (área pública e Portal da Mulher), 'equipe' (profissionais), 'coop' (Sala de Cooperação), 'sala' (chamada)
  const GUIA = [
    { id: 'publico', escopo: 'portal', titulo: 'Página inicial e área pública', quem: 'Qualquer pessoa, sem login.',
      intro: 'É a porta de entrada do Conecta. Daqui a mulher pede atendimento, encontra unidades, lê os folhetos, pede ajuda em situação de violência, conhece a rede de proteção e participa. Os profissionais entram pelo link "Sou profissional de saúde".',
      secoes: [
        { t: 'Barra do topo', d: 'Fica no alto de todas as páginas, com os telefones de emergência e os ajustes de leitura.', itens: [
          ['SAMU|SAMU 192', 'Liga para o SAMU (192), a emergência de saúde.'],
          ['Mulher|Central da Mulher 180|Mulher 180', 'Liga para a Central de Atendimento à Mulher (180): gratuita, 24 horas, sem precisar dizer o nome.'],
          ['Guia', 'Abre este guia de navegação numa nova aba.'],
          ['Dicas', 'Liga ou desliga as janelas de dica que aparecem ao passar o cursor sobre as seções e os botões.'],
          ['Sou profissional de saúde', 'Abre a tela de login da equipe (unidades, regulação, especialistas, gestão e rede de proteção).'],
          ['Sou paciente: Portal da Mulher', 'Volta para a área da mulher: página inicial e login do Portal.'],
          ['A+|Letra maior', 'Aumenta o tamanho das letras em todo o Conecta. Clique de novo para voltar ao normal.'],
          ['Claro|Escuro|Usar o modo claro|Usar o modo escuro', 'Troca entre o modo claro e o modo escuro da tela.'],
          ['Sair rápido|Fecha esta página na hora', 'Fecha o Conecta na hora e abre um site neutro. Também apaga o que o Conecta guardou neste aparelho. Use se alguém se aproximar.'],
          ['Ouvir|Parar', 'Lê o texto em voz alta. Clique de novo para parar.']] },
        { t: 'Saúde da mulher no Pajeú', d: 'Os cartões da página inicial. Cada um leva a um serviço.', itens: [
          ['Pedir atendimento', 'Formulário para a equipe da unidade de saúde mais perto entrar em contato. Não precisa de login.'],
          ['Unidades de saúde', 'Lista das unidades de saúde com endereço, telefone, horário, serviços e equipes, por cidade.'],
          ['Saiba mais', 'Folhetos sobre saúde da mulher, gravidez, prevenção, proteção e direitos, todos com fontes oficiais. Podem ser ouvidos em voz alta.'],
          ['Direitos e rede de proteção', 'Mostra onde buscar CRAS, CREAS, delegacia, Defensoria, Ministério Público e outros serviços da sua cidade, conforme o que você precisa.'],
          ['Preciso de ajuda', 'Telefones de emergência, plano de segurança e pedido de contato sigiloso com a equipe de saúde.'],
          ['Participe', 'Consultas públicas, avaliação de serviços, propostas e agenda dos conselhos e conferências.'],
          ['Unidade móvel', 'Próximas datas da unidade móvel (carreta) nas cidades, com os serviços oferecidos e a inscrição.'],
          ['Sala de Cooperação Social do Pajeú', 'Abre a sala de dados do território: indicadores, mapas, diagnóstico participativo e plano popular dos 17 municípios.'],
          ['Entrar no meu Portal', 'Login da mulher no Portal, com o Cartão do SUS (CNS) ou CPF e senha.'],
          ['Primeiro acesso: tenho um código', 'Para quem recebeu da unidade um código de acesso: cria a senha e ativa o Portal.'],
          ['Peça acesso à sua unidade', 'Envia um pedido à sua unidade para receber o código de primeiro acesso ao Portal.'],
          ['Entrar com gov.br', 'Entra no Portal com a conta gov.br, quando o login gov.br estiver ligado.']] },
        { t: 'Também pelos canais oficiais do SUS', d: 'O Conecta é mais um caminho. Estes são os canais oficiais, que continuam valendo.', itens: [
          ['Meu SUS Digital', 'Aplicativo oficial do SUS: consultas, exames, vacinas e a Caderneta da Gestante digital.'],
          ['Gestante: Colo de Mãe', 'Programa do Governo de Pernambuco para gestação, pós-parto e bebê até 2 anos. Ligue 155 ou use o app PE.GOV.']] },
        { t: 'Pedir atendimento', d: 'Formulário curto: unidade, nome, celular com DDD, assunto e horário melhor para o contato. A equipe da unidade liga de volta.', itens: [
          ['Enviar pedido', 'Envia o pedido à equipe da unidade escolhida. Você recebe a confirmação na tela.'],
          ['Como usamos seus dados', 'Explica, em linguagem simples, quais dados o Conecta usa, para quê e como pedir correção ou exclusão (LGPD).']] },
        { t: 'Unidades de saúde', d: 'Cartões com cada unidade: endereço, telefones, horário, serviços e equipes. Os filtros ajudam a achar a mais perto.', itens: [
          ['Ver endereços e telefones', 'Abre a lista de unidades de saúde com endereço, telefone e horário.'],
          ['Secretaria e prefeitura|Contatos da secretaria', 'Telefones e endereços da Secretaria de Saúde e da prefeitura de cada cidade.']] },
        { t: 'Saiba mais', d: 'Biblioteca de folhetos. Escolha um tema ou um folheto para ler; cada um tem as fontes oficiais no fim e pode ser ouvido.', itens: [
          ['Todos', 'Mostra todos os folhetos, sem filtro de tema.'],
          ['Gravidez', 'Folhetos sobre pré-natal, sinais de alerta, direitos da gestante, plano de parto e pós-parto.'],
          ['Prevenção', 'Folhetos sobre preventivo, DNA-HPV, mamografia, vacinas, PrEP e PEP.'],
          ['Ciclo de vida', 'Folhetos sobre adolescência, planejamento reprodutivo, laqueadura, menstruação, endometriose, climatério e saúde mental.'],
          ['Proteção e direitos|Proteção', 'Folhetos sobre violência, medida protetiva, aborto previsto em lei, violência digital e política, diversidade e benefícios.'],
          ['Leia também', 'Outros folhetos do mesmo tema.']] },
        { t: 'Preciso de ajuda', d: 'Para quem está em situação de violência ou precisa de ajuda agora.', itens: [
          ['Em caso de emergência', 'Telefones que funcionam 24 horas: polícia (190), Central da Mulher (180), SAMU (192) e CVV (188).'],
          ['Plano de segurança', 'Perguntas sobre sinais de perigo e um plano passo a passo. Nada do que você marca é enviado nem guardado.'],
          ['Montar meu plano', 'Abre o plano de segurança: marque os sinais de perigo e os passos já feitos.'],
          ['Fechar e apagar', 'Fecha o plano de segurança e apaga tudo o que foi marcado.'],
          ['Pedir contato sigiloso da equipe|Pedir contato sigiloso', 'Pede que a equipe de saúde procure você com cuidado, no telefone e horário que você indicar. Só a equipe da unidade vê.']] },
        { t: 'Direitos e rede de proteção', d: 'Encontra o serviço certo da rede de proteção para a sua necessidade, na sua cidade.', itens: [
          ['O que você precisa?', 'Escolha a situação (violência, benefícios, documentos, orientação jurídica…) e o Conecta mostra a porta de entrada certa.'],
          ['Sua cidade', 'Filtra os serviços da rede pela sua cidade.'],
          ['Ouvidorias', 'Canais para reclamar, denunciar, sugerir ou elogiar um serviço público.']] },
        { t: 'Participe', d: 'Participação social: a comunidade opina e acompanha o que a gestão faz com as opiniões.', itens: [
          ['Consultas públicas', 'Perguntas abertas pela gestão. Responda enquanto a consulta estiver aberta.'],
          ['Avalie um serviço|Avaliar outro serviço', 'Dê uma nota de 1 a 5 e um comentário sobre um serviço de saúde ou da rede de proteção.'],
          ['Mande uma proposta|Mandar outra', 'Envie uma ideia ou pedido à gestão. Propostas publicadas aparecem para todos depois da moderação.'],
          ['Você disse, a gestão respondeu', 'Devolutivas da gestão: o que foi feito com as consultas e as propostas.'],
          ['Agenda dos conselhos e conferências', 'Datas das reuniões dos conselhos, conferências e audiências públicas.'],
          ['O que disseram dos serviços|Notas dos serviços', 'Média das avaliações de cada serviço e os comentários publicados.']] },
        { t: 'Rodapé', d: 'Quem faz o Conecta e onde ele está hospedado.', itens: [
          ['PICAPS, Plataforma de Inteligência Cooperativa com a Atenção Primária à Saúde|PICAPS', 'Realização: Plataforma de Inteligência Cooperativa com a Atenção Primária à Saúde. Abre o site em nova aba.'],
          ['Fiocruz', 'Realização: Fundação Oswaldo Cruz. Abre o site em nova aba.'],
          ['Plataforma Ágora, da Fiocruz|Ágora', 'Plataforma da Fiocruz onde o Conecta está. Abre o site em nova aba.']] }
      ] },
    { id: 'portal', escopo: 'portal', titulo: 'Portal da Mulher (com login)', quem: 'A mulher atendida, depois de entrar com CNS ou CPF e senha.',
      intro: 'Espaço pessoal da mulher: consultas, avisos da equipe, cuidados e exames, pressão arterial e pedidos. As abas ficam no alto da tela.',
      secoes: [
        { t: 'Abas do Portal', d: 'A navegação principal do Portal.', itens: [
          ['Início', 'Resumo do que importa agora: próximas consultas, avisos novos, cuidados pendentes e atalhos.'],
          ['Agenda|Minha agenda', 'Suas consultas marcadas e os pedidos de horário. Também é onde você escolhe um horário livre.'],
          ['Avisos|Avisos da unidade', 'Mensagens da equipe da sua unidade, inclusive de voz, e as suas dúvidas enviadas.'],
          ['Cuidados|Meus cuidados', 'Exames, vacinas e consultas recomendados para você, com o que está em dia e o que está pendente.'],
          ['Ajuda', 'Telefones de emergência, plano de segurança e pedido de contato sigiloso.'],
          ['Meus dados e avisos', 'Seus dados de cadastro, troca de senha, avisos no celular e privacidade.']] },
        { t: 'Minha agenda', d: 'Consultas previstas e já realizadas, e os pedidos que ainda esperam horário.', itens: [
          ['Escolher um horário', 'Mostra os horários livres da sua unidade para você marcar uma consulta ou atendimento.'],
          ['Escolher outro', 'Volta para a lista de horários e escolhe outro.'],
          ['Meus pedidos sem horário|Aguardando agendamento', 'Pedidos que a equipe ainda vai marcar. Você recebe aviso quando houver horário.'],
          ['Previstos', 'Consultas e atendimentos marcados daqui para a frente.'],
          ['Realizados e anteriores', 'Histórico das consultas que já passaram.'],
          ['Vou estar lá', 'Confirma que você vai à consulta. A equipe fica sabendo.'],
          ['Não posso ir', 'Avisa a equipe que você não poderá ir, para o horário ser usado por outra pessoa.'],
          ['Remarcar', 'Escolhe outro horário para a mesma consulta.']] },
        { t: 'Avisos', d: 'Conversa com a equipe da unidade.', itens: [
          ['Tirar uma dúvida com a equipe', 'Envia uma pergunta à equipe. Marque se tem algum sinal de alerta: nesse caso o Conecta orienta procurar atendimento.'],
          ['Enviar outra dúvida', 'Abre de novo o formulário de dúvida.'],
          ['A equipe abriu uma videochamada', 'A equipe chamou você para uma teleconsulta. Toque para entrar na sala de vídeo.']] },
        { t: 'Cuidados', d: 'O que é recomendado para a sua idade e momento de vida, conforme as orientações do Ministério da Saúde.', itens: [
          ['Exames de prevenção', 'Preventivo (DNA-HPV ou citologia), mamografia e outros exames de rotina, com a data do último e do próximo.'],
          ['Resultados de exames', 'Resultados que a equipe registrou, com a orientação do que fazer.'],
          ['Pedir para fazer o exame', 'Pede à equipe para marcar um exame que está pendente.']] },
        { t: 'Pressão', d: 'Para gestantes e mulheres que acompanham a pressão em casa.', itens: [
          ['Minha pressão', 'Abre a tela para enviar a medida da pressão e ver o histórico.'],
          ['Enviar minha pressão', 'Envia a medida à equipe. Se a pressão estiver alta ou houver sintoma, o Conecta avisa a equipe e orienta você na hora.'],
          ['Minhas medidas', 'Gráfico e lista das medidas enviadas e das feitas na unidade.']] },
        { t: 'Unidade móvel', d: 'Datas da carreta ou unidade móvel nas cidades.', itens: [
          ['Unidade móvel: próximas datas', 'Lista das próximas ações, com cidade, local, serviços e vagas.'],
          ['Quero participar', 'Faz a sua inscrição na ação da unidade móvel.'],
          ['Cancelar inscrição', 'Desfaz a inscrição e libera a vaga.']] },
        { t: 'Meus dados e avisos', d: 'Conta da mulher no Portal.', itens: [
          ['Meus dados', 'Dados de cadastro que a unidade tem de você. Para corrigir, peça à unidade.'],
          ['Ativar avisos', 'Liga os avisos no celular ou computador (consulta marcada, mensagem nova). Os avisos nunca trazem dado de saúde.'],
          ['Desativar neste aparelho', 'Desliga os avisos neste aparelho.'],
          ['Pedir correção, informação ou exclusão', 'Envia à unidade um pedido sobre os seus dados (LGPD).']] }
      ] },
    { id: 'login', escopo: 'equipe', titulo: 'Entrar como profissional', quem: 'Profissionais de saúde, regulação, especialistas, gestão e rede de proteção.',
      intro: 'Tela de login da equipe. Cada pessoa tem o seu usuário; o que aparece depois do login depende do perfil.',
      secoes: [
        { t: 'Login da equipe', d: 'Usuário (e-mail ou login) e senha. Quem tem segundo fator digita também o código do aplicativo autenticador.', itens: [
          ['Entrar', 'Confere o usuário e a senha e abre a área do seu perfil.'],
          ['Voltar', 'Volta à tela anterior.'],
          ['Ative o segundo fator', 'Para perfis com acesso amplo, o Conecta pede o código de um aplicativo autenticador além da senha.']] }
      ] },
    { id: 'unidade', escopo: 'equipe', titulo: 'Unidade de saúde', quem: 'Enfermeira, médico, dentista, eMulti, técnica de enfermagem, recepção, agentes comunitários (ACS e ACE), supervisão e secretaria.',
      intro: 'Área de trabalho da equipe da APS. As abas mudam conforme o perfil: o ACS, por exemplo, vê a lista do dia, os pedidos da área e a sua microárea.',
      secoes: [
        { t: 'Topo da área da equipe', d: 'Fica no alto de todas as telas da equipe.', itens: [
          ['Áreas', 'As áreas que o seu perfil pode usar (Unidade de saúde, Regulação, Especialista, Gestão, Rede de proteção). Clique numa área para ver as telas dela.'],
          ['Território', 'Atalho para a Sala de Cooperação Social do Pajeú, com os dados do território.'],
          ['Guia de navegação', 'Abre este guia numa nova aba, já na área em que você está.'],
          ['Minha conta', 'Abre a sua conta: troca de senha, segundo fator, aparência, avisos, uso sem internet e sair.']] },
        { t: 'Abas da unidade', d: 'A navegação principal da equipe.', itens: [
          ['Início', 'Resumo do dia: próximas teleinterconsultas, pedidos novos, alertas e atalhos.'],
          ['Agenda', 'Horários da unidade: publicar vagas, marcar, confirmar, remarcar e registrar o que aconteceu.'],
          ['Pedidos|Pedidos da área', 'Pedidos de atendimento e de ajuda que chegaram pelo Portal e pela área pública, e as conversas com as mulheres.'],
          ['Mulheres|Minha microárea', 'Cadastro das mulheres da unidade (ou da microárea do ACS) e a ficha de cada uma.'],
          ['Lista do dia', 'Quem a equipe ou o ACS deve procurar hoje: visitas prioritárias, gestantes e puérperas, prevenção pendente.'],
          ['Indicadores', 'Indicadores C3 e C7 da equipe, atenção especializada, desigualdades por raça/cor e devolutiva do rastreamento.'],
          ['Alertas', 'Alertas de pressão alta e sintomas enviados pelas gestantes. Os urgentes aparecem primeiro.'],
          ['Teleinterconsulta', 'Pedido de opinião de um especialista sobre o caso de uma mulher, com anexos e consentimento.'],
          ['Teleconsultas', 'Salas de vídeo para teleconsulta com a mulher ou reunião entre profissionais, e as gravações.']] },
        { t: 'Início', d: 'Painel de entrada da unidade.', itens: [
          ['Próximas teleinterconsultas', 'Teleinterconsultas já marcadas pela regulação para mulheres desta unidade, com o link da sala.'],
          ['Meus pedidos', 'Teleinterconsultas que você pediu e em que situação estão (na fila, agendada, concluída).'],
          ['Cadastrar mulher', 'Abre o cadastro de uma nova mulher na unidade.'],
          ['Sala', 'Entra na sala de vídeo da teleinterconsulta.']] },
        { t: 'Agenda', d: 'Agenda da unidade, por profissional e tipo de atendimento.', itens: [
          ['Publicar horários', 'Cria vagas na agenda (dia, hora, profissional, tipo, presencial ou por vídeo). As vagas aparecem para as mulheres no Portal.'],
          ['Agendar para uma pessoa', 'Marca um horário para uma mulher cadastrada, sem ela precisar pedir.'],
          ['Pedido direto', 'Pedido de atendimento sem horário: a mulher pede e a equipe escolhe a vaga.'],
          ['Responda aos pedidos para continuar', 'Há pedidos de horário esperando resposta. Confirme, remarque ou indefira cada um.'],
          ['Confirmar', 'Confirma o horário pedido. A mulher recebe o aviso.'],
          ['Reagendar', 'Abre a escolha de outro horário para o atendimento.'],
          ['Reagendar e avisar', 'Grava o novo horário e avisa a mulher.'],
          ['Indeferir', 'Recusa o pedido, com um motivo que a mulher recebe.'],
          ['Indeferir e avisar', 'Recusa o pedido e envia o motivo à mulher.'],
          ['Registrar o que aconteceu', 'Depois do horário, marque se o atendimento foi realizado ou se a pessoa faltou.'],
          ['Realizado', 'Marca o atendimento como feito.'],
          ['Faltou', 'Marca a falta. Ajuda a equipe a fazer busca ativa.'],
          ['Cancelar e avisar', 'Cancela o atendimento marcado e avisa a mulher.'],
          ['Excluir horário', 'Apaga uma vaga que ainda não foi ocupada.'],
          ['Verificar de novo', 'Atualiza a lista de pedidos vencidos.'],
          ['Feriados', 'Feriados em que a agenda não abre vagas. Os nacionais entram sozinhos; os municipais são cadastrados aqui.']] },
        { t: 'Pedidos', d: 'Tudo o que a população pede à unidade: atendimento, contato sigiloso, dúvidas e mensagens.', itens: [
          ['Pedidos de atendimento', 'Pedidos feitos pela área pública ou pelo Portal. Os sigilosos (violência) vêm destacados e só a equipe da unidade vê.'],
          ['Avisar que recebi', 'Avisa a mulher que o pedido chegou e que a equipe vai entrar em contato.'],
          ['Encaminhar à unidade', 'O ACS repassa o pedido à equipe da unidade.'],
          ['Cadastrar', 'Cadastra no Conecta a mulher que fez o pedido, aproveitando os dados informados.'],
          ['Resolver', 'Encerra o pedido com um desfecho, que a mulher recebe.'],
          ['Ligar', 'Liga para o telefone informado no pedido.'],
          ['Conversas', 'Mensagens trocadas com as mulheres pelo Portal.'],
          ['Responder', 'Abre a conversa para responder.'],
          ['Ver todas as mensagens', 'Mostra todas as conversas da unidade.'],
          ['Resolvidos recentemente', 'Pedidos encerrados nos últimos dias.'],
          ['Ver resolvidas|Ver abertas', 'Alterna entre os pedidos abertos e os resolvidos.'],
          ['Marcar mensagens como resolvidas', 'Marca a conversa como respondida e tira da lista de pendentes.']] },
        { t: 'Lista do dia', d: 'Roteiro de busca ativa, montado a partir das regras de cuidado.', itens: [
          ['Visitas prioritárias', 'Gestantes e puérperas que precisam de visita do ACS: sem consulta recente, faltosas, com alerta.'],
          ['Registrar visita', 'Registra a visita domiciliar feita hoje.'],
          ['Gestantes e puérperas', 'Todas as gestantes e puérperas da área, com a semana de gestação e o que falta no pré-natal.'],
          ['Prevenção pendente', 'Mulheres com preventivo, mamografia ou vacina atrasados.'],
          ['Pedidos para responder', 'Pedidos da área ainda sem resposta.'],
          ['Ficha', 'Abre a ficha da mulher.']] },
        { t: 'Indicadores', d: 'Espelho dos indicadores do cofinanciamento da APS e do acompanhamento da equipe. O número oficial é o do Siaps.', itens: [
          ['Boas práticas da gestação e do puerpério', 'Indicador C3: 11 boas práticas por gestação, de 0 a 100 pontos.'],
          ['Prevenção do câncer e saúde sexual e reprodutiva', 'Indicador C7: preventivo, vacina HPV, consulta de saúde sexual e reprodutiva e mamografia.'],
          ['Atenção especializada: do encaminhamento ao diagnóstico', 'Encaminhamentos em aberto, os que passaram do prazo de 30 dias na suspeita de câncer, a mediana até o diagnóstico e a proporção diagnosticada no prazo.'],
          ['Indicadores por raça/cor', 'Os mesmos indicadores separados por raça/cor autodeclarada, para mostrar onde o cuidado não chega igual.'],
          ['Importar resultados|Importar devolutiva', 'Importa a planilha de resultados do rastreamento do colo do útero.'],
          ['Baixar devolutiva', 'Baixa, em CSV, a devolutiva do rastreamento para conferir com o laboratório.']] },
        { t: 'Alertas', d: 'Alertas gerados pelas medidas de pressão e sintomas das gestantes, pelo protocolo de pressão na gestação.', itens: [
          ['Registrar contato e encerrar alerta', 'Registra o que a equipe fez (ligação, visita, encaminhamento) e encerra o alerta.']] },
        { t: 'Teleinterconsulta', d: 'Pedido de apoio de um especialista ao caso de uma mulher. A regulação organiza a fila e marca a sala.', itens: [
          ['Pedidos de teleinterconsulta', 'Lista dos pedidos feitos pela unidade.'],
          ['Trocar', 'Escolhe outra mulher para o pedido.'],
          ['O que você precisa do especialista?', 'Escreva a pergunta clínica: o que já foi feito e o que você quer saber.'],
          ['Anexar|Exames, laudos ou cartão da gestante', 'Junta exames, laudos ou foto do cartão da gestante (até 10 MB).'],
          ['A mulher concordou com a teleinterconsulta', 'Confirme que a mulher concordou e que o termo foi registrado. Sem isso o pedido não é enviado.'],
          ['Enviar à regulação|Enviar pedido', 'Envia o pedido para a fila regional.']] }
      ] },
    { id: 'ficha', escopo: 'equipe', titulo: 'Ficha da mulher', quem: 'Equipe da unidade (o que cada perfil vê e edita depende da função).',
      intro: 'Abre ao escolher uma mulher na aba Mulheres. Reúne cadastro, pressão, exames, acompanhamento, contato e rede de proteção. Quem vê todas as unidades (administração e coordenação) informa o motivo antes de abrir.',
      secoes: [
        { t: 'Cadastro', d: 'Dados da mulher, inclusive nome social, raça/cor autodeclarada, povo ou comunidade e deficiência.', itens: [
          ['Editar', 'Abre o cadastro para corrigir ou completar os dados.'],
          ['Nome social', 'Como ela quer ser chamada. Aparece na ficha e nas listas no lugar do nome do documento.'],
          ['Raça/cor (autodeclarada)', 'Pergunte à mulher. Serve para medir desigualdades no cuidado, só em indicadores agregados.'],
          ['Novo pedido', 'Abre um pedido de teleinterconsulta para esta mulher.'],
          ['Motivo do acesso', 'Quem vê todas as unidades informa por que está abrindo a ficha. O motivo fica no registro de acessos (LGPD).'],
          ['Abrir a ficha', 'Confirma o motivo e abre a ficha.']] },
        { t: 'Pressão arterial', d: 'Gráfico e lista das medidas feitas na unidade e enviadas pelo Portal, com o nível do alerta.', itens: [
          ['Pressão registrada', 'Última medida e o nível: normal, atenção ou urgente.']] },
        { t: 'Exames e prevenção', d: 'Exames de rastreamento e seus resultados, com a conduta indicada pelo protocolo.', itens: [
          ['Registrar exame', 'Registra um exame (DNA-HPV, citologia, mamografia e outros) e o resultado.'],
          ['Conduta do rastreamento', 'O que fazer agora, pelo resultado do DNA-HPV e da citologia (protocolo versionado).']] },
        { t: 'Acompanhamento', d: 'Atendimentos e cuidados registrados no Conecta, os indicadores da mulher e os encaminhamentos em aberto.', itens: [
          ['Registrar atendimento', 'Registra consulta, vacina, teste rápido, visita, triagem pós-parto, planejamento reprodutivo ou encaminhamento à especializada.'],
          ['Registrar parto ou desfecho', 'Encerra a gestação com o desfecho (parto, aborto, outro) e abre o puerpério.'],
          ['Ver os registros', 'Mostra todos os atendimentos registrados.'],
          ['Encaminhamentos em aberto', 'Encaminhamentos à atenção especializada que ainda não chegaram ao diagnóstico, com os dias de espera e o prazo.'],
          ['Atualizar', 'Atualiza a etapa do encaminhamento (marcado, feito, diagnóstico, tratamento ou cancelado).'],
          ['Notificação|Salvar e marcar como notificada no Sinan', 'Ficha de notificação de violência para o Sinan, preenchida e marcada como notificada.']] },
        { t: 'Contato', d: 'Todos os jeitos de falar com a mulher, com o registro de cada contato.', itens: [
          ['Teleconsulta agora', 'Abre na hora uma sala de vídeo e chama a mulher pelo Portal.'],
          ['Ligar pela central', 'Liga para a mulher pela central telefônica do Conecta, sem mostrar o número pessoal da profissional.'],
          ['Registrar contato', 'Anota um contato feito por fora (ligação, visita, recado).'],
          ['Mensagem pelo Portal', 'Escreve uma mensagem que chega nos Avisos do Portal da mulher. Há modelos prontos.'],
          ['Escrever do zero', 'Começa a mensagem sem modelo.'],
          ['Gravar mensagem de voz', 'Grava um áudio para a mulher ouvir no Portal.'],
          ['Parar e enviar', 'Para a gravação e envia o áudio.'],
          ['Enviar pelo Portal', 'Envia a mensagem escrita.'],
          ['Convidar para o Portal|Código de acesso ao Portal', 'Gera o código de primeiro acesso para a mulher ativar o Portal.'],
          ['Bloquear', 'Bloqueia o acesso da mulher ao Portal (por exemplo, se o celular foi perdido).']] },
        { t: 'Rede de proteção', d: 'Encaminhamentos à assistência social e comunicações de violência, sempre com consentimento.', itens: [
          ['Encaminhar à rede', 'Encaminha a mulher ao CRAS, CREAS ou outro serviço, com o consentimento dela, que pode ser retirado.'],
          ['Comunicação à polícia (Lei 13.931)', 'Comunicação obrigatória à autoridade policial nos casos de violência, sem o nome da mulher por padrão.']] }
      ] },
    { id: 'regulacao', escopo: 'equipe', titulo: 'Regulação', quem: 'Equipe de regulação do consórcio ou da secretaria.',
      intro: 'Organiza a fila regional de teleinterconsultas e marca os horários com os especialistas.',
      secoes: [
        { t: 'Fila regional', d: 'Pedidos de todas as unidades, ordenados pela prioridade. A pontuação mostra por que cada pedido está naquela posição.', itens: [
          ['Linha de cuidado|Todas', 'Filtra a fila por linha de cuidado (pré-natal, colo do útero, mama…).'],
          ['Agendar e avisar a UBS e a mulher', 'Marca a teleinterconsulta. A unidade vê na hora e a mulher recebe o aviso no Portal.']] },
        { t: 'Agenda dos especialistas', d: 'Horários dos especialistas e as teleinterconsultas marcadas.', itens: [] }
      ] },
    { id: 'especialista', escopo: 'equipe', titulo: 'Especialista', quem: 'Médicas e médicos especialistas que respondem às teleinterconsultas.',
      intro: 'Lista das teleinterconsultas marcadas e o registro clínico de cada atendimento.',
      secoes: [
        { t: 'Consultas', d: 'Teleinterconsultas agendadas e concluídas, filtradas pela especialidade.', itens: [
          ['Agendadas', 'Teleinterconsultas marcadas com você.'],
          ['Concluídas', 'Teleinterconsultas já respondidas.'],
          ['Atender', 'Abre o caso e a sala de vídeo com a equipe da unidade.']] },
        { t: 'Atendimento', d: 'Registro da teleinterconsulta no formato SOAP e envio aos sistemas do SUS.', itens: [
          ['Registro da teleinterconsulta (SOAP)', 'Subjetivo, objetivo, avaliação e plano. O texto volta para a unidade.'],
          ['Registro', 'Mostra o registro gerado (ficha LEDI para o PEC e Bundle FHIR para a RNDS).'],
          ['Enviar ao PEC de|Enviar ao PEC', 'Envia a ficha ao PEC do e-SUS APS do município da mulher.'],
          ['Enviar ao repositório FHIR', 'Envia o registro ao repositório FHIR do consórcio.'],
          ['Copiar', 'Copia o conteúdo do registro.'],
          ['Baixar .json|Baixar .esus', 'Baixa o arquivo do registro.']] }
      ] },
    { id: 'teleconsultas', escopo: 'equipe', titulo: 'Teleconsultas e gravações', quem: 'Profissionais que fazem teleconsulta ou reunião por vídeo; a coordenação cuida da custódia das gravações.',
      intro: 'Salas de vídeo cifradas entre os aparelhos. A gravação só acontece com o consentimento de todos e fica guardada num cofre cifrado.',
      secoes: [
        { t: 'Teleconsultas e reuniões', d: 'Salas marcadas e abertas.', itens: [
          ['Nova sala', 'Cria uma teleconsulta com uma mulher ou uma reunião entre profissionais, para agora ou para depois.'],
          ['Abrir agora', 'Cria a sala e entra na hora.'],
          ['Reenviar convite', 'Manda de novo o convite da sala para os participantes.'],
          ['Encerradas e passadas', 'Salas que já aconteceram.'],
          ['Gravações', 'Gravações feitas nas salas, guardadas cifradas.'],
          ['Assistir', 'Abre a gravação para assistir (pede a frase do cofre).'],
          ['Baixar vídeo', 'Baixa o vídeo aberto.'],
          ['Baixar cifrada', 'Baixa a gravação ainda cifrada, para guardar fora do servidor.'],
          ['Apagar do servidor', 'Apaga a gravação do servidor depois de baixada.'],
          ['Apagar sem cópia', 'A coordenação apaga a gravação sem cópia (por exemplo, a pedido da mulher).']] },
        { t: 'Cofres e custódia', d: 'As chaves que protegem as gravações.', itens: [
          ['Meu cofre de gravações', 'O seu cofre pessoal: só quem sabe a frase abre as gravações.'],
          ['Criar cofre novo', 'Cria um cofre novo para as próximas gravações.'],
          ['Abrir o cofre', 'Digita a frase para abrir as gravações neste aparelho.'],
          ['Trancar o cofre neste aparelho', 'Fecha o cofre aberto neste aparelho.'],
          ['Chave de custódia da coordenação', 'Cópia de segurança da coordenação, para não perder gravações se um profissional sair.']] }
      ] },
    { id: 'gestao', escopo: 'equipe', titulo: 'Gestão', quem: 'Coordenação, secretaria de saúde e administração do sistema. Algumas abas são só da administração.',
      intro: 'Acompanhamento da rede e configuração do Conecta: unidade móvel, conteúdos, protocolos, unidades, usuários, integrações e registro de acessos.',
      secoes: [
        { t: 'Abas da gestão', d: 'A navegação principal da gestão.', itens: [
          ['Painel', 'Visão geral: pedidos por linha de cuidado, por unidade, teleinterconsultas realizadas e tempos de espera.'],
          ['Unidade móvel', 'Agenda das ações da unidade móvel nas cidades e as inscrições.'],
          ['Conteúdos', 'Revisão e publicação dos folhetos do Saiba mais.'],
          ['Protocolos', 'Regras clínicas com versão, fontes e parâmetros, e a validação pela responsável clínica.'],
          ['Unidades', 'Cadastro das unidades de saúde e importação do CNES.'],
          ['Usuários', 'Cadastro dos profissionais e das contas.'],
          ['Integrações', 'Conexões com PEC, RNDS, gov.br, vídeo, telefonia e mensagens.'],
          ['Registros', 'Registros gerados para os sistemas do SUS (fichas LEDI e documentos FHIR).'],
          ['Acessos (LGPD)', 'Quem acessou quais dados, quando e de onde, e a verificação da trilha de auditoria.']] },
        { t: 'Painel da gestão', d: 'Números da rede para acompanhar e decidir.', itens: [
          ['Pedidos por linha de cuidado', 'Quantos pedidos de teleinterconsulta há em cada linha de cuidado.'],
          ['Por unidade', 'Pedidos e teleinterconsultas por unidade de saúde.'],
          ['Realizadas', 'Teleinterconsultas concluídas no período.'],
          ['Primeiros passos', 'Lista do que falta configurar para começar a usar o Conecta.']] },
        { t: 'Unidade móvel', d: 'Ações da carreta ou unidade móvel.', itens: [
          ['Marcar ação', 'Cria uma ação da unidade móvel: cidade, local, data, serviços e vagas.'],
          ['Inscritas', 'Mulheres inscritas na ação.']] },
        { t: 'Conteúdos educativos', d: 'Folhetos do Saiba mais. Só os revisados aparecem no Portal.', itens: [
          ['Novo conteúdo', 'Cria um folheto novo, com tema, texto e fontes.'],
          ['Revisar', 'Abre o folheto para revisar o texto e as fontes e decidir se vai para o Portal.'],
          ['Publicado no Portal', 'Marca o folheto como revisado e publicado.'],
          ['Remover áudio', 'Tira a gravação do folheto; o Portal passa a ler com a voz do celular.']] },
        { t: 'Protocolos clínicos', d: 'Cada regra que gera alerta, conduta ou indicador, com versão, data de vigência, fontes e parâmetros.', itens: [
          ['Parâmetros e fontes', 'Os números que a regra usa e as fontes oficiais.'],
          ['Registrar validação', 'A responsável clínica valida a versão com nome e registro profissional. Quando a versão muda, é preciso validar de novo.']] },
        { t: 'Unidades de saúde', d: 'Cadastro das unidades: CNES, INE, município e telefone.', itens: [
          ['Território e importação do CNES', 'Quantos estabelecimentos cada um dos 17 municípios tem no cadastro, e a importação de novas unidades.'],
          ['Importar planilha do CNES', 'Lê uma planilha do CNES (modelo do Conecta ou arquivo tbEstabelecimento) e inclui as unidades públicas do Pajeú.'],
          ['Baixar o modelo', 'Baixa a planilha modelo para preencher as unidades à mão.'],
          ['Nova unidade', 'Cadastra uma unidade manualmente.'],
          ['Cadastrar unidade', 'Leva ao cadastro de unidades.']] },
        { t: 'Profissionais', d: 'Contas da equipe, com perfil, unidade e permissões.', itens: [
          ['Novo profissional', 'Cria a conta de um profissional, com perfil e unidade.'],
          ['Nova senha', 'Gera uma senha provisória para o profissional.'],
          ['Remover 2º fator', 'Tira o segundo fator de quem perdeu o celular. A pessoa configura de novo no próximo login.'],
          ['Ativar|Desativar', 'Libera ou bloqueia o acesso do profissional.']] },
        { t: 'Integrações', d: 'Conexões do Conecta com outros sistemas.', itens: [
          ['PEC do e-SUS APS por município', 'Endereço e credencial do PEC de cada município, para enviar as fichas.'],
          ['Testar conexão', 'Confere se o Conecta consegue falar com o PEC do município.'],
          ['e-SUS APS · identificação do sistema', 'CNPJ e dados do sistema que envia as fichas LEDI.'],
          ['Verificar repositório FHIR', 'Confere a conexão com o repositório FHIR.'],
          ['RNDS · Ministério da Saúde', 'Certificado e envio dos documentos à Rede Nacional de Dados em Saúde.'],
          ['Testar autenticação', 'Confere se o certificado da RNDS é aceito.'],
          ['Enviar a fila agora', 'Envia à RNDS os documentos que estão esperando.'],
          ['Reenviar', 'Tenta de novo o envio de um documento que falhou.'],
          ['Login gov.br', 'Configuração do login com a conta gov.br no Portal.'],
          ['Vídeo, gravações e canais de contato', 'Servidores de vídeo, central telefônica, WhatsApp e SMS.'],
          ['Testar', 'Confere se o canal está funcionando.'],
          ['Programa Colo de Mãe (SES-PE)', 'Ligação com o programa estadual de acompanhamento de gestantes.']] },
        { t: 'Registros gerados', d: 'Fichas e documentos gerados a cada teleinterconsulta, com a situação do envio.', itens: [] },
        { t: 'Registro de acessos', d: 'Auditoria exigida pela LGPD.', itens: [
          ['Trilha de auditoria íntegra', 'Cada registro guarda o resumo do anterior. Se alguém alterar ou apagar um registro por fora do sistema, a verificação mostra onde.'],
          ['Atualizar', 'Busca os registros mais recentes e verifica a trilha de novo.']] }
      ] },
    { id: 'conta', escopo: 'equipe', titulo: 'Minha conta (equipe)', quem: 'Todos os profissionais.',
      intro: 'Abre ao clicar no círculo com as suas iniciais, no canto do topo.',
      secoes: [
        { t: 'Minha conta', d: 'Preferências e segurança da sua conta.', itens: [
          ['Trocar senha', 'Muda a sua senha.'],
          ['Sair', 'Encerra a sessão neste aparelho.'],
          ['Aparência', 'Tema e tamanho das letras.'],
          ['Segundo fator de login', 'Liga a confirmação com código do aplicativo autenticador, além da senha.'],
          ['Ativar o segundo fator', 'Mostra o QR code para cadastrar o Conecta no aplicativo autenticador.'],
          ['Uso sem internet neste aparelho', 'Guarda os dados cifrados neste aparelho para trabalhar sem internet. Use só em aparelho pessoal.'],
          ['Este aparelho é só meu', 'Confirma que o aparelho é pessoal e liga o uso sem internet.']] }
      ] },
    { id: 'rede', escopo: 'equipe', titulo: 'Rede de proteção', quem: 'CRAS, CREAS, delegacia, Defensoria, Ministério Público, conselhos e coordenação da rede.',
      intro: 'Recebe os encaminhamentos feitos pela saúde (com consentimento da mulher), as comunicações de violência e cuida da participação social.',
      secoes: [
        { t: 'Abas da rede', d: 'A navegação da rede de proteção. O que aparece depende do serviço.', itens: [
          ['Encaminhamentos', 'Encaminhamentos recebidos pelo seu serviço (ou enviados pela unidade de saúde).'],
          ['Comunicações (Lei 13.931)', 'Comunicações de violência à autoridade policial e os ofícios gerados.'],
          ['Rede de serviços', 'Cadastro dos serviços da rede (CRAS, CREAS, delegacia…), com endereço e contatos.'],
          ['Participação', 'Moderação de propostas e avaliações, consultas públicas e agenda dos conselhos.'],
          ['Relatório', 'Relatório agregado, sem nomes, para o Ministério Público e a gestão.']] },
        { t: 'Encaminhamentos', d: 'Cada encaminhamento mostra o que a mulher autorizou compartilhar.', itens: [
          ['Recebi', 'Confirma que o serviço recebeu o encaminhamento.'],
          ['Em acompanhamento', 'Marca que a mulher está sendo acompanhada pelo serviço.'],
          ['Concluído', 'Encerra o acompanhamento.'],
          ['Recusado', 'Registra que o encaminhamento não foi aceito, com o motivo.'],
          ['Retirar autorização', 'A mulher desistiu: o encaminhamento é revogado e os contatos dela são apagados do serviço.'],
          ['Meus encaminhamentos', 'Encaminhamentos feitos pela sua unidade de saúde.'],
          ['Encerrados', 'Encaminhamentos concluídos, recusados ou revogados.']] },
        { t: 'Comunicações (Lei 13.931)', d: 'Comunicação de casos de violência contra a mulher atendidos na saúde.', itens: [
          ['Ver e imprimir o ofício', 'Mostra o ofício pronto para imprimir e entregar.'],
          ['Imprimir', 'Imprime o documento aberto.']] },
        { t: 'Participação', d: 'Moderação e respostas à comunidade.', itens: [
          ['Para moderar', 'Propostas e avaliações novas esperando revisão.'],
          ['Publicar', 'Publica a proposta ou o comentário na área pública.'],
          ['Não publicar', 'Arquiva sem publicar (por exemplo, com dado pessoal ou ofensa).'],
          ['Propostas publicadas sem resposta', 'Propostas que ainda esperam a devolutiva da gestão.'],
          ['Nova consulta', 'Abre uma consulta pública nova.'],
          ['Abrir|Encerrar', 'Abre ou encerra uma consulta pública.'],
          ['Publicar devolutiva', 'Publica o que a gestão fez com as respostas da consulta.'],
          ['Consultas encerradas', 'Consultas que já fecharam, com as devolutivas.']] }
      ] },
    { id: 'coop', escopo: 'coop', titulo: 'Sala de Cooperação Social do Pajeú', quem: 'Qualquer pessoa. É só de consulta: não recebe cadastro, relato nem dado pessoal.',
      intro: 'Sala de dados do território: indicadores públicos dos 17 municípios do Sertão do Pajeú, mapas, cartografia social, diagnóstico participativo e plano popular (feitos em Tabira e Solidão) e o recorte de gênero.',
      secoes: [
        { t: 'Escolher o território', d: 'Os botões com as fachadas das cidades escolhem o recorte de todas as telas.', itens: [
          ['Tabira e Solidão', 'Mostra os dois municípios onde foram feitos a cartografia social, o diagnóstico e o plano popular.'],
          ['Pajeú inteiro|Todo o Pajeú|17 municípios', 'Mostra os 17 municípios juntos.'],
          ['Voltar ao Conecta', 'Volta para a página inicial do Conecta.'],
          ['Conecta Pajeú Mulher', 'Marca do Conecta. Leva à página inicial do Conecta Pajeú Mulher.'],
          ['Guia', 'Abre o guia de navegação numa nova aba, já na parte da Sala de Cooperação.']] },
        { t: 'Situação', d: 'Como está o território hoje.', itens: [
          ['Painel', 'Os indicadores-chave do território escolhido, com fonte e ano.'],
          ['Dados e inteligência', 'Todas as camadas de dados, em subseções.'],
          ['Mapas|Estúdio de mapas', 'Mapas dos indicadores por município, com exportação.'],
          ['Linha do tempo', 'Fatos e marcos do território em ordem de data.']] },
        { t: 'Dados e inteligência', d: 'Subseções da aba Dados e inteligência.', itens: [
          ['Onde estamos', 'Apresentação do território e das cidades.'],
          ['Fatores (6 eixos)', 'Os fatores de risco e de proteção apontados pela comunidade, em seis eixos.'],
          ['Indicadores territoriais', 'Indicadores públicos por tema, com valor, ano e fonte. Escolha até 8 para comparar.'],
          ['Clima (AdaptaBrasil)', 'Riscos climáticos hoje e nas projeções, do AdaptaBrasil.'],
          ['Diagnóstico|Diagnóstico de', 'Resultado do diagnóstico participativo.'],
          ['Cartografia social|Cartografia social de', 'O mapa feito pela comunidade, com os fatores e suas notas de importância.'],
          ['Dados primários', 'Dados coletados no próprio território.'],
          ['Plano popular', 'As estratégias que a comunidade construiu para cada fator: o que fazer, quem e quando.'],
          ['Estudos e documentos', 'Estudos e documentos que já existem sobre o território.'],
          ['Contexto regional', 'O Pajeú no Sertão e em Pernambuco.'],
          ['Fontes e proveniência', 'De onde vem cada dado e quando foi atualizado.'],
          ['Conferência dos dados', 'Checagens de consistência dos dados.'],
          ['Exportar|Exportar relatório', 'Baixa tabelas, dados e relatório para imprimir.']] },
        { t: 'Ciclo', d: 'Do que a comunidade sinaliza até a resposta pública.', itens: [
          ['Sinais|O que a comunidade sinalizou', 'Os fatores apontados na cartografia social, com a nota de importância (0 a 10).'],
          ['Resposta|Resposta: as ações e os prazos', 'Cada ação do plano popular com o prazo combinado. O status compara o prazo com hoje.'],
          ['Ciclo|O ciclo do sinal à resposta', 'Como uma preocupação da comunidade vira ação pública e volta como devolutiva.'],
          ['Como participar', 'Onde levar as ações do plano: associações, conselhos, secretarias e câmara.']] },
        { t: 'Pajeú Mulher', d: 'Recorte de gênero da sala, com dados sobre as mulheres do território.', itens: [
          ['Painel da mulher', 'Indicadores-chave das mulheres no território escolhido.'],
          ['Ciclo de vida', 'Dados das mulheres por idade: nascimentos, gravidez na adolescência, envelhecimento.'],
          ['Trabalho, renda e autonomia', 'Mulheres e homens no trabalho, renda e casas chefiadas por mulheres.'],
          ['Educação', 'Mulheres e homens na escola.'],
          ['Saúde da mulher', 'Indicadores de saúde da mulher do território.'],
          ['Violência e rede de proteção', 'Violência contra a mulher, tipos, idade das vítimas e onde buscar ajuda.'],
          ['Clima e cuidado', 'Como o clima e a falta de água pesam sobre o trabalho de cuidado das mulheres.'],
          ['A escuta no território', 'O que as mulheres disseram na cartografia e no diagnóstico.'],
          ['Mapas da mulher', 'Mapas dos indicadores das mulheres por município.'],
          ['Fontes e lacunas', 'Fontes usadas e os dados que ainda faltam.']] },
        { t: 'Ferramentas da sala', d: 'Botões que aparecem nas várias abas.', itens: [
          ['Escolher indicadores', 'Escolhe até 8 indicadores para ver lado a lado.'],
          ['Baixar tabela (CSV)|Baixar CSV|Indicadores (CSV)', 'Baixa os dados em planilha (CSV).'],
          ['Imprimir ou salvar em PDF', 'Imprime a aba aberta ou salva em PDF.'],
          ['Equipamentos públicos (CSV)', 'Baixa a lista de equipamentos públicos (escolas, unidades, CRAS…).'],
          ['Todos os dados (JSON)', 'Baixa todos os dados da sala num arquivo.'],
          ['Imagem (PNG)', 'Baixa o mapa como imagem.'],
          ['Desenho (SVG)', 'Baixa o mapa como desenho editável.'],
          ['GeoJSON (QGIS)', 'Baixa o mapa para abrir no QGIS e em outros programas de mapas.'],
          ['Tabela (CSV)', 'Baixa os valores do mapa em planilha.'],
          ['Sair da tela cheia', 'Volta o mapa ao tamanho normal.'],
          ['Baixar ações (CSV)', 'Baixa as ações do plano popular em planilha.']] }
      ] },
    { id: 'sala', escopo: 'sala', titulo: 'Sala de vídeo (teleconsulta)', quem: 'Quem foi convidado para a teleconsulta ou reunião.',
      intro: 'A chamada de vídeo do Conecta. Vídeo e voz vão cifrados entre os aparelhos.',
      secoes: [
        { t: 'Comandos da chamada', d: 'Botões na parte de baixo da tela.', itens: [
          ['Entrar na sala', 'Entra na chamada com câmera e microfone.'],
          ['Microfone ligado|Microfone desligado|Microfone', 'Liga ou desliga o seu microfone.'],
          ['Câmera ligada|Câmera desligada|Câmera', 'Liga ou desliga a sua câmera.'],
          ['Tela', 'Compartilha a sua tela (por exemplo, um exame).'],
          ['Conversa', 'Abre a conversa por escrito da sala.'],
          ['Código|Código de segurança', 'Mostra um código para conferir, com a outra pessoa, que a chamada está protegida.'],
          ['Gravar|Parar', 'Pede o consentimento de todos e começa a gravar. Clique de novo para parar.'],
          ['Posso gravar?', 'Pedido de consentimento para gravar. Sem o "Concordo" de todos, nada é gravado.'],
          ['Concordo|Não concordo', 'Responde ao pedido de gravação.'],
          ['Sair|Desligar', 'Sai da chamada e desliga a câmera e o microfone deste aparelho.'],
          ['Entrar de novo', 'Volta para a chamada depois de sair ou de cair a conexão.'],
          ['Ligar pelo WhatsApp', 'Chama a mulher pelo WhatsApp oficial, quando a chamada de vídeo não funciona.'],
          ['Crie seu cofre de gravações', 'Antes da primeira gravação, o profissional cria o cofre que protege os vídeos.']] }
      ] }
  ];

  // Textos por ação (data-act) para botões de nome genérico ("Editar", "Cancelar", "×")
  const ACOES = {
    'editar-un': 'Abre a unidade para corrigir nome, CNES, INE, município ou telefone.',
    'editar-usr': 'Abre a conta do profissional para mudar perfil, unidade ou dados.',
    'usr-ativo': 'Libera ou bloqueia o acesso do profissional ao Conecta.',
    'editar-pac': 'Abre o cadastro da mulher para corrigir ou completar.',
    'editar-exame': 'Abre o exame para corrigir a data ou o resultado.',
    'editar-acao': 'Abre a ação da unidade móvel para mudar data, local, serviços ou vagas.',
    'cancelar-acao': 'Cancela a ação da unidade móvel e avisa as inscritas.',
    'ct-editar': 'Abre o folheto para revisar o texto, as fontes e a publicação no Portal.',
    'rd-sv-editar': 'Abre o serviço da rede para corrigir endereço, telefone ou horário.',
    'tl-cancelar': 'Cancela a sala marcada e avisa os participantes.',
    'agd-cancelar': 'Cancela o atendimento marcado e avisa a mulher.',
    'agd-vaga-excluir': 'Apaga este horário livre da agenda.',
    'fer-remover': 'Remove o feriado municipal: a agenda volta a abrir vagas nesse dia.',
    'pec-remover': 'Remove a configuração do PEC deste município.',
    'tirar-anexo': 'Tira o anexo do pedido.', 'ex-tirar-anexo': 'Tira o anexo do exame.',
    'cd-editar': 'Atualiza a etapa do encaminhamento: marcado, feito, diagnóstico, tratamento ou cancelado.',
    'abrir-ficha': 'Abre a ficha da mulher.', 'sel-pac': 'Abre a ficha da mulher.',
    'rd-abrir-pac': 'Abre a ficha da mulher na unidade de saúde.',
    'sel-fila': 'Abre o pedido da fila: caso clínico, prioridade e agendamento.',
    'sel-conv': 'Abre a conversa com esta mulher.',
    'sol-ligou': 'Liga para o telefone informado no pedido.',
    'contato-ext': 'Abre o contato por este canal (telefone, WhatsApp ou SMS) e registra no histórico.',
    'canal-enviar': 'Envia a mensagem por este canal.',
    'rd-revogar': 'Retira a autorização da mulher: o encaminhamento é revogado e os contatos dela são apagados do serviço.',
    'rd-revogar-p': 'Retira a autorização da mulher para o compartilhamento com a rede.',
    'artigo': 'Abre o folheto para ler.', 'artigo-portal': 'Abre o folheto para ler.',
    'saiba-tema': 'Mostra só os folhetos deste tema.',
    'un-filtro': 'Filtra as unidades por cidade ou tipo.',
    'pt-tipo': 'Mostra os horários livres deste tipo de atendimento.',
    'pt-vaga': 'Escolhe este horário para a consulta.',
    'tocar': 'Toca a mensagem de voz.',
    'falar': 'Lê o texto em voz alta. Clique de novo para parar.',
    'fechar': 'Fecha esta janela.', 'fechar-fundo': 'Fecha esta janela.',
    'role': 'Troca para esta área do Conecta.',
    'recorte': 'Escolhe este território para todas as telas da sala.',
    'ind': 'Abre os detalhes do indicador: série, fonte e valor por município.',
    'csv-ind': 'Baixa os dados deste indicador em planilha (CSV).',
    'tema': 'Mostra só os indicadores deste tema.',
    'eixo': 'Mostra os fatores deste eixo.',
    'catplano': 'Filtra as ações do plano popular por tipo de fator.',
    'statusresp': 'Filtra as ações pela situação do prazo.',
    'mapa-ind': 'Escolhe o indicador mostrado no mapa.',
    'mapa-biv': 'Mapa que cruza dois indicadores ao mesmo tempo.',
    'notif-tipo': 'Escolhe o tipo de violência na notificação.',
    'duv-sinal': 'Marque se você tem este sinal. Com sinal de alerta, procure atendimento agora.',
    'pa-sint': 'Marque se você sente este sintoma agora.',
    'vuln': 'Marque as vulnerabilidades da mulher: elas aumentam a prioridade na fila.',
    'set-novo': 'Escolhe a linha de cuidado ou a prioridade do pedido.',
    'acao-servico': 'Marca os serviços oferecidos nesta ação da unidade móvel.',
    'rd-porta': 'Mostra a porta de entrada da rede para esta necessidade.',
    'rd-enc-st': 'Muda a situação do encaminhamento.',
    'rd-mod': 'Decide se a proposta ou o comentário aparece na área pública.',
    'rd-cs-st': 'Abre ou encerra a consulta pública.',
    'rd-ag-del': 'Retira este item da agenda dos conselhos.',
    'tl-tipo': 'Escolhe se é teleconsulta com uma mulher ou reunião entre profissionais.',
    'tl-prof': 'Inclui ou tira este profissional da sala.',
    'agd-aba': 'Troca entre os pedidos, os atendimentos marcados e os horários livres.',
    'usr-linha': 'Escolhe as linhas de cuidado do especialista.',
    'aba': 'Abre esta parte do registro ou da sala.',
    'sub': 'Abre esta subseção.', 'subm': 'Abre esta subseção do recorte de gênero.',
    'view': 'Abre esta tela.', 'portal-aba': 'Abre esta parte do Portal.',
    'ir': 'Leva à tela indicada.', 'ubs': 'Troca a unidade em que você está trabalhando (perfil da secretaria).', 'visita-abrir': 'Registra a visita domiciliar feita hoje.',
    'visita-salvar': 'Grava a visita com o resultado escolhido.',
    'notif-abrir': 'Abre a ficha de notificação de violência para o Sinan.',
    'consent': 'Confirme que a mulher concordou com a teleinterconsulta e que o termo foi registrado.',
    'atualizar-aud': 'Busca os registros de acesso mais recentes e verifica de novo a trilha de auditoria.',
    'plano-seg': 'Abre ou fecha o plano de segurança. Nada é enviado nem guardado.'
  };
  // Nomes genéricos: usados só quando nada mais específico foi encontrado
  const GENERICOS = {
    'cancelar': 'Fecha o formulário sem salvar.', 'fechar': 'Fecha esta janela ou formulário.', 'voltar': 'Volta para a tela anterior.',
    'inicio': 'Volta ao início.', 'salvar': 'Grava as informações do formulário.', 'enviar': 'Envia o que foi preenchido.',
    'editar': 'Abre o registro para corrigir ou completar.', 'remover': 'Remove este item.', 'ok': 'Confirma e fecha o aviso.',
    'tentar agora': 'Tenta conectar ao servidor de novo.', 'confirmar': 'Confirma a ação.', 'entendi': 'Fecha o aviso.',
    'agora nao': 'Deixa para depois.', 'atualizar': 'Busca as informações mais recentes.', 'pagina inicial': 'Volta para a página inicial do Conecta.'
  };

  /* ---------- Índice de dicas ---------- */
  const norm = s => String(s || '').split('\n')[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\([^)]*\)/g, ' ').replace(/[0-9]+/g, ' ').replace(/[×‹›…:·•|*"'“”,;]/g, ' ').replace(/\s+/g, ' ').trim();
  const DICAS = new Map(), TITULOS = new Map();
  function por(escopo, rotulos, desc) {
    const lista = rotulos.split('|'), principal = lista[0];
    for (const r of lista) {
      const k = norm(r); if (!k) continue;
      if (!DICAS.has(escopo + ':' + k)) { DICAS.set(escopo + ':' + k, desc); TITULOS.set(escopo + ':' + k, principal); }
      if (!DICAS.has('*:' + k)) { DICAS.set('*:' + k, desc); TITULOS.set('*:' + k, principal); }
    }
  }
  // Nomes das áreas (botões da barra lateral da equipe) apontam para a apresentação da área
  for (const a of GUIA) por(a.escopo, a.titulo.replace(/ \(.*\)$/, ''), a.intro);
  for (const a of GUIA) {
    for (const s of a.secoes) { por(a.escopo, s.t, s.d); for (const [r, d] of s.itens) por(a.escopo, r, d); }
  }

  /* ---------- Janela de dica ---------- */
  const LS = 'cpm-dicas';
  const ligadas = () => { try { return localStorage.getItem(LS) !== '0'; } catch (e) { return true; } };
  function escopoDe(el) {
    const b = document.body && document.body.dataset.escopo; if (b) return b;
    return el.closest('.portal') ? 'portal' : 'equipe';
  }
  const SELETOR = '[data-dica],button,a[href],[role="tab"],summary,.casa,h1,h2,h3,.navbtn,label.check';
  function rotuloDe(el) {
    if (el.matches('.casa')) { const h = el.querySelector('h2,h3'); if (h) return h.textContent; }
    const al = el.getAttribute('aria-label');
    const txt = (el.innerText || el.textContent || '').trim();
    return txt && norm(txt) ? txt : al || el.getAttribute('title') || '';
  }
  function busca(escopo, rotulo) {
    let k = norm(rotulo); if (!k) return null;
    const tenta = x => DICAS.has(escopo + ':' + x) ? escopo + ':' + x : DICAS.has('*:' + x) && escopo !== 'guia' ? '*:' + x : null;
    let c = tenta(k); if (c) return c;
    // "Diagnóstico de Tabira", "Pedidos de atendimento 5": tenta tirando palavras do fim
    const p = k.split(' ');
    while (p.length > 2) { p.pop(); c = tenta(p.join(' ')); if (c) return c; }
    return null;
  }
  function descrever(el) {
    if (el.dataset.dica) return { titulo: el.dataset.dicaTitulo || rotuloDe(el).split('\n')[0], texto: el.dataset.dica };
    const escopo = escopoDe(el), rot = rotuloDe(el), r0 = rot.split('\n')[0].trim().slice(0, 80);
    const act = el.dataset.act, v = el.dataset.v;
    const chave = busca(escopo, rot);
    const generico = !chave || GENERICOS[norm(rot)];
    if (act && generico && ACOES[act + ':' + v]) return { titulo: r0, texto: ACOES[act + ':' + v] };
    if (act && generico && ACOES[act]) return { titulo: r0 || 'Botão', texto: ACOES[act] };
    if (chave) return { titulo: r0 || TITULOS.get(chave), texto: DICAS.get(chave) };
    if (GENERICOS[norm(rot)]) return { titulo: r0, texto: GENERICOS[norm(rot)] };
    return null;
  }
  let pop = null, alvo = null, tShow = 0, tHide = 0, tituloGuardado = null, sobrePop = false, ultimoX = 0, ultimoY = 0, vigia = 0;
  function criarPop() {
    if (pop) return pop;
    const st = document.createElement('style');
    st.textContent = '#dica-pop{position:fixed;z-index:2147483000;max-width:min(340px,calc(100vw - 16px));padding:10px 12px 11px;border-radius:10px;'
      + 'background:var(--surface,#fff);color:var(--fg,#1F2328);border:1px solid var(--line-strong,#858D98);box-shadow:0 8px 24px rgba(0,0,0,.18);'
      + 'font:14px/1.4 "Atkinson Hyperlegible",system-ui,sans-serif;pointer-events:auto;opacity:0;transform:translateY(2px);transition:opacity .12s,transform .12s}'
      + '#dica-pop.on{opacity:1;transform:none}#dica-pop b{display:block;font-weight:700;margin-bottom:3px;color:var(--accent-ink,#23409A)}'
      + '#dica-pop .mais{display:block;margin-top:6px;font-size:12px;color:var(--muted,#535C66)}'
      + '@media (prefers-reduced-motion:reduce){#dica-pop{transition:none}}'
      + '.dicas-bt{background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:0;text-decoration:underline;text-underline-offset:2px}';
    document.head.appendChild(st);
    pop = document.createElement('div'); pop.id = 'dica-pop'; pop.setAttribute('role', 'tooltip'); pop.hidden = true;
    pop.addEventListener('pointerenter', () => { sobrePop = true; clearTimeout(tHide); });
    pop.addEventListener('pointerleave', e => { sobrePop = false; if (!alvo || !alvo.contains(e.relatedTarget)) esconderLogo(); });
    document.body.appendChild(pop);
    return pop;
  }
  function posicionar() {
    if (!alvo || !pop) return;
    const r = alvo.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, m = 8;
    let x = Math.min(Math.max(m, r.left + r.width / 2 - w / 2), window.innerWidth - w - m);
    let y = r.bottom + m; if (y + h > window.innerHeight - m && r.top - h - m > m) y = r.top - h - m;
    // Na barra lateral, a janela abre ao lado, para não cobrir os itens de baixo
    if (alvo.closest('.side') && r.right + m + w < window.innerWidth) { x = r.right + m; y = Math.min(r.top, window.innerHeight - h - m); }
    pop.style.left = Math.round(x) + 'px'; pop.style.top = Math.round(Math.max(m, y)) + 'px';
  }
  function mostrar(el, d) {
    criarPop(); clearTimeout(tHide);
    if (alvo && alvo !== el) restaurarTitulo();
    alvo = el;
    if (el.hasAttribute('title')) { tituloGuardado = el.getAttribute('title'); el.removeAttribute('title'); }
    pop.innerHTML = ''; const b = document.createElement('b'); b.textContent = d.titulo; const p = document.createElement('span'); p.textContent = d.texto;
    pop.append(b, p);
    if (document.body.dataset.escopo !== 'guia') { const m = document.createElement('span'); m.className = 'mais'; m.textContent = 'Mais explicações no Guia, no topo da página.'; pop.append(m); }
    pop.hidden = false; posicionar(); requestAnimationFrame(() => pop.classList.add('on'));
    el.setAttribute('aria-describedby', 'dica-pop');
    clearInterval(vigia); vigia = setInterval(() => {
      // A tela é redesenhada com frequência: se o item sumiu, procura o que está sob o cursor agora
      if (alvo && !alvo.isConnected) { const sob = document.elementFromPoint(ultimoX, ultimoY); const novo = sob && sob.closest(SELETOR); const dd = novo && !novo.closest('#dica-pop') && descrever(novo); if (dd) mostrar(novo, dd); else esconder(); }
    }, 400);
  }
  function restaurarTitulo() { if (alvo && tituloGuardado != null) alvo.setAttribute('title', tituloGuardado); tituloGuardado = null; if (alvo) alvo.removeAttribute('aria-describedby'); }
  function esconder() {
    clearTimeout(tShow); clearTimeout(tHide); clearInterval(vigia);
    restaurarTitulo(); alvo = null; sobrePop = false;
    if (pop) { pop.classList.remove('on'); pop.hidden = true; }
  }
  const esconderLogo = () => { clearTimeout(tHide); tHide = setTimeout(() => { if (!sobrePop) esconder(); }, 160); };
  function candidato(t) {
    if (document.body.dataset.escopo === 'guia') return null; // na página do guia, o próprio texto já explica
    if (!t || !t.closest || t.closest('#dica-pop')) return null;
    const el = t.closest(SELETOR);
    if (!el || el.closest('input,textarea,select') || el.matches('[disabled]')) return null;
    return el;
  }
  document.addEventListener('pointerover', e => {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (!ligadas()) return;
    ultimoX = e.clientX; ultimoY = e.clientY;
    if (e.target.closest && e.target.closest('#dica-pop')) return;
    const el = candidato(e.target);
    if (el === alvo) { clearTimeout(tHide); return; }
    clearTimeout(tShow);
    const d = el && descrever(el);
    if (!d) { if (alvo) esconderLogo(); return; }
    tShow = setTimeout(() => mostrar(el, d), alvo ? 60 : 350);
  });
  document.addEventListener('pointermove', e => { ultimoX = e.clientX; ultimoY = e.clientY; }, { passive: true });
  document.addEventListener('pointerout', e => {
    if (!alvo) { clearTimeout(tShow); return; }
    const para = e.relatedTarget;
    if (para && (alvo.contains(para) || (pop && pop.contains(para)))) return;
    clearTimeout(tShow); esconderLogo();
  });
  // Teclado: a dica aparece ao chegar no item com Tab e some ao sair ou com Esc
  document.addEventListener('focusin', e => {
    if (!ligadas()) return;
    const el = candidato(e.target); if (!el) return;
    let visivel = true; try { visivel = el.matches(':focus-visible'); } catch (er) { visivel = true; }
    if (!visivel) return;
    const d = descrever(el); if (d) mostrar(el, d);
  });
  document.addEventListener('focusout', e => { if (alvo && e.target === alvo) esconder(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && alvo) esconder(); });
  window.addEventListener('scroll', () => { if (alvo) posicionar(); }, { passive: true, capture: true });
  window.addEventListener('resize', () => { if (alvo) posicionar(); });
  document.addEventListener('pointerdown', e => { if (alvo && !(pop && pop.contains(e.target))) esconder(); });
  // Liga/desliga pelo botão "Dicas" (data-act="dicas")
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-act="dicas"]'); if (!b) return;
    const novo = !ligadas(); try { localStorage.setItem(LS, novo ? '1' : '0'); } catch (er) { /* sem armazenamento */ }
    if (!novo) esconder();
    document.querySelectorAll('[data-act="dicas"]').forEach(x => { x.setAttribute('aria-pressed', String(novo)); x.textContent = novo ? 'Dicas: ligadas' : 'Dicas: desligadas'; });
  });
  // Texto do botão para quem desenha o topo
  const botaoDicas = cls => '<button type="button" class="' + (cls || 'dicas-bt') + '" data-act="dicas" aria-pressed="' + ligadas() + '" data-dica="Liga ou desliga as janelas de dica que aparecem ao passar o cursor sobre as seções e os botões.">' + (ligadas() ? 'Dicas: ligadas' : 'Dicas: desligadas') + '</button>';

  /* ---------- Página do guia (guia.html) ---------- */
  function renderGuia(raiz) {
    const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const nomes = r => r.split('|')[0];
    let h = '<nav class="sumario" aria-label="Áreas do Conecta"><h2>Áreas</h2><ol>' + GUIA.map(a => '<li><a href="#' + a.id + '">' + e(a.titulo) + '</a></li>').join('') + '</ol></nav>';
    h += GUIA.map(a => '<section class="area" id="' + a.id + '" data-busca="' + e(norm(a.titulo + ' ' + a.intro)) + '"><h2>' + e(a.titulo) + '</h2><p class="quem"><b>Quem usa:</b> ' + e(a.quem) + '</p><p>' + e(a.intro) + '</p>'
      + a.secoes.map(s => '<div class="secao" data-busca="' + e(norm(s.t + ' ' + s.d + ' ' + s.itens.map(i => i.join(' ')).join(' '))) + '"><h3>' + e(s.t) + '</h3><p>' + e(s.d) + '</p>'
        + (s.itens.length ? '<dl>' + s.itens.map(([r, d]) => '<div class="item" data-busca="' + e(norm(r + ' ' + d)) + '"><dt>' + e(nomes(r)) + '</dt><dd>' + e(d) + '</dd></div>').join('') + '</dl>' : '') + '</div>').join('')
      + '<p class="topo"><a href="#topo">Voltar ao topo</a></p></section>').join('');
    raiz.innerHTML = h;
    const q = document.getElementById('busca-guia'), info = document.getElementById('busca-info');
    if (q) q.addEventListener('input', () => {
      const t = norm(q.value); let n = 0;
      raiz.querySelectorAll('.item').forEach(i => { const ok = !t || i.dataset.busca.includes(t) || i.closest('.secao').querySelector('h3').textContent && norm(i.closest('.secao').querySelector('h3').textContent).includes(t); i.hidden = !ok; if (ok && t) n++; });
      raiz.querySelectorAll('.secao').forEach(s => { s.hidden = !!t && !s.dataset.busca.includes(t); });
      raiz.querySelectorAll('.area').forEach(a => { a.hidden = !!t && !a.querySelector('.secao:not([hidden])') && !a.dataset.busca.includes(t); });
      if (info) info.textContent = t ? (n ? n + ' funcionalidade(s) encontrada(s).' : 'Nada encontrado. Tente outra palavra.') : '';
    });
    const bp = document.getElementById('imprimir-guia'); if (bp) bp.addEventListener('click', () => window.print());
    const total = GUIA.reduce((m, a) => m + a.secoes.reduce((n, s) => n + s.itens.length, 0), 0), ct = document.getElementById('conta-guia');
    if (ct) ct.textContent = GUIA.length + ' áreas, ' + GUIA.reduce((m, a) => m + a.secoes.length, 0) + ' seções e ' + total + ' funcionalidades explicadas.';
  }

  const api = { GUIA, ACOES, GENERICOS, norm, descrever, botaoDicas, ligadas, renderGuia };
  if (typeof window !== 'undefined') window.GUIA_CONECTA = api;
  if (typeof document !== 'undefined' && document.body && document.body.dataset.escopo === 'guia') {
    const r = document.getElementById('guia'); if (r) renderGuia(r);
  }
})();
