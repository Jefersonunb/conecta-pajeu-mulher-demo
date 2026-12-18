# Conecta Pajeú Mulher — versão demo (v1.20.0)

> [!WARNING]
> **VERSÃO DE DEMONSTRAÇÃO, SÓ PARA TESTE.**
> Este repositório é uma demonstração do protótipo. Ele não está validado nem institucionalizado e não atende às exigências legais para uso com a população (LGPD, CFM, Cofen, SUS).
> - Use **apenas dados fictícios**. Não cadastre pessoas, documentos ou informações de saúde reais.
> - As contas de teste têm senhas conhecidas e públicas. Elas existem só para a demonstração.
> - Todas as telas mostram a faixa "Versão de demonstração" (`MODO_DEMO=1`, o padrão).
> - Integrações com WhatsApp, SMS, telefonia, PEC e RNDS foram testadas apenas com servidores simulados.

Teleinterconsulta regional e Portal da Cidadã para a saúde da mulher no Pajeú (Tabira e Solidão, PE). Desde a v1.14 todas as funções do Conecta voltam a funcionar como recurso e alternativa ao Meu SUS Digital, que aparece ao lado, junto do Colo de Mãe (SES-PE). O modo enxuto da v1.9 continua disponível com `MODO_INTEGRADO=1`.

## Demo online (sem instalar nada)

**https://jefersonunb.github.io/conecta-pajeu-mulher-demo/**

Na faixa amarela do alto, entre com um toque como **Serviço de saúde** (administração, acesso total) ou como **Cidadã** (Portal da Mulher com consultas, avisos, exames e unidade móvel). Não há cadastro.

O próprio servidor do sistema roda dentro do navegador de quem abre a página, com SQLite em WebAssembly (sql.js). Não existe servidor nem banco de dados externo. O que você fizer fica guardado só no seu navegador, e o botão **Recomeçar** apaga tudo.

Por ser só no navegador, algumas partes não funcionam nesta versão online:
- vídeo entre dois aparelhos;
- avisos no celular;
- WhatsApp, SMS e PEC.

Para experimentar, entre como serviço, cadastre uma mulher e faça um pedido de teleinterconsulta; depois veja a fila em Regulação e responda como Especialista.

A página é gerada a partir do código do app com `cd demo-web && npm install && node build.mjs`, que grava em `docs/`. O GitHub Pages publica essa pasta.

## Como experimentar a demo

Precisa de Docker. Na pasta do projeto:

```sh
cp configuracao.exemplo .env      # no .env, troque para CONTAS_TESTE=1 (demonstração)
docker compose up -d --build
```

No Windows, dê dois cliques em `iniciar.cmd`. Depois abra http://localhost:8080.

| Lado | Onde entrar | Login | Senha |
|---|---|---|---|
| Serviço (administrador, acesso total) | "Sou profissional de saúde" | `demo@conecta-pajeu.exemplo` | `demo-servico` |
| Cidadã | "Entrar no meu Portal" | `demo@conecta-pajeu.exemplo` | `demo-cidada` |

Sem Docker (Node 22 ou mais recente, sem dependências), rode `cd app && CONTAS_TESTE=1 node server.js`. Os testes rodam com `cd app && npm test`.

O logo, no alto de todas as telas, volta à página inicial: o início do Portal para a cidadã e a primeira tela do perfil para a equipe.

## Novidades da v1.20: guia e tour no modelo do SIEC

- **Guia de navegação redesenhado** (`guia.html`), no mesmo desenho do guia do SIEC: barra superior com Buscar (Ctrl + K), A+, tema e Abrir o Conecta; menu lateral recolhível com as seções; cabeçalho com "Sobre esta tela"; cartão do tour; **mapa da aplicação** (uma coluna por seção); **funções presentes em todas as telas**; e, para cada subseção, **Para que serve**, **imagens da tela** (dados fictícios) e a explicação de cada parte, com o botão **Abrir**.
- **Tour interativo**: destaca cada parte da tela e explica para que serve ("1 de 9", Anterior, Próximo, Sair do tour; setas do teclado e Esc). Há roteiros para o guia, a página inicial, o Portal da Mulher, a área da equipe e a Sala de Cooperação. Abre pelo botão **Tour** no alto das telas, por **Fazer o tour** no menu da equipe e no guia, e por um **convite** na primeira visita a cada tela.
- **Caixas de informação** no estilo do SIEC: fundo do cartão com filete colorido à esquerda; no menu lateral, a caixa abre ao lado.
- Imagens em `app/public/img/guia/` (WebP, cerca de 1,2 MB no total). Para refazê-las: `app/tools/guia-telas/LEIA-ME.md`.

## Novidades da v1.19: guia de navegação e dicas ao passar o cursor

- **Guia de navegação** (`guia.html`): explica cada área, seção, subseção e funcionalidade do Conecta em linguagem simples (13 áreas, cerca de 60 seções e 330 funcionalidades), com busca, sumário e versão para imprimir ou salvar em PDF. Abre pelo link **Guia** no alto de todas as páginas, pelo botão **?** e pelo item **Guia de navegação** na barra lateral da equipe (já na área em que a pessoa está), e pelo botão **Guia** na Sala de Cooperação.
- **Dicas ao passar o cursor**: ao passar o mouse sobre uma aba, seção, cartão ou botão, abre uma janela com um breve descritivo. Ela fica aberta enquanto o cursor estiver sobre o item ou sobre a própria janela e fecha ao sair. Também aparece ao navegar pelo teclado (Tab) e fecha com Esc. Funciona no Portal da Mulher, nas telas da equipe, na Sala de Cooperação e na sala de vídeo.
- **Dicas: ligadas / desligadas**: botão no alto da página; a escolha fica guardada neste aparelho.
- Os textos ficam num único arquivo (`app/public/js/guia.js`), que alimenta o guia e as dicas ao mesmo tempo. Um teste (`test/guia.test.mjs`) confere que toda tela, aba e subseção tem descritivo.
- No celular e no tablet não há cursor: as dicas não aparecem e o guia é o caminho.

## Novidades da v1.18: amadurecimento para o piloto do Pajeú

A v1.18 aplica a análise de maturidade de 17/12/2026, só para o Pajeú.

**Território como dado.** As unidades de saúde e os contatos das prefeituras saíram do código. Agora ficam em `app/lib/territorio/pajeu.json`, que já tem os 17 municípios do Pajeú.
- Em **Gestão > Unidades**, a administração importa uma planilha do CNES e as unidades de outra cidade entram no cadastro.
- A planilha pode ser o modelo do Conecta ou o arquivo `tbEstabelecimento` da base do CNES.
- Só entram estabelecimentos públicos do Pajeú. Um campo vazio na planilha não apaga o que já foi conferido.
- Para o arquivo nacional, que é muito grande, use antes `node tools/importar-cnes.mjs <arquivo.csv>`, que filtra o Pajeú.

**Protocolos clínicos versionados** (**Gestão > Protocolos**). Cada regra que gera alerta, conduta ou indicador tem versão, fontes e parâmetros. São elas:
- pressão na gestação;
- calendário do pré-natal;
- indicadores C3 e C7;
- conduta do DNA-HPV;
- triagem de depressão pós-parto (EPDS);
- prazos da atenção especializada.

Nenhum número clínico fica solto no código. A coordenação registra a validação com nome e registro profissional. Quando a versão muda, é preciso validar de novo. Cada alerta guarda `protocolo@versão`.

**Encaminhamento à atenção especializada até o diagnóstico.** É um novo registro na ficha da mulher, com motivo, etapa e datas. O caso só sai da lista quando chega o diagnóstico.
- Na suspeita de câncer de mama ou de colo do útero, o prazo de 30 dias da Lei 13.896/2019 é acompanhado.
- Em **Cuidado > Indicadores** aparecem os casos em aberto, a mediana até o diagnóstico e a proporção diagnosticada no prazo.

