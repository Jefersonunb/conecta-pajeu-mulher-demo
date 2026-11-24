# Plano de resposta a incidentes de segurança — rascunho

> Referências: LGPD, art. 48; Regulamento de Comunicação de Incidente de Segurança da ANPD (Resolução CD/ANPD nº 15/2024). Confirmar prazos e formulários vigentes no site da ANPD.

## Quem faz o quê
| Papel | Pessoa | Contato |
|---|---|---|
| Coordenação do incidente | [TI da secretaria] | [ ] |
| Encarregado(a) de dados | [ ] | [ ] |
| Gestor(a) que decide | Secretário(a) de Saúde | [ ] |
| Apoio jurídico | Procuradoria do município | [ ] |

## Exemplos de incidente
Senha de profissional usada por outra pessoa; computador ou celular com o sistema aberto perdido; cópia de segurança ou banco de dados exposto; acesso de alguém a dados fora do seu escopo; servidor invadido ou fora do ar por muito tempo.

## Passos
1. **Conter (primeira hora):** desativar a conta envolvida em Gestão > Usuários (isso derruba as sessões e o canal ao vivo); trocar senhas e, se preciso, a `CHAVE_SEGREDOS` e as senhas das integrações; tirar o servidor da internet se houver invasão (`parar-internet.cmd`).
2. **Avaliar (até 24 h):** usar Gestão > Registros e Acessos (LGPD) para saber quem acessou o quê e quando; listar as titulares afetadas e o tipo de dado (dados de saúde são sensíveis).
3. **Comunicar:** se houver risco ou dano relevante às titulares, comunicar a ANPD e as titulares no prazo do regulamento (3 dias úteis a partir do conhecimento, conforme a Resolução CD/ANPD nº 15/2024). Avisar as titulares pelo Portal e por telefone, em linguagem simples, dizendo o que aconteceu, o que foi feito e o que elas podem fazer.
4. **Recuperar:** restaurar a partir da cópia cifrada (`node tools/restaurar-backup.mjs`) quando houver perda; conferir a integridade.
5. **Registrar e aprender:** guardar o registro do incidente (mesmo os não comunicados) por pelo menos 5 anos, com causas e medidas adotadas.
