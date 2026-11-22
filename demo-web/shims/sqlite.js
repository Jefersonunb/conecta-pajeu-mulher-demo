// node:sqlite (DatabaseSync) sobre sql.js (SQLite em WebAssembly), em memória.
// O SQL do sql.js é iniciado antes (globalThis.__SQL); o conteúdo salvo vem em globalThis.__DB_BYTES.
const cache = new Map();
let banco = null;
const alterou = () => { if (globalThis.__demoAlterou) globalThis.__demoAlterou(); };
const ESCRITA = /^\s*(insert|update|delete|replace|create|drop|alter)\b/i;
function preparar(sql) {
  let st = cache.get(sql);
  if (!st) { st = banco.prepare(sql); cache.set(sql, st); }
  return st;
}
const norm = a => a.map(v => v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : typeof v === 'bigint' ? Number(v) : v);
class Statement {
  constructor(sql) { this.sql = sql; this.escreve = ESCRITA.test(sql); preparar(sql); }
  _exec(params, cb) {
    const st = preparar(this.sql);
    try {
      const p = params.length === 1 && params[0] && typeof params[0] === 'object' && !(params[0] instanceof Uint8Array) ? params[0] : norm(params);
      st.bind(p);
      return cb(st);
    } finally { st.reset(); }
  }
  run(...params) {
    this._exec(params, st => { while (st.step()) {} });
    const changes = banco.getRowsModified();
    const r = banco.exec('SELECT last_insert_rowid() AS id');
    if (this.escreve) alterou();
    return { changes, lastInsertRowid: r.length ? r[0].values[0][0] : 0 };
  }
  get(...params) { return this._exec(params, st => st.step() ? st.getAsObject() : undefined); }
  all(...params) { return this._exec(params, st => { const out = []; while (st.step()) out.push(st.getAsObject()); return out; }); }
  *iterate(...params) { yield* this.all(...params); }
}
export class DatabaseSync {
  constructor() {
    const SQL = globalThis.__SQL;
    banco = new SQL.Database(globalThis.__DB_BYTES || undefined);
    globalThis.__demoBanco = { exportar() { for (const st of cache.values()) { try { st.free(); } catch {} } cache.clear(); return banco.export(); } };
  }
  exec(sql) {
    if (/VACUUM\s+INTO/i.test(sql)) return; // cópia de segurança não se aplica à demonstração
    banco.exec(sql.replace(/PRAGMA\s+journal_mode\s*=\s*WAL\s*;/i, ''));
    if (ESCRITA.test(sql) || /\b(insert|update|delete)\b/i.test(sql)) alterou();
  }
  prepare(sql) { return new Statement(sql); }
  close() {}
}
export default { DatabaseSync };