**Equidade.** O cadastro passa a ter nome social, raça/cor autodeclarada (categorias do IBGE), povo ou comunidade e deficiência.
- O nome social aparece na ficha e nas listas.
- Os indicadores C3, C7 e os da especializada aparecem também por raça/cor.

**11 folhetos novos no Saiba mais**, com fontes oficiais:
- aborto nos casos previstos em lei;
- laqueadura e vasectomia (Lei 14.443/2022);
- absorvente de graça (Dignidade Menstrual);
- endometriose e sangramento anormal;
- PrEP;
- violência pela internet;
- violência política contra a mulher;
- plano de parto e Caderneta digital;
- saúde mental;
- mulheres lésbicas, bissexuais e trans;
- adolescência.

**Proteção no Portal.**
- Plano de segurança: sinais de perigo e um plano passo a passo. Fica só na memória da página.
- Ligue 180 também por WhatsApp e em Libras.
- O "Sair rápido" agora apaga também o que o Conecta guardou no aparelho.

**Privacidade e auditoria.**
- **Cifra por campo** (`CHAVE_DADOS` no `.env`) para pedidos sigilosos, triagem pós-parto, encaminhamentos à rede e comunicações de violência.
- **Trilha de auditoria encadeada** (SHA-256, só acréscimo), com verificação em **Gestão > Acessos**.
- **Motivo obrigatório** quando a administração ou a coordenação abrem a ficha de uma mulher.

**Banco.** Continua SQLite, que basta para o Pajeú, mas todo o acesso passa por `app/lib/banco.js`. Como trocar por PostgreSQL está em `documentos/arquitetura-dados.md`.

O que precisa estar pronto antes do uso real está em `documentos/checklist-producao-pajeu.md`.

## Cópias de segurança fora do Docker (14/12/2026)

Em dezembro, o volume de dados do Docker foi apagado e o banco recomeçou vazio. Para que isso não volte a acontecer, o app grava uma cópia cifrada do banco a cada 6 horas numa pasta do computador, fora do Docker.
- A cifra usa a `CHAVE_BACKUP`.
- A pasta é a indicada em `COPIA_EXTERNA` no `.env`. No Windows com Docker Desktop, use o caminho no formato `/run/desktop/mnt/host/c/Users/<usuário>/.../backups`.
- As cópias ficam em `conecta-AAAA-MM-DD.db.cpm`. Para restaurar, use `node tools/restaurar-backup.mjs`.
- Sem `COPIA_EXTERNA`, as cópias vão para um volume separado do Docker.

## Novidades da v1.17: "Saiba mais" com voz de mulher brasileira

**Gravações:** os folhetos podem ter gravações com uma voz feminina brasileira da Microsoft Azure (vozes neurais pt-BR, como Francisca e Thalita).
- **Gerador:** `ferramentas/vozes/gerar_vozes.py` (só Python 3, sem pacotes extras).
- **Chave:** fica em `azure-fala.txt`, na raiz do projeto: a chave na primeira linha e a região na segunda. O arquivo nunca vai ao GitHub, e a guarda do sincronizador bloqueia qualquer arquivo que contenha a chave.
- **Camada gratuita:** os 20 folhetos usam uns 20 mil caracteres, e a camada gratuita da Azure tem 500 mil por mês.
- **Como gerar:**
  1. `--amostras` grava um trecho em cada voz feminina disponível, na pasta `amostras-voz/`.
  2. Depois de escolher a voz, `--voz pt-BR-FranciscaNeural` grava os folhetos em `app/public/audio/folhetos/`. O sincronizador leva as gravações ao container e ao GitHub.
- **Primeira tentativa:** usava uma voz aberta, gerada no próprio computador. Foi retirada porque soava com sotaque de Portugal e pouco natural.

**Regra de uso:** o app só toca uma gravação quando o texto do folheto é exatamente o que foi gravado (impressão digital no `manifest.json`).
- Se a coordenação editar um folheto, ele volta a ser lido pela voz do aparelho até a gravação ser refeita (`--so <id>`).
- Um áudio declamado enviado pela coordenação continua tendo prioridade.

**Voz do aparelho (reserva):** prefere uma voz feminina e natural em português do Brasil e lê frase por frase, com pausas. Isso também vale para o "Ouvir" das mensagens.

## Novidades da v1.16: sincronização entre o computador, o container e o GitHub

O serviço **sincronizador** sobe junto com o app (`iniciar.cmd`). Ele mantém iguais três lugares: a pasta do computador, o container do app e este repositório. A versão do GitHub é só demonstração.

A cada minuto ele faz quatro coisas:

1. **Container → pasta:** se alguém mudar um arquivo dentro do container do app (em `/app`), o arquivo volta para `app/` na pasta.
2. **Pasta → GitHub:** as alterações na pasta (feitas no PyCharm, por exemplo) viram um commit marcado `[sincronizador]` e são enviadas ao GitHub.
3. **GitHub → pasta:** o que foi alterado no GitHub, direto no site ou por outro computador, é trazido para a pasta.
4. **Pasta → container:** se o código do app mudou, o container é reconstruído e testado pelo teste de saúde. Se a versão nova não subir, a anterior continua no ar e o status avisa.

A demonstração (`docs/`) é regerada pelo GitHub Actions (`.github/workflows/demo.yml`) a cada mudança no código e volta para a pasta no ciclo seguinte.

**O que nunca sai do computador:** `.env`, banco e anexos (volume `/dados`), backups, logs e pacotes `.tgz`. A **guarda** do sincronizador bloqueia o envio quando um arquivo contém:
- uma senha, chave, token ou e-mail do `.env`;
- um termo de `SALA_TERMOS_PROIBIDOS`;
- um arquivo de chave ou certificado, ou um arquivo maior que 20 MB.

Quando isso acontece, nada é enviado nem recebido até o problema sair. O status diz qual arquivo e qual regra, sem mostrar o valor.

**Para ligar o envio:**
1. No GitHub, abra Settings > Developer settings > Fine-grained tokens e crie um token só para este repositório, com permissões Contents e Workflows em "Read and write".
2. Cole o token sozinho no arquivo `token-github.txt` da pasta e salve. Ele vale no ciclo seguinte, sem reiniciar. Outra opção é `SINC_GITHUB_TOKEN=...` no `.env`, que pede rodar `iniciar.cmd` de novo.
3. O `token-github.txt` nunca vai ao GitHub, e a guarda bloqueia qualquer arquivo que contenha o token.

Sem token, o sincronizador só recebe.

**Acompanhar e controlar:** dê dois cliques em `sincronizar.cmd`. Ele mostra o estado, as últimas ações e as versões da pasta, do GitHub e do container. No terminal, aceita:
- `sincronizar.cmd agora`
- `sincronizar.cmd pausar` / `retomar`
- `sincronizar.cmd resolver github` / `resolver computador`

O status também fica gravado em `sincronizacao-status.txt`, e o histórico em `sincronizacao.log`.

**Conflito:** se o mesmo trecho mudar no computador e no GitHub ao mesmo tempo, a sincronização para sem perder nada. Escolha um lado:
- `resolver github`: a pasta fica igual ao GitHub, e a versão do computador fica guardada num ramo `salvo/`.
- `resolver computador`: o GitHub fica igual à pasta.

**Trabalhar direto no container:** os arquivos do app ficam em `/app` dentro do container `conecta-pajeu-mulher-app-1`: `server.js`, `package.json`, `lib/`, `tools/` e `public/`. Para entrar, use `docker exec -it conecta-pajeu-mulher-app-1 sh` (usuário `node`, que pode editar tudo em `/app`), o Docker Desktop (aba Exec) ou o VS Code (Dev Containers > Attach). A cada minuto, o sincronizador compara um inventário desses arquivos. O que foi criado, alterado ou apagado lá dentro vai para a pasta e para o GitHub.

