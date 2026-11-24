# Roteiro: integração do Conecta Pajeú Mulher com a RNDS

A Rede Nacional de Dados em Saúde (RNDS) recebe os registros clínicos dos estabelecimentos. O Conecta envia dois tipos de documento:

| Documento | Quando sai | Origem no Conecta |
|---|---|---|
| **RATI** — Registro de Atendimento de Teleinterconsulta | quando o especialista assina a teleinterconsulta | Pedido concluído (documento FHIR gerado na assinatura) |
| **RAC-TC** — Registro de Atendimento Clínico de Teleconsulta | quando a unidade marca a teleconsulta da agenda como realizada | Agenda (modalidade teleconsulta) |

## 1. Credenciamento (secretaria)
1. Acessar o **Portal de Serviços do DATASUS** com conta gov.br do(a) gestor(a) e pedir o acesso à RNDS para o estabelecimento ou a secretaria (CNES).
2. Ter um **certificado digital ICP-Brasil e-CNPJ do tipo A1** (arquivo .pfx) da secretaria ou do fundo municipal de saúde.
3. Guardar o **identificador do solicitante** recebido no credenciamento.
4. Conferir no Simplifier (projeto da RNDS) os **perfis oficiais** (StructureDefinition) do RATI e do RAC-TC vigentes e anotar as URLs.

## 2. Homologação (equipe técnica)
1. Em **Gestão > Integrações > RNDS**, escolher **Homologação**, informar o identificador do solicitante e as URLs dos perfis, enviar o certificado .pfx e a senha.
2. Clicar em **Testar autenticação**. Erro de senha ou de certificado aparece na tela.
3. Concluir uma teleinterconsulta de teste (dados fictícios) e marcar uma teleconsulta de teste como realizada. Os documentos entram na **fila da RNDS**, com situação, resposta e nova tentativa automática a cada 5 minutos (até 10 tentativas).
4. Documentos **recusados** mostram a mensagem do validador. Corrigir o mapeamento quando necessário e usar **Reenviar**.
5. Só depois de todos os casos de teste aceitos, pedir a liberação de produção.

## 3. Produção
1. Trocar para **Produção** (ou `RNDS_AMBIENTE=producao`). Os endereços padrão podem ser trocados por `RNDS_AUTH_URL` e `RNDS_EHR_URL` se o DATASUS informar outros.
2. Acompanhar a fila semanalmente. Envios com erro não somem: ficam na lista até serem reenviados ou descartados.

## Segurança
- A senha do certificado fica cifrada no banco quando `CHAVE_SEGREDOS` está definida. O arquivo .pfx fica na pasta de dados com permissão restrita.
- Cada envio, teste e mudança de configuração fica no registro de auditoria.

> O conector segue o Guia de Integração da RNDS (autenticação por TLS mútuo, cabeçalhos `X-Authorization-Server` e `Authorization` com o CNS do profissional). Os testes automáticos usam um servidor simulado: a validação real só acontece na homologação.
