# Arquitetura de dados e troca de banco (v1.18)

## Decisão para o piloto do Pajeú
O Conecta usa **SQLite** (um arquivo, `conecta.db`, no volume de dados). Para os 17 municípios do Pajeú isso basta:
um único processo atende a região, não há outro serviço para manter, e a cópia cifrada sai a cada 6 horas para fora
do Docker. A troca por PostgreSQL fica para quando houver mais de um servidor do app ou adesão de outras regiões.

## Como o código está preparado
- Todo o acesso ao banco passa por `app/lib/banco.js` (`abrirBanco`, `transacao`). O resto do código usa só
  `exec`, `prepare` e `run`/`get`/`all`, com SQL padrão.
- Os documentos clínicos ficam na tabela `docs` (coleção, id, corpo em JSON). O servidor os mantém em memória para
  leitura rápida; a escrita vai sempre ao banco primeiro. Num banco em rede, essa memória vira um cache por processo,
  invalidado pela própria tabela `docs` (coluna `atualizado`) e pela tabela `removidos`.
- Registros sensíveis vão cifrados no corpo (`CHAVE_DADOS`), o que funciona igual em qualquer banco.

## Inventário das tabelas
| Módulo | Tabelas |
|---|---|
| `server.js` | `docs`, `removidos`, `auditoria`, `auditoria_trilha`, `unidades`, `pec_municipios`, `parametros`, `convites`, `push_assinaturas`, `conteudos`, `anexos`, `educativas_enviadas` |
| `lib/auth.js` | `usuarios`, `sessoes` |
| `lib/agenda.js` | `vagas`, `agendamentos` |
| `lib/telessaude.js` | `salas`, `gravacoes`, `ligacoes`, `wa_contatos`, `cofres` |
| `lib/rede.js` | `rede_servicos`, `rede_encaminhamentos`, `rede_comunicacoes`, `part_consultas`, `part_votos`, `part_manifestacoes`, `part_agenda` |
| `lib/rnds.js` | `rnds_envios` |
| `lib/feriados.js` | `feriados` |
| `lib/estabelecimentos.js` | `estabelecimentos_importados` |

## O que muda no SQL ao passar para PostgreSQL
| SQLite (hoje) | PostgreSQL |
|---|---|
| `INTEGER PRIMARY KEY AUTOINCREMENT` | `BIGINT GENERATED ALWAYS AS IDENTITY` |
| `INSERT ... ON CONFLICT(col) DO UPDATE SET ... = excluded....` | igual |
| `PRAGMA journal_mode`, `busy_timeout` | não se aplica (sai de `banco.js`) |
| Gatilhos `BEFORE UPDATE/DELETE ... RAISE(ABORT)` da trilha | função `plpgsql` com `RAISE EXCEPTION` e `REVOKE UPDATE, DELETE` do usuário do app |
| `VACUUM INTO` (cópia de segurança) | `pg_dump` cifrado com a mesma `CHAVE_BACKUP` |
| `node:sqlite` síncrono | cliente assíncrono: as funções que gravam passam a usar `await` |

O último item é o maior trabalho: hoje as gravações são síncronas. A troca deve ser feita módulo a módulo, com os
testes automáticos (`npm test`) rodando contra os dois bancos.