O container não é reconstruído por causa de uma edição feita nele, então a sessão aberta continua. Ele só é reconstruído quando chega do GitHub uma mudança que ele ainda não tem. Nesse caso, o que foi editado lá dentro é guardado antes. O `iniciar.cmd` e o `parar.cmd` também guardam tudo antes de mexer no container.

Os dados (`/dados`) nunca vão ao GitHub. Arquivos fora de `/app`, como pacotes instalados com `apk` ou `npm`, somem numa reconstrução: o que precisa ficar vai no `Dockerfile`.

**Proteção contra desligamentos:** se o computador desligar no meio de uma gravação do git, o sincronizador conserta o repositório sozinho no ciclo seguinte. Se o estrago for maior, ele guarda o `.git` danificado e recomeça pela versão do GitHub igual à pasta, sem mexer nos arquivos.

**Atualização do próprio sincronizador:** quando o `sincronizar.sh` muda no GitHub, o sincronizador se recarrega sozinho. Só uma mudança na imagem dele (`sincronizador/Dockerfile`) pede rodar `iniciar.cmd` de novo, e o status avisa quando for o caso.

**Primeira execução:** o sincronizador transforma a pasta num repositório git sem alterar nenhum arquivo. Para isso, procura no histórico do GitHub a versão idêntica à pasta. Se não encontrar, espera a escolha de um lado. Arquivos que já estavam na pasta e não são do projeto ficam fora da sincronização.

Em uso no computador da coordenação desde 02/12/2026, nos dois sentidos.

O teste do sincronizador roda com `bash sincronizador/teste.sh`: são 44 verificações, com um GitHub local e um docker simulado.

## Novidades da v1.15: rede de proteção, cidadania e participação social

O Conecta passa a ligar a saúde à rede de direitos do Pajeú. São cinco partes:

1. **Direitos e rede de proteção** (página pública e Portal). A pessoa escolhe o que precisa ("estou em perigo agora", "preciso de CadÚnico", "um serviço público falhou"...) e a cidade. A página mostra a porta certa: CRAS, CREAS, Delegacia da Mulher, Defensoria, Promotoria, Conselho Tutelar e canais 180, 100, 121 e 136. Os 38 CRAS e CREAS das 17 cidades vêm do Censo SUAS. Os contatos marcados "a confirmar" ficam para a gestão completar em **Rede de proteção > Rede de serviços**.
2. **Encaminhamento ao CRAS e ao CREAS com consentimento.** Na ficha da mulher, a equipe usa "Encaminhar à rede". O envio de dados só acontece com a autorização dela, e a equipe escolhe o que vai: só o nome, ou nome e telefone com o melhor horário, e um cuidado de segurança se for preciso. O motivo vai sem diagnóstico.
   - A equipe do CRAS/CREAS tem um perfil próprio, **Assistência social (CRAS/CREAS)**. Ela vê só os encaminhamentos do seu serviço e nunca o prontuário. Ela confirma o recebimento e manda o retorno (contrarreferência).
   - A mulher vê os encaminhamentos no Portal e pode **retirar a autorização** a qualquer momento: o contato dela é apagado do registro do serviço.
   - Para Defensoria, delegacia, Promotoria e Conselho Tutelar, fica registrado apenas que ela foi orientada. Nenhum dado é enviado.
3. **Comunicação à autoridade policial (Lei 10.778/2003, art. 1º, § 4º, incluído pela Lei 13.931/2019).** Casos com indícios de violência contra a mulher são registrados com o prazo de 24 horas, junto com um ofício pronto para imprimir e o registro do envio.
   - Por padrão, a comunicação vai **sem o nome da mulher**. Identificar é exceção (art. 3º) e exige três coisas: o risco descrito, a autoridade sanitária que decidiu e o aviso prévio à mulher.
   - ACS e recepção não registram comunicações. A polícia não tem conta no sistema.
4. **Ministério Público e conselhos:** um relatório agregado, sem nomes, com CSV e versão para imprimir. Valores de 1 a 4 aparecem como "<5". O MP também não tem conta no sistema.
5. **Participe** (página pública e Portal):
   - avaliação dos serviços, com nota de 1 a 5; a média só aparece a partir de 5 avaliações;
   - propostas, que passam por moderação e recebem resposta pública da gestão;
   - consultas públicas, com um voto por aparelho e devolutiva da gestão;
   - agenda dos conselhos e conferências;
   - ouvidorias.

   Telefones e e-mails escritos nos textos são apagados automaticamente. A moderação fica em **Rede de proteção > Participação**. A Sala de Cooperação continua só de exibição.

## Novidades da v1.14: todas as funções de volta, ao lado do Meu SUS Digital

- **Modo completo como padrão** (`MODO_INTEGRADO=0`): Portal da Cidadã com login, pedido de atendimento, agenda da unidade, avisos e lembretes, exames e laudos, cartão da gestante, unidade móvel com inscrição, Saiba mais, registro do cuidado na ficha, liberação de exames no Portal e teleconsulta.
- **Os canais oficiais ficam ao lado, não no lugar:** a página inicial e o início do Portal têm o bloco "Também pelos canais oficiais do SUS" (Meu SUS Digital e Colo de Mãe, 155 ou PE.GOV). A mulher escolhe por onde: o Conecta, a unidade ou o Meu SUS Digital. O "Preciso de ajuda" sempre mostra o teleatendimento do SUS para mulheres em situação de violência.
- **Modo enxuto continua disponível:** `MODO_INTEGRADO=1` volta à v1.9 (só a página pública com os canais oficiais, a teleinterconsulta e a lista de pendências).
- **Demo:** o botão "Cidadã" da faixa entra de novo no Portal da Mulher.
- Antes de uso real: `CONTAS_TESTE=0`, e combinar com as Secretarias que o registro que conta para o C3 e o C7 continua sendo o do PEC.

## Novidades da v1.10: Sala de Cooperação Social do Pajeú

Uma seção **pública** (sem login), aberta pelo cartão **Sala de Cooperação Social do Pajeú** na página inicial e pelo menu da equipe, em `cooperacao.html`.
Reúne o que se sabe sobre os 17 municípios do Sertão do Pajeú, com destaque para **Tabira** e **Solidão**:

