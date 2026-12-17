// Filtra o arquivo nacional de estabelecimentos do CNES (tbEstabelecimentoAAAAMM.csv, da "Base de dados do CNES"
// no portal do DATASUS) e grava só os estabelecimentos públicos dos 17 municípios do Pajeú no modelo do Conecta.
// O arquivo nacional tem centenas de MB; o resultado tem poucos KB e é importado em Gestão > Unidades.
//   node tools/importar-cnes.mjs <tbEstabelecimento.csv> [saida.csv]
import fs from 'node:fs';
import readline from 'node:readline';
import { leitorCnes, MUNICIPIOS } from '../lib/estabelecimentos.js';

const [entrada, saida = 'unidades-pajeu-cnes.csv'] = process.argv.slice(2);
if (!entrada) { console.error('Uso: node tools/importar-cnes.mjs <tbEstabelecimento.csv> [saida.csv]'); process.exit(2); }
// A base do CNES vem em Latin-1; um arquivo já em UTF-8 também é aceito.
const amostra = fs.readFileSync(entrada).subarray(0, 65536);
const latin1 = amostra.toString('utf8').includes('\uFFFD');
const rl = readline.createInterface({ input: fs.createReadStream(entrada, { encoding: latin1 ? 'latin1' : 'utf8' }), crlfDelay: Infinity });
let leitor = null, total = 0; const achados = [], ignorados = {};
for await (const linha of rl) {
  if (!leitor) { leitor = leitorCnes(linha, { municipios: MUNICIPIOS }); if (!leitor) { console.error('Cabeçalho sem as colunas CO_CNES e CO_MUNICIPIO_GESTOR (ou cnes e ibge).'); process.exit(1); } continue; }
  total++; const r = leitor.linha(linha); if (!r) continue;
  if (r.e) achados.push(r.e); else ignorados[r.ignorado] = (ignorados[r.ignorado] || 0) + 1;
}
const cel = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const linhas = ['cnes;nome;tipo;ibge;endereco;bairro;cep;telefone;latitude;longitude;horario;servicos'];
for (const e of achados) linhas.push([e.cnes, e.nome, e.tipo, e.ibge, e.endereco, e.bairro, e.cep, e.telefones.join('|'), e.coords ? e.coords[0] : '', e.coords ? e.coords[1] : '', e.horario || '', e.servicos.join('|')].map(cel).join(';'));
fs.writeFileSync(saida, '\uFEFF' + linhas.join('\n') + '\n');
const porMun = {}; for (const e of achados) porMun[MUNICIPIOS[e.ibge].nome] = (porMun[MUNICIPIOS[e.ibge].nome] || 0) + 1;
console.log(`Linhas lidas: ${total}. Estabelecimentos públicos do Pajeú: ${achados.length} → ${saida}`);
for (const [m, n] of Object.entries(porMun).sort()) console.log(`  ${m}: ${n}`);
console.log('Ignorados (fora do Pajeú, privados, tipo que não entra no Portal...):', JSON.stringify(ignorados));
console.log('Agora importe o arquivo em Gestão > Unidades > Importar planilha do CNES.');
