// Gera lib/ledi-esquemas.json a partir dos arquivos .thrift oficiais do e-SUS APS
// (repositório laboratoriobridge/esusaps-integracao, pastas thrift/layout-ras/thrift e
// thrift/layout-camada-transport/thrift).
// Uso: node tools/gerar-esquemas-ledi.mjs <pasta-com-os-.thrift> [<outra-pasta> ...] [--commit <hash>]
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const iCommit = args.indexOf('--commit');
const commit = iCommit >= 0 ? args.splice(iCommit, 2)[1] : null;
const pastas = args;
if (!pastas.length) { console.error('Informe as pastas com os arquivos .thrift'); process.exit(1); }

const PRIM = new Set(['bool', 'byte', 'i16', 'i32', 'i64', 'double', 'string', 'binary']);
const esquemas = {}; const enums = new Set(); const arquivos = [];

function semComentarios(txt) { return txt.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/#.*$/gm, ''); }
function tipo(t) {
  t = t.trim();
  const l = t.match(/^(list|set)\s*<(.+)>$/);
  if (l) return { tipo: 'list', item: tipo(l[2]) };
  if (/^map\s*</.test(t)) throw new Error('map não suportado: ' + t);
  const nome = t.includes('.') ? t.split('.').pop() : t;
  if (PRIM.has(nome)) return { tipo: nome };
  return { tipo: 'struct', struct: nome }; // enums são resolvidos depois
}

for (const pasta of pastas) {
  for (const f of fs.readdirSync(pasta).filter(x => x.endsWith('.thrift')).sort()) {
    arquivos.push(f);
    const txt = semComentarios(fs.readFileSync(path.join(pasta, f), 'utf8'));
    for (const m of txt.matchAll(/\benum\s+(\w+)\s*\{/g)) enums.add(m[1]);
    for (const m of txt.matchAll(/\bstruct\s+(\w+)\s*\{([\s\S]*?)\}/g)) {
      const campos = [];
      for (const c of m[2].matchAll(/(-?\d+)\s*:\s*(required|optional)?\s*((?:list|set)\s*<[^>]+>|[\w.]+)\s+(\w+)/g)) {
        campos.push({ id: Number(c[1]), nome: c[4], obrigatorio: c[2] === 'required', ...tipo(c[3]) });
      }
      esquemas[m[1]] = campos;
    }
  }
}
// Enums são i32 no protocolo binário
function resolver(c) { if (c.tipo === 'struct' && enums.has(c.struct)) { delete c.struct; c.tipo = 'i32'; } if (c.item) resolver(c.item); }
for (const cs of Object.values(esquemas)) cs.forEach(resolver);
for (const [n, cs] of Object.entries(esquemas)) for (const c of cs) {
  const s = c.struct || (c.item && c.item.struct);
  if (s && !esquemas[s]) throw new Error(`Struct ${s} usada em ${n}.${c.nome} não encontrada`);
}
const saida = { _origem: 'github.com/laboratoriobridge/esusaps-integracao' + (commit ? ' @ ' + commit : ''), _arquivos: arquivos, esquemas };
const destino = new URL('../lib/ledi-esquemas.json', import.meta.url);
fs.writeFileSync(destino, JSON.stringify(saida, null, 1));
console.log(`${Object.keys(esquemas).length} structs gravadas em lib/ledi-esquemas.json`);