- **Filtro por cidade**: a rua de fachadas escolhe Tabira e Solidão (padrão), o Pajeú inteiro ou qualquer um dos 17 municípios. O endereço da página guarda a escolha (`cooperacao.html#/tabira/mapa`).
- **Situação**: Painel (trilha da metodologia, alertas, números do território, 8 indicadores-chave à escolha, do sinal à resposta, o que já existe), Dados e inteligência (onde estamos, fatores nos 6 eixos, 71 indicadores com detalhe por município e CSV, diagnóstico, cartografia social, dados primários, plano popular, estudos, contexto, fontes, exportar), Mapa (municípios por indicador, setores censitários do Censo 2022, escolas, unidades de saúde, CRAS/CREAS, bibliotecas) e Linha do tempo.
- **Ciclo**: Sinais (o que a comunidade apontou na cartografia social, com nota), Resposta (134 ações do plano popular com prazo e responsável) e Ciclo.
- **Fontes**: IBGE (Censo 2022, SIDRA), DataSUS (SIM, SINASC, SINAN, CNES, SIH), INEP, Atlas da Violência, IPS Brasil, IDSC-BR, IBP/CIDACS, Atlas Brasil, cadastros de equipamentos públicos, e o diagnóstico, a cartografia social e os planos populares de Tabira e Solidão (Fiocruz Brasília, plataforma Ágora). Estudos e contexto regional levantados na web, cada um com link.
- Nenhum dado pessoal: telefones e nomes de pessoas que aparecem nos documentos originais foram retirados.
- Os dados ficam em `app/public/territorio/` e são remontados com `ferramentas/sala-cooperacao/montar.py` (o conteúdo levantado à mão fica em `curadoria.json`).
- **v1.10.1, conferência dos dados:** `baixar_oficiais.py` busca no IBGE (SIDRA, IBGE Cidades, malhas) os números oficiais; `montar.py` compara com a base, corrige o que diverge e grava o resultado de cada indicador, que a sala mostra em "Conferência dos dados" e no selo de cada cartão. `extrair_agora.py` refaz a extração dos planos populares do Ágora. Correções desta rodada: 13 indicadores (renda, saneamento, internet, cor ou raça, deficiência, alfabetização, população urbana, domicílios, PIB per capita, mortalidade infantil), séries anuais (PIB per capita, mortalidade infantil, Ideb, população estimada), limites municipais oficiais e o plano popular completo (105 linhas em Tabira e 64 em Solidão).
- **v1.13.2, novo nome em tudo:** a sala se chama **Sala de Cooperação Social do Pajeú** (aba da mulher: Sala de Cooperação Social do Pajeú Mulher) nas telas, nos arquivos e nas ferramentas: página `cooperacao.html` e `js/cooperacao.js`, scripts em `ferramentas/sala-cooperacao/`, extrações em `sala-cooperacao-dados`, teste `cooperacao.test.mjs`. O endereço antigo `situacao.html` só leva para o novo, mantendo o recorte, para não quebrar links já compartilhados.
- **v1.13.0, conferência de todos os registros da sala (30/11/2026):** `conferir_fontes.py` busca as fontes oficiais (DATASUS TabNet, IBGE SIDRA, IDSC-BR e as planilhas anuais da SDS-PE) e grava `conferencia.json`; o `montar.py` corrige o que diverge e mostra cada caso em "Conferência dos dados". Resultado: 107 indicadores, nenhum com status desconhecido.
  - **Corrigidos:** violência doméstica contra a mulher passou a contar **vítimas distintas** (planilha oficial da SDS-PE; os microdados repetem a vítima uma vez por crime e davam 34% a mais: Tabira 175 → 147 em 2025); estupro pela planilha oficial (3 municípios com 1 vítima a mais); SINAN (10 agravos): municípios sem caso agora aparecem com 0, 4 casos que saíram da base atual (leptospirose em Tuparetama, meningite em Calumbi e Itapetim, coqueluche em Serra Talhada) e referências de PE e do Brasil refeitas com a taxa do estado e do país; homicídios: Ingazeira e Santa Cruz da Baixa Verde com 0 (conferido com o SIM 2024); % de mulheres de Triunfo (estava com o valor de Santa Terezinha, 51,63; o oficial é 52,06); estabelecimentos de saúde pela contagem do CNES de dez/2022; IDSC-BR atualizado para a edição 2026, com série; referências de PE e do Brasil da Pesquisa do Entorno.
  - **Conferidos sem mudança:** mortalidade geral, natalidade, baixo peso, internações e letalidade (TabNet), leitos (CNES), Censo 2010, entorno nos municípios, focos de queimada (INPE 2025), mortes violentas (total da SDS-PE), os 12 índices do AdaptaBrasil e as projeções, e todas as tabelas do IBGE baixadas de novo.
  - **Divergem (aviso na sala):** médicos, enfermeiros e dentistas por mil habitantes: o TabNet dá números menores que a base de origem (Tabira: 10 médicos x 31). **Não conferido:** IBP (a base do CIDACS é entregue mediante cadastro).
  - Também: endereços fora do ar trocados (SIM, Sinasc e Atlas da Violência), telefone de celular retirado do cadastro de bibliotecas, nenhum CPF, e-mail ou celular nos dados, áreas dos municípios iguais às do IBGE.
- **Modo escuro (v1.12.0):** vale para a página pública, o Portal, as telas da equipe, a Sala de Cooperação Social e a sala de teleconsulta. Sem escolha, segue o aparelho; o botão de lua/sol (ao lado do A+, na lateral da equipe e na faixa do topo do login) fixa claro ou escuro, e "Minha conta > Aparência" volta a seguir o aparelho. A escolha fica no aparelho (`cpm-tema`) e vale em todas as páginas. `public/js/tema.js` é carregado no `<head>` para a página já abrir com o tema certo; as cores ficam nos tokens de CSS (`:root[data-theme="dark"]` e `prefers-color-scheme`). Os mapas e gráficos da sala redesenham com as cores do tema.
- **Só de exibição:** a sala não grava nada. Ela só lê os arquivos estáticos de `app/public/territorio/` e nunca chama a API; o servidor responde 405 a qualquer escrita nesses endereços e a página tem `form-action 'none'` na CSP. Novos dados, sinais, alertas e devolutivas entram pelo back end: o desenvolvedor atualiza as extrações e roda `ferramentas/sala-cooperacao/montar.py`. No aparelho de quem visita ficam só preferências de tela (indicadores escolhidos e letra grande). O teste `cooperacao.test.mjs` confere tudo isso.
- **v1.11.0, AdaptaBrasil, estúdio de mapas e Sala Pajeú Mulher:**
  - **AdaptaBrasil (MCTI):** `baixar_adapta.py` baixa da API pública os 375 índices e indicadores de risco climático com dado para o Pajeú (presente e cenários otimista e pessimista de 2030 e 2050). Os 12 índices de risco por setor (água, alimentos, energia, saúde, desastres, biodiversidade) entram nos indicadores; a árvore completa fica em `territorio/pajeu-adapta.json`, baixado só quando é usado. Nova subseção "Clima (AdaptaBrasil)" com projeções e um explorador de cada índice por dentro.
  - **Estúdio de mapas (aba Mapas):** Leaflet 1.9.4 (BSD-2, em `public/vendor/leaflet`), mapas de fundo OpenStreetMap e OpenTopoMap, paletas do ColorBrewer. Cinco tipos de mapa (cores por faixa, círculos proporcionais, acima ou abaixo de PE, dois indicadores juntos e lado a lado sincronizado), três jeitos de dividir as faixas (quantis, intervalos iguais, quebras naturais de Jenks, além das faixas da fonte), setores censitários, equipamentos públicos e download em PNG (com o mapa de fundo), SVG, GeoJSON e CSV. A CSP libera só os ladrilhos desses dois mapas de fundo (`TILES` em `lib/seguranca.js`).
  - **Sala de Cooperação Social do Pajeú Mulher (aba Pajeú Mulher):** painel da mulher, ciclo de vida (pirâmide etária), trabalho e renda, educação, saúde da mulher, violência e rede de proteção, clima e cuidado, a escuta no território (o plano popular com recorte de gênero), mapas da mulher em miniatura e fontes e lacunas. `baixar_mulher.py` traz 17 tabelas do IBGE com recorte de sexo (Censo 2022 e Registro Civil); `agregar_sds.py` conta, a partir dos microdados públicos da SDS-PE, as mulheres vítimas de violência doméstica, estupro e mortes violentas por município e ano (sem nada que identifique pessoas; idades de 1 a 4 casos aparecem como "menos de 5").

## Novidades da v1.9: modo integrado (hoje opcional, com `MODO_INTEGRADO=1`)

A reavaliação de 28/11/2026 mostrou que 20 das 24 funções da v1.8 repetiam ou sombreavam o que a cidadã e a equipe já têm. Ter um Portal próprio criaria mais um canal e mais uma senha para a cidadã. A equipe também teria de registrar tudo duas vezes, porque só o que está no PEC conta para o C3 e o C7.
- **Meu SUS Digital:** agendamento online ligado ao PEC, lembretes, exames, vacinas, Caderneta da Gestante e teleatendimento para mulheres em situação de violência.
- **Colo de Mãe (SES-PE):** cadastro pelo app PE.GOV ou pelo 155, com madrinhas que acompanham a gestação, o pós-parto e o bebê.
- **PEC e e-SUS Território:** registro clínico e visitas do ACS.

