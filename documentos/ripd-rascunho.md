# Relatório de Impacto à Proteção de Dados Pessoais (RIPD) — rascunho

> Base: Lei nº 13.709/2018 (LGPD), art. 38, e orientações da ANPD. Preencher os campos entre colchetes e revisar com o encarregado e a procuradoria.

## 1. Identificação
- **Controladores:** Secretarias Municipais de Saúde de Tabira e de Solidão (PE).
- **Encarregado(a):** [nome, contato]. O nome e o contato aparecem para as cidadãs no Portal (configurar em Gestão > Integrações).
- **Operadores:** [empresa ou órgão que hospeda o servidor, se houver]; provedores de SMS/WhatsApp, se contratados.
- **Sistema:** Conecta Pajeú Mulher, versão [1.8.0].

## 2. Tratamento
| Item | Descrição |
|---|---|
| Titulares | Mulheres atendidas na APS dos dois municípios; profissionais de saúde |
| Dados pessoais | Nome, data de nascimento, CPF, CNS, telefone, endereço/comunidade, microárea |
| Dados sensíveis | Saúde (gestação, pressão arterial, exames, atendimentos, triagem de depressão pós-parto), pedidos de ajuda por violência |
| Finalidades | Cuidado na APS, teleinterconsulta, agenda, comunicação com a cidadã, acompanhamento de indicadores, busca ativa do Colo de Mãe, envio ao PEC e à RNDS |
| Bases legais | Art. 7º, III e VIII; art. 11, II, "b" e "f" (execução de políticas públicas e tutela da saúde) |
| Compartilhamento | PEC do e-SUS APS do município; RNDS (Ministério da Saúde) após credenciamento; SES-PE no âmbito do termo de cooperação (devolutiva do Colo de Mãe) |
| Retenção | Registros clínicos: prazo do prontuário. Pedidos sem cadastro: 2 anos após resolvidos (`RETENCAO_PEDIDOS_DIAS`). Auditoria: 5 anos (`RETENCAO_AUDITORIA_DIAS`). Gravações de teleconsulta: 30 dias no servidor |

## 3. Medidas de segurança já implementadas
- Login individual; senhas com scrypt; mínimo de 8 caracteres; bloqueio por tentativas por endereço e por conta.
- Segundo fator (código do celular, TOTP) — pode ser exigido de toda a equipe; login gov.br opcional.
- Acesso por perfil e por escopo (unidade, microárea, município); pedidos sigilosos visíveis só à unidade.
- Registro de cada acesso a dados de paciente (auditoria) e tela "Acessos (LGPD)".
- HTTPS (HSTS), política de conteúdo (CSP) e proteção contra enquadramento.
- Segredos das integrações cifrados (AES-256-GCM); cópias de segurança cifradas e copiadas para fora do servidor.
- Dados guardados no aparelho só em cache cifrado, apagado ao sair; vídeo de ponta a ponta (WebRTC).
- Direitos da titular no Portal: baixar os próprios dados e pedir correção, informação ou exclusão.

## 4. Riscos e tratamento
| Risco | Probabilidade | Impacto | Medida |
|---|---|---|---|
| Acesso indevido por senha vazada | média | alto | 2º fator obrigatório; bloqueio por tentativas; auditoria |
| Perda do servidor | baixa | alto | cópia diária cifrada fora do servidor; restauração testada [data do teste] |
| Exposição de vítima de violência | baixa | muito alto | pedido sigiloso sem aviso externo e sem ACS; acesso restrito |
| Compartilhamento sem base legal | média | alto | termo de cooperação com a SES-PE antes de enviar a devolutiva |
| Contas de teste esquecidas ativas | média | alto | `CONTAS_TESTE=0` e `MODO_DEMO=0` antes do uso real |

## 5. Conclusão
[Parecer do encarregado e da procuradoria. Data e assinaturas.]
