// node:fs em memória (anexos, áudios, gravações da demonstração)
import { Buffer } from 'buffer';
import esquemasLedi from '../../app/lib/ledi-esquemas.json';
// Arquivos que o servidor lê do próprio código (vêm embutidos no pacote)
const EMBUTIDOS = { 'ledi-esquemas.json': JSON.stringify(esquemasLedi) };
const arquivos = new Map(); const pastas = new Set(['/']);
const norm = p => String(p).replace(/\/+/g, '/').replace(/\/$/, '') || '/';
const pai = p => norm(p).split('/').slice(0, -1).join('/') || '/';
const naoExiste = p => Object.assign(new Error('ENOENT: ' + p), { code: 'ENOENT' });
export function mkdirSync(p) { let a = norm(p); while (a && a !== '/') { pastas.add(a); a = pai(a); } }
export function existsSync(p) { p = norm(p); return arquivos.has(p) || pastas.has(p); }
export function writeFileSync(p, dados) { p = norm(p); mkdirSync(pai(p)); arquivos.set(p, { dados: Buffer.from(dados), mtimeMs: Date.now() }); }
export function appendFileSync(p, dados) { p = norm(p); const a = arquivos.get(p); writeFileSync(p, a ? Buffer.concat([a.dados, Buffer.from(dados)]) : dados); }
export function readFileSync(p, enc) { const nome = String(p && p.href || p).split('/').pop(); if (EMBUTIDOS[nome] == null && globalThis.__CPM_EMBUTIDOS && globalThis.__CPM_EMBUTIDOS[nome] != null) EMBUTIDOS[nome] = globalThis.__CPM_EMBUTIDOS[nome]; if (EMBUTIDOS[nome] != null && !arquivos.has(norm(p))) { const b = Buffer.from(EMBUTIDOS[nome]); const e = typeof enc === 'string' ? enc : enc && enc.encoding; return e ? b.toString(e) : b; } p = norm(p); const a = arquivos.get(p); if (!a) throw naoExiste(p); const e = typeof enc === 'string' ? enc : enc && enc.encoding; return e ? a.dados.toString(e) : a.dados; }
export function unlinkSync(p) { p = norm(p); if (!arquivos.delete(p)) throw naoExiste(p); }
export function readdirSync(p) { p = norm(p) + '/'; const out = new Set(); for (const k of [...arquivos.keys(), ...pastas]) if (k.startsWith(p)) out.add(k.slice(p.length).split('/')[0]); return [...out].filter(Boolean); }
export function statSync(p) { p = norm(p); const a = arquivos.get(p); if (a) return { size: a.dados.length, mtimeMs: a.mtimeMs, mtime: new Date(a.mtimeMs), isFile: () => true, isDirectory: () => false }; if (pastas.has(p)) return { size: 0, mtimeMs: 0, mtime: new Date(0), isFile: () => false, isDirectory: () => true }; throw naoExiste(p); }
export function stat(p, cb) { try { const s = statSync(p); setTimeout(() => cb(null, s), 0); } catch (e) { setTimeout(() => cb(e), 0); } }
export function rmSync(p) { p = norm(p); arquivos.delete(p); }
export function createReadStream(p) {
  const ouvintes = {};
  const st = { on(ev, f) { ouvintes[ev] = f; return st; }, pipe(res) { try { res.write(readFileSync(p)); res.end(); } catch (e) { if (ouvintes.error) ouvintes.error(e); else { try { res.writeHead(404); res.end(); } catch {} } } return res; } };
  return st;
}
export const promises = { readFile: async (p, e) => readFileSync(p, e), writeFile: async (p, d) => writeFileSync(p, d) };
export default { mkdirSync, existsSync, writeFileSync, appendFileSync, readFileSync, unlinkSync, readdirSync, statSync, stat, rmSync, createReadStream, promises };