Com `MODO_INTEGRADO=1`, o padrão:
- **Para a cidadã:** a página pública só aponta para o Meu SUS Digital, o Colo de Mãe (155 e PE.GOV), as unidades de saúde e o "Preciso de ajuda". O pedido de contato sigiloso continua.
- **Desligados:**
  - Portal com login e contas de cidadã, e convite de acesso;
  - agenda da APS, inscrição pública na unidade móvel e "Saiba mais";
  - avisos, lembretes, WhatsApp e SMS para a cidadã, e mensagens semanais.
- **Para a equipe:**
  - a ficha mostra o acompanhamento só para leitura. Consultas, vacinas, testes, visitas, EPDS e parto são registrados no PEC e no e-SUS Território;
  - a notificação de violência é feita no Sinan;
  - a gravação de teleconsultas começa desligada; a coordenação pode ligá-la em Gestão > Integrações.
- **Continuam:** a teleinterconsulta regional (fila, regulação, especialista, ficha LEDI e RATI na RNDS), os indicadores, a importação e a devolutiva do Colo de Mãe, os alertas de pressão e a área da equipe.

`MODO_INTEGRADO=0` volta ao protótipo da v1.8 (os testes antigos rodam assim). Próximo passo: ler os dados do PEC de cada município, conforme a forma que o DATASUS indicar, para alimentar a ficha e os indicadores sem digitação.

## Novidades da v1.8: correções do diagnóstico, cuidado da mulher e integrações (protótipo)

Implementa as recomendações do diagnóstico de 24/11/2026 (hospedagem e gestão pelas Secretarias de Saúde de Tabira e Solidão).

**Segurança e LGPD**
- Bloqueio de login por endereço e por conta que não pode ser burlado trocando o cabeçalho `X-Forwarded-For` (só proxies em `PROXIES_CONFIAVEIS` informam o IP real).
- **Segundo fator** (código do celular, TOTP), opcional ou exigido de toda a equipe; **login gov.br** (OpenID Connect com PKCE) para equipe e cidadãs, quando o município tiver a adesão.
- Senha mínima de 8 caracteres; conta desativada ou com senha trocada perde na hora as sessões e o canal ao vivo.
- Segredos das integrações cifrados no banco (`CHAVE_SEGREDOS`); cópias de segurança cifradas (`CHAVE_BACKUP`) e copiadas para fora do servidor (`BACKUP_EXTERNO`); `tools/restaurar-backup.mjs` para restaurar.
- Cabeçalhos CSP e HSTS, compressão das respostas, sincronização incremental e cache do aparelho cifrado.
- Portal: **aviso de privacidade**, **baixar meus dados** e pedido de correção, informação ou exclusão. Prazos de guarda configuráveis.

**Cuidado da mulher**
- Ficha com **acompanhamento da gestação e do puerpério**: idade gestacional, próxima consulta pelo calendário do MS, registro de consultas (PA, peso, altura), vacinas, testes, visitas do ACS, saúde bucal, **parto ou desfecho**, **EPDS** (triagem de depressão pós-parto) e planejamento reprodutivo, com o papel de cada perfil.
- **Indicadores C3 e C7** (espelho do cofinanciamento federal da APS), mulher por mulher e por equipe.
- **DNA-HPV** com o resultado e a conduta das Diretrizes do INCA/MS (2025).
- **Lista do dia do ACS** com visitas prioritárias, registrável sem internet.
- Alertas de pressão com **prazo do protocolo** e aviso à supervisão quando vence; feriados na agenda.
- Portal: **cartão da gestante**, **dúvidas com sinais de alerta** (opcional) e **mensagens semanais** da gestação para quem autorizou.
- Pedido sigiloso com **rascunho da notificação de violência** (ficha do Sinan).

**Integrações**
- **RNDS**: envio do RATI (teleinterconsulta assinada) e do RAC-TC (teleconsulta realizada), com certificado digital, fila e nova tentativa (precisa de credenciamento e homologação — ver `documentos/roteiro-rnds.md`).
- **Colo de Mãe (SES-PE)**: importação da lista de busca ativa (CSV) e devolutiva da unidade.
- Agenda presencial no PEC (o Conecta fica com as teleconsultas) quando o município preferir.

Os modelos de ofício à SES-PE, RIPD, plano de incidentes e guia de hospedagem estão em [`documentos/`](documentos/).

> Antes de qualquer uso real: `CONTAS_TESTE=0`, `MODO_DEMO=0`, chaves `CHAVE_SEGREDOS` e `CHAVE_BACKUP` definidas e guardadas fora do servidor.

## Novidades da v1.7: agenda, pedidos com prazo e perfis da UBS (protótipo)

Regras de funcionamento definidas em 22/11/2026:
- **Só o serviço agenda e envia mensagens.** O Portal da cidadã virou "Avisos" (só leitura). O que a cidadã escreve no WhatsApp oficial vira pedido direto, não conversa.
- **A cidadã pede atendimento de dois jeitos:**
  - escolhendo um horário publicado pela unidade (Agenda > Horários publicados); a unidade **confirma, indefere (com motivo) ou reagenda**, tudo na aplicação;
  - por **pedido direto, sem horário**, que vai ao **ACS da microárea** dela; o ACS avisa que recebeu, **encaminha à unidade** e a unidade conclui. Pedidos sigilosos (violência) vão só à unidade, nunca ao ACS.
- **Toda resposta chega à cidadã** no Portal (Avisos, com aviso no celular) e, se ela autorizou e o canal estiver configurado, por WhatsApp ou SMS.
- **Minha agenda:** a cidadã vê atendimentos previstos e realizados e pode pedir **cancelamento ou remarcação até 24 horas antes** (pode escolher o novo horário).
- **Prazo de 48 horas** (`PRAZO_RESPOSTA_HORAS`): pedido vencido bloqueia quem responde por ele (a equipe da UBS para a agenda e pedidos sem ACS; o ACS para os pedidos dele) até dar seguimento. Administração, coordenação, secretaria, regulação, especialistas e ACE não são bloqueados.
- **Perfis do serviço**, na hierarquia da Atenção Primária: administração, secretaria municipal de saúde (vê o município), coordenação do consórcio, supervisão/gerência da UBS, médico(a), enfermeiro(a), cirurgião(ã)-dentista, profissional da eMulti, técnico(a)/auxiliar de enfermagem, técnico(a)/auxiliar de saúde bucal, recepção, ACS (vê a própria microárea) e ACE, além de regulação e especialista. **Só a administração inclui, exclui ou altera funções e códigos** (usuários, unidades, CNES/INE/CBO, microáreas, integrações); os demais incluem e excluem registros.
- **Contas de teste** (`CONTAS_TESTE=1`): serviço `demo@conecta-pajeu.exemplo` / `demo-servico` (administração, acesso total) e cidadã `demo@conecta-pajeu.exemplo` / `demo-cidada` (entra no Portal pelo e-mail), com horários de exemplo na ESF Centro 01 de Tabira. E-mail e senhas mudam no `.env` (`CONTAS_TESTE_EMAIL`, `CONTAS_TESTE_SENHA_SERVICO`, `CONTAS_TESTE_SENHA_CIDADA`) e voltam a esses valores a cada início. **Desligue antes do uso real.**

## Novidades da v1.6: teleconsulta, reunião virtual, gravação cifrada e canais oficiais (protótipo)

Protótipo para a fase de validação. Antes do uso com a população: validação com a coordenação, RIPD, termo de consentimento revisado pelo jurídico e observância da Lei 14.510/2022, da Resolução CFM 2.314/2022 e da Resolução Cofen 696/2022.

