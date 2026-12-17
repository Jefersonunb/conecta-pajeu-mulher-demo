// Ponto único de acesso ao banco (v1.18).
// Hoje o Conecta usa SQLite (node:sqlite, um arquivo em DATA_DIR): para os 17 municípios do Pajeú ele basta e não
// precisa de outro serviço. Todo o resto do código fala com o banco só pela interface que este módulo entrega
// (exec, prepare → run/get/all), com SQL padrão. Para trocar por PostgreSQL na escala estadual ou nacional, troca-se
// este módulo por um adaptador com a mesma interface; o inventário das tabelas e as diferenças de SQL estão em
// documentos/arquitetura-dados.md.
import { DatabaseSync } from 'node:sqlite';

export const MOTOR_BANCO = 'sqlite';
export function abrirBanco(arquivo) {
  const db = new DatabaseSync(arquivo);
  // WAL: leitura e escrita ao mesmo tempo; busy_timeout: espera até 5 s por um bloqueio em vez de falhar na hora
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  return db;
}
// Várias gravações que precisam acontecer juntas (ou nenhuma)
export function transacao(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { try { db.exec('ROLLBACK'); } catch { /* já desfeita */ } throw e; }
}
