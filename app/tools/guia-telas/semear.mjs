// Dados fictícios para as imagens do Guia de navegação. Uso: node semear.mjs http://localhost:18081 (servidor com CONTAS_TESTE=1 e DATA_DIR vazio)
import { cnsTeste } from '../../test/util.mjs';
const base = process.argv[2];
let ck = '';
const req = async (m, p, b) => { const r = await fetch(base + p, { method: m, headers: { 'X-Cliente': 'cap', ...(b ? { 'Content-Type': 'application/json' } : {}), ...(ck ? { Cookie: ck } : {}) }, body: b ? JSON.stringify(b) : undefined }); const sc = r.headers.get('set-cookie'); if (sc) ck = sc.split(';')[0]; const j = await r.json().catch(() => null); if (r.status >= 400) console.log('ERRO', m, p, r.status, JSON.stringify(j).slice(0, 200)); return j; };
await req('POST', '/api/entrar', { login: 'demo@conecta-pajeu.exemplo', senha: 'demo-servico' });
const un = 'un2635631';
console.log('unidade', un);
const nomes = ['Maria das Dores Silva', 'Josefa Alves de Lima', 'Ana Cláudia Ferreira', 'Rita de Cássia Souza', 'Francisca Pereira Nunes', 'Luzia Gomes Bezerra', 'Cícera Maria dos Santos', 'Antônia Rodrigues Leite'];
const D = 864e5;
for (let i = 0; i < nomes.length; i++) {
  const g = i < 3 ? { gestante: { dum: Date.now() - (12 + i * 7) * 7 * D, risco: ['alto', 'medio', 'habitual'][i], motivo: i === 0 ? 'Hipertensão' : '' } } : {};
  await req('PUT', '/api/doc/pacientes/p-g' + i, { nome: nomes[i], nasc: (1980 + i * 3) + '-0' + (1 + i % 8) + '-15', cns: cnsTeste(500 + i), un, tel: '(87) 99999-10' + i + '0', microarea: '0' + (1 + i % 3), racaCor: ['parda', 'preta', 'branca', 'parda'][i % 4], lgpd: true, ...g });
}
await req('PUT', '/api/doc/pedidos/r-g1', { pac: 'p-g0', linha: 'pn', motivo: '24 semanas, PA 150/96 em duas medidas. Cefaleia.', risco: 'alto', vuln: [], consent: true, status: 'fila' });
await req('PUT', '/api/doc/pedidos/r-g2', { pac: 'p-g3', linha: 'mama', motivo: 'Nódulo palpável na mama direita, 2 cm.', risco: 'medio', vuln: [], consent: true, status: 'fila' });
await req('PUT', '/api/doc/cuidados/c-g1', { pac: 'p-g0', tipo: 'consulta_prenatal', data: new Date(Date.now() - 3 * D).toISOString().slice(0, 10), valor: { pa: '150/96', peso: '68', altura: '160' } });
await req('PUT', '/api/doc/cuidados/c-g2', { pac: 'p-g1', tipo: 'consulta_prenatal', data: new Date(Date.now() - 10 * D).toISOString().slice(0, 10), valor: { pa: '110/70' } });
await req('PUT', '/api/doc/cuidados/c-g3', { pac: 'p-g3', tipo: 'encaminhamento_esp', data: new Date(Date.now() - 8 * D).toISOString().slice(0, 10), valor: { motivo: 'mama', etapa: 'agendado', agendadoPara: new Date(Date.now() + 6 * D).toISOString().slice(0, 10), local: 'Carreta da Mulher' } });
const pub = await req('GET', '/api/publico');
for (const [nome, ass] of [['Rosa Maria Lima', 'preventivo'], ['Joana Batista', 'prenatal'], ['Cleide Santos', 'planejamento']]) await req('POST', '/api/publico/solicitacao', { un, nome, tel: '(87) 98888-77' + nome.length, assunto: ass, obs: '', lgpd: true });
console.log('ok', pub && pub.unidades && pub.unidades.length);