- **Salas próprias de vídeo (no lugar do Jitsi público):** teleconsulta com a mulher, teleinterconsulta (criada sozinha quando a regulação agenda) e reunião virtual entre profissionais, até 4 pessoas. Agenda em **Teleconsultas**, "Teleconsulta agora" na ficha e convite no Portal.
- **De ponta a ponta:** vídeo, voz e conversa vão direto entre os aparelhos (WebRTC, DTLS-SRTP). O servidor só apresenta um aparelho ao outro. Cada par vê um **código de segurança** de 4 palavras do Sertão, derivado das chaves DTLS dos dois navegadores: se forem iguais, ninguém está no meio.
- **Convite por link:** a mulher sem Portal entra pelo link enviado (SMS ou WhatsApp) e confirma a data de nascimento.
- **Gravação cifrada:** só com o consentimento de todas as pessoas na sala (registrado pelo servidor). O vídeo é composto e cifrado **no navegador** da profissional (AES-GCM 256, em partes de 5 s). A chave vai embrulhada (RSA-OAEP 3072) para o **cofre** da profissional e para a **custódia** da coordenação. Os cofres ficam cifrados com uma frase que não sai do aparelho (PBKDF2, 600 mil iterações). O servidor guarda só bytes cifrados.
- **Retenção de 30 dias:** depois do prazo, a gravação só pode ser baixada (vídeo aberto ou cópia cifrada `.cpmgrav`), e quem gravou não faz nova gravação até baixar e apagar do servidor. Avisos no 25º e no 30º dia. Prazo ajustável em Gestão > Integrações.
- **Canais oficiais** (Gestão > Integrações), para avisar e chamar, nunca para conteúdo clínico:
  - **SMS:** SMS Gateway for Android (código aberto), com um celular e chip do consórcio;
  - **WhatsApp:** API oficial da Meta (Cloud API): modelo aprovado fora da janela de 24 h, texto livre dentro dela, respostas da mulher entram na conversa (webhook com assinatura), pedido de permissão e **ligação de voz** pelo WhatsApp a partir do navegador;
  - **Ligação telefônica:** Asterisk (código aberto) via AMI: a central liga para a profissional e depois para a mulher, que vê o número da unidade. Modelo de configuração em `telefonia/`.
- **TURN opcional** (coturn, perfil `turn` no compose) para celulares em redes 4G que bloqueiam a conexão direta.
- Testes: 37 de API (6 novos, com servidores falsos de SMS, WhatsApp e Asterisk) e um teste de navegador com câmera simulada que faz a chamada, confere o código, grava, decifra e apaga.

## Novidades da v1.5: Saiba mais ampliado (18 folhetos)

- **11 folhetos novos**, em linguagem simples, com as fontes oficiais no rodapé: Vacinas na gravidez (incluindo a do VSR), Sífilis, HIV e hepatites na gravidez, Pressão alta na gravidez (com o cálcio do SUS), Açúcar no sangue na gravidez, Ácido fólico, ferro e cálcio, Dengue na gravidez, Seus direitos na gravidez e no parto (acompanhante, doula, vinculação à maternidade, trabalho), Amamentação, Vacina contra o HPV, PEP (camisinha estourou ou violência sexual) e Menopausa e climatério.
- **Temas**: o Saiba mais agora agrupa os folhetos em Gravidez, Depois do parto e o bebê, Prevenção e vacinas, Direitos e proteção e Fases da vida, com filtro por tema e "Leia também" no fim de cada folheto.
- **Fontes consultadas** aparecem no rodapé de cada folheto (só links https). Em Gestão > Conteúdos a coordenação escolhe o tema e edita as fontes (uma por linha: `título | link`).
- Os folhetos novos chegam como **"Aguardando revisão"**: a coordenação de saúde da mulher deve revisar cada um e ajustar ao fluxo do município antes de marcar como revisado.

## Novidades da v1.4: unidades de saúde de Tabira e Solidão

- **As 33 unidades públicas do SUS** dos dois municípios já vêm no sistema, com dados do CNES (competência out/2026): 14 Unidades de Saúde da Família em Tabira e 3 em Solidão, postos, o Hospital Dr. Luiz José da Silva Neto, a Unidade Mista Maria Jesuíno da Silva, CAPS, especialidades, CEO, fisioterapia, eMulti e Academias da Saúde. Os estabelecimentos privados não entram.
- **Caixa de seleção:** no pedido de atendimento, a mulher escolhe entre todas as unidades, agrupadas por cidade e tipo. Ao escolher, aparecem o endereço, o horário e os telefones da unidade.
- **Menu "Unidades de saúde"** (área pública e Portal): busca por nome, bairro ou serviço, filtro por cidade e tipo, e para cada unidade o endereço com "Como chegar", os telefones (toque para ligar), o horário, os serviços, o CNES e as equipes (INE). Quando a unidade não tem telefone no CNES, aparece o contato da Secretaria de Saúde ou da prefeitura. No Portal, a unidade da mulher aparece primeiro.
- **Cadastro automático:** ao subir, o sistema inclui no cadastro (Gestão > Unidades) as unidades do catálogo que ainda não existem, comparando pelo CNES. Unidades já cadastradas não mudam, e a coordenação pode desativar as que não usar. O INE da equipe de Saúde da Família já vem preenchido para as unidades de Tabira. Os de Solidão precisam ser informados.
- **Pedidos para unidades sem enfermeira cadastrada** ficam visíveis para a coordenação (Enfermagem > escolher a unidade).
- Telefones e horários são os declarados ao CNES e podem estar desatualizados. O do hospital de Tabira aparece com DDD 81 no CNES: confirme e corrija em Gestão > Unidades. O catálogo fica em `app/lib/estabelecimentos.js`.

## Novidades da v1.3: a cara do Pajeú

- **Identidade "Platibanda".** As cores e os recortes vêm das fachadas das ruas do sertão: anil, rosa, verde-água, ocre e telha. No Portal, cada serviço é uma "casa", com ícone grande e cor própria, o que ajuda quem lê pouco. As letras são Archivo (títulos) e Atkinson Hyperlegible (texto, feita para baixa visão). O lado da equipe recebe só as novas cores e a marca.
- **A área pública começa pelo que a mulher pode fazer sem conta:** pedir atendimento, unidade móvel, Saiba mais, Preciso de ajuda e Entrar no meu Portal. No aparelho em que ela já entrou, o formulário de login aparece primeiro.
- **Conversa com voz.**
  - A mulher manda **mensagem de voz** (toca no microfone, fala e toca de novo para enviar). A enfermeira ouve na ficha e na caixa de Mensagens e também pode **responder por voz**.
  - Toda mensagem escrita da equipe tem o botão **Ouvir**, que lê o texto com a voz do próprio celular.
  - **Resposta em um toque:** "Vou à consulta" ou "Não vou poder ir", na conversa e no cartão da consulta.
  - A gravação precisa do endereço com https. Os áudios ficam no servidor, com o mesmo controle de acesso dos anexos (só a própria mulher e a equipe dela ouvem), e cada envio é registrado.
- **Saiba mais em folhetos de cordel.** Cada assunto tem capa colorida com xilogravura. Na revisão (Gestão > Conteúdos) a coordenação pode:
  - escrever **estrofes em verso** (cada verso começa com "> ");
  - informar a **autoria**, que aparece na capa;
  - enviar um **áudio declamado** (MP3, M4A, OGG). Sem áudio, o botão Ouvir lê o texto com a voz do celular.
  - Sugestão: encomendar os versos a poetisas e poetas do Pajeú, com autorização de uso por escrito.
