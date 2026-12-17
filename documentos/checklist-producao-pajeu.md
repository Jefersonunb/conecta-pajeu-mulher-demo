# Checklist para o uso real no Pajeú (v1.18)

O Conecta só deve receber dados de pessoas reais depois de cumprir todos os itens abaixo. Cada item tem um
responsável e uma data. Os que dependem de terceiros estão marcados.

## Antes de ligar
- [ ] Dono institucional definido por ato da Secretaria Municipal de Saúde ou do consórcio (quem responde pelo sistema).
- [ ] Hospedagem pública com HTTPS e domínio .gov.br (ver `hospedagem-oficial.md`). O computador da coordenação serve só para testes.
- [ ] No `.env`: `MODO_DEMO=0` e `CONTAS_TESTE=0`.
- [ ] No `.env`: `CHAVE_SEGREDOS`, `CHAVE_DADOS` e `CHAVE_BACKUP`, cada uma com 16 ou mais caracteres aleatórios. As três guardadas também fora do computador, num cofre de senhas da Secretaria.
- [ ] `COPIA_EXTERNA` apontando para uma pasta fora do Docker, de preferência em outro disco. Teste de restauração feito e anotado no RIPD.
- [ ] Encarregado de dados (DPO) nomeado. RIPD revisado pela procuradoria e assinado.
- [ ] Teste de invasão feito por terceiros, sem falha grave em aberto. Depende de contratação.

## Cuidado clínico
- [ ] Todos os protocolos validados em Gestão > Protocolos pela responsável clínica de saúde da mulher, com nome e registro profissional.
- [ ] Folhetos do Saiba mais revisados pela coordenação (Gestão > Conteúdos). Os de direitos (aborto legal, laqueadura, violência digital e política) também passam pela assessoria jurídica.
- [ ] Equipes treinadas em encaminhamento à especializada, plano de segurança e motivo de acesso.

## Integrações (dependem de terceiros)
- [ ] Credencial do login gov.br (pedido feito por gestor público com conta prata ou ouro).
- [ ] Credenciamento e homologação na RNDS (ver `roteiro-rnds.md`).
- [ ] Credencial de integração do PEC de cada município.
- [ ] WhatsApp Business oficial ou SMS contratado pela Secretaria.

## Território
- [ ] Unidades das outras 15 cidades do Pajeú importadas do CNES (Gestão > Unidades > Importar planilha do CNES), com INE e telefone conferidos.
- [ ] Serviços da rede de proteção marcados "a confirmar" checados com as prefeituras (Rede de proteção > Rede de serviços).
