// Valida um documento FHIR gerado pelo app contra um servidor FHIR R4 e, se pedido, envia como transação.
// Uso: node test/validar-fhir.mjs [arquivo.json] [--enviar]   (FHIR_URL padrão: http://localhost:8090/fhir)
// Atenção: só use servidores públicos de teste com dados FICTÍCIOS.
import fs from 'node:fs';
import { paraTransacao, resumoResposta } from '../lib/fhir.js';
const BASE = (process.env.FHIR_URL || 'http://localhost:8090/fhir').replace(/\/+$/, '');
const arq = process.argv.find(a => a.endsWith('.json')) || new URL('./rac-exemplo.json', import.meta.url).pathname;
const doc = JSON.parse(fs.readFileSync(arq, 'utf8'));
const H = { 'Content-Type': 'application/fhir+json', Accept: 'application/fhir+json' };
let erros = 0;
for (const e of doc.entry) {
  const r = await fetch(`${BASE}/${e.resource.resourceType}/$validate`, { method: 'POST', headers: H, body: JSON.stringify(e.resource) });
  const o = await r.json().catch(() => ({}));
  const iss = (o.issue || []).filter(i => i.severity === 'error' || i.severity === 'fatal');
  erros += iss.length;
  console.log(e.resource.resourceType.padEnd(13), iss.length ? 'ERROS: ' + iss.map(i => i.diagnostics).join(' | ') : 'ok');
}
if (process.argv.includes('--enviar')) {
  const r = await fetch(BASE, { method: 'POST', headers: H, body: JSON.stringify(paraTransacao(doc)) });
  const o = await r.json().catch(() => ({}));
  console.log('Transação', r.status, r.ok ? resumoResposta(o).map(x => x.recurso).join(', ') : JSON.stringify(o.issue));
}
process.exit(erros ? 1 : 0);