- **Celular e computador (v1.3.1).** No celular, a navegação fica embaixo; no computador, fica no cabeçalho, as casas se abrem em 3 ou 4 colunas e os textos ficam numa coluna de leitura. Uma faixa no alto da página traz os telefones de emergência (SAMU 192, Central da Mulher 180) e o atalho **Sou profissional de saúde** (ou, para a mulher logada, **Meus dados e avisos**).
- **Mais leve e mais legível.** As fontes ficam no próprio sistema (nada é baixado de servidores externos), há o botão **A+** para letra maior, **Sair rápido** fica sempre no topo, e o Portal avisa quando está sem internet mostrando o que foi carregado.

## Novidades da v1.2

- **Endereço público com HTTPS.** O `publicar-na-internet.cmd` abre um túnel seguro (Cloudflare) e mostra um endereço `https://….trycloudflare.com` que funciona em qualquer celular, fora da rede da unidade. O sistema detecta esse endereço sozinho e passa a usá-lo nos links enviados às mulheres.
- **Avisos no celular (notificações).** A mulher ativa em **Meus dados** (ou no cartão do Início) e recebe aviso de mensagem da equipe, consulta marcada, lembrete e resultado liberado. A equipe ativa na própria conta (clique no nome) e recebe aviso de mensagem, pedido de atendimento, pedido sigiloso e pressão alta da unidade. O texto do aviso nunca leva dado de saúde para a tela bloqueada.
- **Revisão dos conteúdos educativos.** Em **Gestão > Conteúdos**, a coordenação revisa, corrige, desativa ou cria os textos do "Saiba mais". Cada texto revisado mostra à mulher a data da revisão.
- **Cópias de segurança.** O sistema copia o banco todo dia (guarda 14 dias dentro do volume). O `backup.cmd` gera, quando você quiser, uma cópia do banco e dos anexos na pasta `backups`.

## Dois lados do sistema

| Lado | Quem usa | O que faz |
| --- | --- | --- |
| **Serviço** (equipe de saúde) | Enfermagem da UBS, regulação, especialistas, coordenação | Cadastra as mulheres, pede teleinterconsulta, regula a fila, atende por vídeo, assina, envia a ficha ao e-SUS APS e fala com a paciente |
| **Cidadã** (Portal da Mulher) | Qualquer mulher, no celular, com ou sem cadastro | Pede atendimento, pede ajuda com sigilo, vê a agenda da unidade móvel e lê conteúdos de saúde. Com acesso: conversa com a equipe, acompanha consultas, exames e prevenção, e envia a pressão |

O endereço do sistema abre na **área da cidadã**. A equipe entra por **Sou profissional de saúde**, no rodapé, ou pelo link direto `/#equipe`.

## Portal da Cidadã

É o "Portal da Cidadã Pajeú" previsto no projeto: resultados de exames, lembretes de consultas, conteúdos em linguagem simples e Botão de Alerta.

**Sem login (área pública)**
- **Pedir atendimento ou acesso:** a mulher escolhe a unidade mais perto, informa nome, celular e assunto (gravidez, preventivo, mama, planejamento, sofrimento, acesso ao Portal) e a UBS recebe o pedido.
- **Preciso de ajuda (Botão de Alerta):** telefones 190, 180, 192 e 188, orientação sobre a Lei do Minuto Seguinte e pedido de **contato sigiloso**. Esse pedido só a equipe de saúde da unidade vê, com orientações de abordagem segura. O botão **Sair rápido** troca a página na hora.
- **Unidade móvel:** próximas datas por município, com serviços e vagas, e inscrição com nome e celular.
- **Saiba mais:** sinais de alerta na gravidez, pré-natal, depois do parto, prevenção do colo do útero, mamografia, planejamento reprodutivo e violência contra a mulher.

**Com login (Portal da Mulher)**
- **Início:** próxima consulta (com confirmação), mensagens novas, avisos de prevenção atrasada, unidade móvel no município, pedido de atendimento e emergência.
- **Mensagens** com a equipe e videochamada.
- **Meus cuidados:**
  - gestação: semanas e data provável do parto;
  - prevenção conforme o Ministério da Saúde: colo do útero de 25 a 64 anos (DNA-HPV a cada 5 anos ou preventivo a cada 3); mamografia de 50 a 74 anos a cada 2 anos (de 40 a 49 anos, decisão com a equipe);
  - resultados de exames liberados pela equipe, com o laudo;
  - pressão arterial.
- **Lembretes automáticos:** a consulta (24 horas antes) e a ação da unidade móvel em que ela se inscreveu (48 horas antes).

**Na equipe**
- **Mensagens e pedidos (UBS):** os pedidos das mulheres, com o sigiloso em destaque. A enfermeira liga ou chama no WhatsApp, cadastra a mulher a partir do pedido e registra o desfecho.
- **Ficha da mulher > Exames e prevenção:** registra o exame (DNA-HPV, preventivo, mamografia, colposcopia, ultrassom), com a conclusão, o laudo e a orientação, e **libera no Portal**. Ao liberar, a mulher recebe um aviso.
- **Gestão > Unidade móvel:** marca as ações (data, município, local, serviços, vagas) e vê as inscritas. A UBS também vê as inscritas do seu município.
- **Painel:** porcentagem de mulheres com a mamografia e a prevenção do colo em dia, pedidos em aberto e inscrições na unidade móvel.

## Como subir (Windows)

1. Instale e abra o **Docker Desktop**. Espere aparecer "Engine running".
2. Dê **duplo clique em `iniciar.cmd`**. Para subir também um repositório FHIR local, use **`iniciar-com-fhir.cmd`**.
3. O navegador abre em **http://localhost:8080**.
4. Na primeira vez, o script mostra o login `admin` e uma senha provisória. Ela também fica em `primeiro-acesso.txt`, nesta pasta. O sistema pede a troca no primeiro acesso. Depois disso, apague o arquivo.
5. Para parar, dê duplo clique em `parar.cmd`. Os dados ficam no volume `conecta-dados`.
6. Se algo não subir, dê duplo clique em `diagnostico.cmd` e veja o `diagnostico.log`.

### Acesso pela internet (HTTPS)

1. Com o sistema rodando, dê duplo clique em **`publicar-na-internet.cmd`**.
2. Em até 1 minuto aparece o endereço `https://….trycloudflare.com`. Ele também fica em `endereco-publico.txt`.
3. As mulheres usam esse endereço no celular; a equipe usa o mesmo endereço com `/#equipe`.
4. Para desligar o acesso pela internet, dê duplo clique em **`parar-internet.cmd`**. A rede local continua funcionando.

O endereço do modo rápido **muda sempre que o túnel ou o computador reinicia**, e o computador precisa ficar ligado. Use para o piloto. Para produção:
- um **túnel nomeado** do Cloudflare com um domínio do consórcio (ex.: `conecta.consorcio.pe.gov.br`), ou
- um servidor do consórcio, de preferência no Brasil, com proxy reverso (Nginx, Caddy) e certificado.

Nos dois casos, informe o endereço definitivo em **Gestão > Integrações**. O endereço informado ali tem prioridade sobre o detectado.

### Avisos no celular

- Só funcionam pelo endereço com **HTTPS**. Pelo endereço da rede local (`http://192.168…`) o botão não aparece para a mulher.
- **Android:** Chrome, Edge ou Firefox. Basta tocar em **Ativar avisos** e permitir.
- **iPhone (iOS 16.4 ou mais novo):** primeiro instalar o Portal na tela inicial (Compartilhar > Adicionar à Tela de Início), abrir pelo ícone e então ativar.
- Ao sair do sistema, o aparelho deixa de receber os avisos daquela pessoa. Em computador compartilhado da UBS, sempre saia ao terminar.
- Defina `VAPID_CONTATO` (ex.: `mailto:ti@consorcio.pe.gov.br`) no arquivo `.env` para identificar o responsável junto aos serviços de notificação.

### Cópias de segurança

- **Automática:** todo dia, dentro do volume (`/dados/backups`), guardando 14 dias.
- **Sob demanda:** dê duplo clique em **`backup.cmd`**. A cópia (banco + anexos) vai para `backups\conecta-AAAA-MM-DD_HHMM`. Guarde uma cópia fora do computador, em mídia criptografada. Contém dados de saúde.
- **Restaurar:** pare o sistema, copie o `conecta.db` e a pasta `anexos` da cópia para o volume e suba de novo:
  ```
  parar.cmd
  docker run --rm -v conecta-pajeu-mulher_conecta-dados:/dados -v "%cd%\backups\conecta-AAAA-MM-DD_HHMM":/b alpine sh -c "rm -f /dados/conecta.db-wal /dados/conecta.db-shm && cp /b/conecta.db /dados/ && cp -r /b/anexos /dados/ 2>/dev/null; chown -R 1000:1000 /dados"
  iniciar.cmd
  ```

## Primeiros passos da coordenação

O sistema começa vazio. O painel da Gestão mostra o que falta.

1. **Unidades.** Cadastre cada unidade com nome, município, código IBGE (7 dígitos), CNES (7 dígitos) e INE da equipe (10 dígitos).
2. **Integrações.**
   - Informe o CNPJ e a razão social do consórcio, que vão como remetente nas fichas do e-SUS APS.
   - Para cada município, informe a URL do PEC e a credencial de integração criada pelo administrador do PEC daquele município. Depois, use **Testar conexão**.
   - Informe o **endereço público** do sistema. É o link enviado às mulheres e precisa funcionar fora da rede da unidade, com HTTPS.
3. **Profissionais.** Cadastre enfermeiras (com unidade), regulação e especialistas (com especialidade e linhas de cuidado).
   - CNS e CBO são obrigatórios para enfermeiras e especialistas, porque vão nas fichas.
   - Cada pessoa recebe uma senha provisória e troca no primeiro acesso.
4. A partir daí, **as enfermeiras cadastram as mulheres** da unidade e dão a elas o acesso ao Portal.

## Contato com a mulher

Na ficha da mulher e na tela **Mensagens** da UBS, a equipe tem:

- **Mensagem pelo Portal.** A mensagem aparece no celular da mulher, a equipe vê quando ela leu e a resposta volta para a caixa de Mensagens da unidade. Há modelos prontos: pedir a pressão, lembrete de consulta, resultado de exame, pedir retorno e faltou à consulta.
- **Ligar, WhatsApp e SMS.**
  - Abrem no aparelho do profissional, com o número do cadastro e um texto inicial.
  - Ao voltar, o sistema pede o desfecho do contato, que fica no histórico da ficha.
  - Só aparecem os canais que a mulher autorizou no cadastro.
- **Videochamada.** O sistema cria uma sala e manda o link para a mulher pelo Portal.
- **Acesso ao Portal.**
  - A enfermeira gera um código de 8 caracteres, válido por 7 dias e de uso único.
  - A enfermeira entrega o código pessoalmente ou envia por WhatsApp ou SMS.
  - A mulher ativa o acesso com CNS ou CPF, data de nascimento e o código, e cria a própria senha.
  - Se ela esquecer a senha, a enfermeira gera um código novo. A enfermeira também pode bloquear o acesso.

Quando a regulação agenda uma consulta, ou o especialista assina o atendimento, a mulher recebe o aviso no Portal automaticamente. Ela confirma a presença no próprio Portal.

Quando a mulher envia uma pressão alta pelo Portal:

- ela recebe a orientação na hora (maternidade ou 192, se urgente);
- a UBS recebe um alerta;
- a enfermeira registra o contato e o desfecho para encerrar o alerta.

## Segurança e LGPD

- **Acesso.**
  - Cada profissional tem login próprio, com senha guardada em scrypt e sessão por cookie HttpOnly (12 h).
  - A cidadã tem sessão de 7 dias.
  - Há limite de tentativas de login e proteção contra CSRF.
- **Minimização.**
  - A enfermeira só recebe as mulheres da própria unidade.
  - O especialista só vê as pacientes dos próprios atendimentos.
  - A mulher só vê os próprios dados, sem as anotações clínicas internas.
- **Registro de acessos.** O servidor grava logins, leituras, alterações, mensagens, contatos, downloads e envios, com o nome de quem fez. A coordenação consulta em Gestão > Acessos.
- **Anexos.** Fotos e PDFs dos exames ficam no servidor, com acesso controlado por paciente.
- **Termos registrados.** O cadastro registra a ciência da mulher sobre o uso dos dados e os canais de contato que ela autorizou.

## Integrações

| Conexão | Situação |
| --- | --- |
| e-SUS APS (PEC de cada município) | Ficha de Atendimento Individual no layout LEDI 8.7.0, em Thrift binário, enviada pela API oficial de recebimento. Exige a credencial de integração de cada município e o PEC com HTTPS. |
| Repositório FHIR | Opcional. Recebe cada atendimento assinado como transação FHIR R4. |
| RNDS (Ministério da Saúde) | Não conectada. Exige credenciamento do consórcio no DATASUS e certificado ICP-Brasil. O documento FHIR já é gerado. |
| Videochamada | Jitsi. Por padrão usa `meet.jit.si`; para manter os dados no Brasil, use um Jitsi do consórcio (`JITSI_URL`). |
| WhatsApp e SMS | Abrem no aparelho do profissional. O envio automático exige a WhatsApp Business Platform (não contratada). |
| Assinatura do atendimento | Login individual, data e carimbo SHA-256. O certificado ICP-Brasil não está configurado. |

## Antes de abrir para a população

- Trocar o endereço provisório por um **endereço definitivo com HTTPS** (túnel nomeado ou servidor do consórcio) e definir `COOKIE_SEGURO=1` quando só houver acesso por HTTPS.
- Levar o sistema para um servidor do consórcio no Brasil, ligado 24 horas, e guardar as cópias de segurança fora dele.
- **Revisar todos os conteúdos educativos** em Gestão > Conteúdos.
- Fazer o RIPD (relatório de impacto) e nomear o encarregado de dados.
- Homologar o envio LEDI com o PEC de cada município.
- Fazer a validação clínica dos limites de alerta de pressão (atenção a partir de 140/90; urgência a partir de 160/110, ou pressão alta com sintoma).

## Estrutura

```
app/server.js              API, sessões, permissões, validação, auditoria, portal, contato, anexos, SQLite
app/lib/auth.js            profissionais e cidadãs, senhas (scrypt) e sessões
app/lib/dominio.js         CNS, CPF, CNPJ, telefone, linhas de cuidado, classificação da pressão
app/lib/thrift.js          serialização Thrift binária guiada por esquema
app/lib/ledi.js            monta, lê e valida a Ficha de Atendimento Individual
app/lib/ledi-esquemas.json esquemas gerados dos .thrift oficiais (tools/gerar-esquemas-ledi.mjs)
app/lib/pec.js             cliente da API de recebimento do PEC
app/lib/fhir.js            documento FHIR -> transação
app/lib/push.js            avisos no celular: Web Push cifrado (RFC 8291) e VAPID (RFC 8292)
app/lib/estabelecimentos.js unidades públicas de saúde de Tabira e Solidão (CNES)
app/lib/conteudos.js       textos padrão do "Saiba mais" (a coordenação revisa no sistema)
app/tools/backup.mjs       cópia de segurança sob demanda (usada pelo backup.cmd)
app/public/                app web: index.html e js/ (base, equipe, gestão, portal, ações), PWA
app/public/fonts/          fontes guardadas no sistema (licença SIL OFL 1.1)
app/test/                  testes automáticos: cd app && npm test
```

Para rodar sem Docker, use Node 22.13 ou superior: `cd app && npm start`.
