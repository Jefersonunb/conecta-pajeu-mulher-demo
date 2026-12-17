// Território do Conecta: municípios, contatos e estabelecimentos públicos de saúde.
// Desde a v1.18 o cadastro é DADO, não código: a base inicial fica em lib/territorio/pajeu.json (os 17 municípios do
// Pajeú, com as unidades de Tabira e Solidão conferidas no CNES) e a coordenação amplia o cadastro importando uma
// planilha do CNES em Gestão > Unidades (ou, para o arquivo nacional inteiro, com tools/importar-cnes.mjs).
// O que vem da importação fica no banco (tabela estabelecimentos_importados) e completa a base: um campo vazio na
// planilha nunca apaga o que a base já tem (horário, serviços e equipes conferidos à mão continuam).
import BASE from './territorio/pajeu.json' with { type: 'json' };

export const TIPOS_ESTABELECIMENTO = BASE.tipos;
export const ORDEM_TIPOS = BASE.ordemTipos;
export const FONTE_ESTABELECIMENTOS = BASE.fonte;
export const MUNICIPIOS = BASE.municipios;
export const ESTABELECIMENTOS = BASE.estabelecimentos.map(e => ({ ...e, municipio: MUNICIPIOS[e.ibge].nome }));
export const estabelecimentoPorCnes = cnes => ESTABELECIMENTOS.find(e => e.cnes === cnes) || null;

/* ---------- Leitura de planilhas do CNES ---------- */
// Aceita o arquivo tbEstabelecimento da base de dados do CNES (separado por ";", códigos CO_*/NO_*/NU_*/TP_*) e o
// modelo simples do Conecta (cnes;nome;tipo;ibge;endereco;bairro;cep;telefone;latitude;longitude;horario;servicos).
const COLUNAS = {
  cnes: ['co_cnes', 'cnes'],
  nome: ['no_fantasia', 'nome', 'nome_fantasia', 'estabelecimento'],
  razao: ['no_razao_social', 'razao_social'],
  logradouro: ['no_logradouro', 'endereco', 'logradouro'],
  numero: ['nu_endereco', 'numero'],
  complemento: ['no_complemento', 'complemento'],
  bairro: ['no_bairro', 'bairro'],
  cep: ['co_cep', 'cep'],
  telefone: ['nu_telefone', 'telefone', 'telefones'],
  municipio: ['co_municipio_gestor', 'co_ibge', 'ibge', 'municipio_ibge', 'codigo_municipio', 'co_municipio'],
  tipoCnes: ['tp_unidade', 'co_tipo_unidade', 'tipo_unidade'],
  tipo: ['tipo'],
  natureza: ['co_natureza_jur', 'natureza_juridica'],
  lat: ['nu_latitude', 'latitude', 'lat'],
  lon: ['nu_longitude', 'longitude', 'lon', 'lng'],
  horario: ['horario'],
  servicos: ['servicos']
};
// Tipo de unidade do CNES (TP_UNIDADE) → grupo do Conecta. Tipos fora desta lista (consultório isolado, farmácia,
// central de regulação, laboratório privado...) não entram no Portal.
export const TIPO_CNES = {
  '01': 'posto', '02': 'ubs', '04': 'especialidades', '05': 'hospital', '07': 'hospital', '15': 'mista', '20': 'mista',
  '21': 'mista', '36': 'especialidades', '39': 'especialidades', '62': 'hospital', '70': 'caps', '71': 'emulti', '73': 'mista', '74': 'academia'
};
const sem = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// Divide uma linha de CSV respeitando aspas ("a;b";c)
export function dividirLinha(linha, sep) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (q) { if (c === '"') { if (linha[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === sep) { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out.map(x => x.trim());
}
const titulo = s => s && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/(?<!^)\b(D[aeo]s?|E|Em|No|Na)\b/g, x => x.toLowerCase()).replace(/\b(Usf|Ubs|Esf|Caps|Ceo|Psf|Upa|Nasf|Emulti|Ii|Iii|Iv|Vi)\b/g, x => x.toUpperCase().replace('EMULTI', 'eMulti')) : s;
export function formatarTelefone(t) {
  const d = String(t || '').replace(/\D/g, '').replace(/^0+/, '');
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  return null;
}
// Cria o leitor a partir do cabeçalho; devolve null se o cabeçalho não tiver o CNES e o município.
export function leitorCnes(cabecalho, { municipios = MUNICIPIOS } = {}) {
  const sep = (cabecalho.match(/;/g) || []).length >= (cabecalho.match(/,/g) || []).length ? ';' : ',';
  const nomes = dividirLinha(cabecalho.replace(/^\uFEFF/, ''), sep).map(sem);
  const idx = {}; for (const [k, al] of Object.entries(COLUNAS)) idx[k] = nomes.findIndex(n => al.includes(n));
  if (idx.cnes < 0 || idx.municipio < 0) return null;
  const ibges = Object.keys(municipios);
  const acharIbge = v => { const d = String(v || '').replace(/\D/g, ''); return d.length === 7 ? (municipios[d] ? d : null) : d.length === 6 ? ibges.find(x => x.startsWith(d)) || null : null; };
  return {
    sep,
    // Devolve { e } (estabelecimento) ou { ignorado: motivo }
    linha(texto) {
      if (!texto.trim()) return null;
      const c = dividirLinha(texto, sep); const v = k => idx[k] >= 0 ? (c[idx[k]] || '').trim() : '';
      const cnes = v('cnes').replace(/\D/g, '').padStart(7, '0');
      if (!/^\d{7}$/.test(cnes) || cnes === '0000000') return { ignorado: 'semCnes' };
      const ibge = acharIbge(v('municipio'));
      if (!ibge) return { ignorado: 'foraDoTerritorio' };
      if (idx.natureza >= 0 && v('natureza') && !v('natureza').startsWith('1')) return { ignorado: 'privado' };
      const tipo = Object.hasOwn(TIPOS_ESTABELECIMENTO, v('tipo')) ? v('tipo') : TIPO_CNES[v('tipoCnes').replace(/\D/g, '').padStart(2, '0')];
      if (!tipo) return { ignorado: 'tipoNaoAtendido' };
      const nome = titulo(v('nome') || v('razao'));
      if (!nome) return { ignorado: 'semNome' };
      const num = v('numero'), end = titulo(v('logradouro'));
      const endereco = end && idx.numero < 0 ? end : end ? end + (num && !/^s\/?n$/i.test(num) ? ', ' + num : ', S/N') + (v('complemento') ? ', ' + titulo(v('complemento')) : '') : null;
      const cep = v('cep').replace(/\D/g, ''); const lat = Number(v('lat').replace(',', '.')), lon = Number(v('lon').replace(',', '.'));
      const tels = v('telefone').split(/[|/]/).map(formatarTelefone).filter(Boolean);
      return { e: {
        cnes, nome, tipo, ibge, endereco, bairro: titulo(v('bairro')) || null, cep: cep.length === 8 ? cep.slice(0, 5) + '-' + cep.slice(5) : null,
        telefones: tels, horario: v('horario') || null, servicos: v('servicos') ? v('servicos').split('|').map(s => s.trim()).filter(Boolean) : [],
        equipes: [], coords: Number.isFinite(lat) && Number.isFinite(lon) && lat && lon && Math.abs(lat) <= 34 && Math.abs(lon) <= 75 ? [lat, lon] : null
      } };
    }
  };
}
// Lê o texto inteiro de uma planilha (até alguns MB). Para o arquivo nacional, use tools/importar-cnes.mjs.
export function lerPlanilhaCnes(texto, opcoes) {
  const linhas = String(texto || '').split(/\r?\n/);
  const leitor = leitorCnes(linhas[0] || '', opcoes);
  if (!leitor) throw Object.assign(new Error('A planilha precisa ter as colunas do CNES e do código do município (IBGE). Use o modelo do Conecta ou o arquivo tbEstabelecimento do CNES.'), { status: 400 });
  const estabelecimentos = [], ignorados = {};
  for (const l of linhas.slice(1)) { const r = leitor.linha(l); if (!r) continue; if (r.e) estabelecimentos.push(r.e); else ignorados[r.ignorado] = (ignorados[r.ignorado] || 0) + 1; }
  return { estabelecimentos, ignorados };
}
export const MODELO_CSV = 'cnes;nome;tipo;ibge;endereco;bairro;cep;telefone;latitude;longitude;horario;servicos\n'
  + '2635631;ESF Centro 01;ubs;2614600;Rua Jojo Cordeiro, S/N;Centro;56780-000;(87) 3847-1287;-7.591;-37.539;Segunda a sexta, 7h às 12h e 14h às 17h;Saúde da Família|Vacinação|Pré-natal\n';

/* ---------- Território vivo (base + importações) ---------- */
const temValor = x => Array.isArray(x) ? x.length > 0 : x !== null && x !== undefined && x !== '';
export function criarTerritorio(db) {
  db.exec('CREATE TABLE IF NOT EXISTS estabelecimentos_importados (cnes TEXT PRIMARY KEY, corpo TEXT NOT NULL, importado_em INTEGER NOT NULL, por TEXT)');
  const stTodos = db.prepare('SELECT cnes, corpo, importado_em FROM estabelecimentos_importados');
  const stSet = db.prepare('INSERT INTO estabelecimentos_importados (cnes, corpo, importado_em, por) VALUES (?, ?, ?, ?) ON CONFLICT(cnes) DO UPDATE SET corpo = excluded.corpo, importado_em = excluded.importado_em, por = excluded.por');
  let cache = null;
  function todos() {
    if (cache) return cache;
    const mapa = new Map(ESTABELECIMENTOS.map(e => [e.cnes, { ...e, origem: 'base' }]));
    for (const r of stTodos.all()) {
      const imp = JSON.parse(r.corpo); const ant = mapa.get(r.cnes) || {};
      const junto = { ...ant }; for (const [k, v] of Object.entries(imp)) if (temValor(v) || !(k in junto)) junto[k] = v;
      junto.municipio = MUNICIPIOS[junto.ibge] ? MUNICIPIOS[junto.ibge].nome : junto.ibge; junto.origem = ant.origem ? 'base+cnes' : 'cnes'; junto.importadoEm = r.importado_em;
      mapa.set(r.cnes, junto);
    }
    return (cache = [...mapa.values()]);
  }
  return {
    todos,
    porCnes: cnes => todos().find(e => e.cnes === cnes) || null,
    importar(lista, por) {
      const agora = Date.now();
      for (const e of lista) stSet.run(e.cnes, JSON.stringify(e), agora, por || null);
      cache = null; return lista.length;
    },
    fonte() {
      const ult = stTodos.all().reduce((m, r) => Math.max(m, r.importado_em), 0);
      return ult ? FONTE_ESTABELECIMENTOS + '; ampliado com importação do CNES em ' + new Date(ult).toLocaleDateString('pt-BR', { timeZone: 'America/Recife' }) : FONTE_ESTABELECIMENTOS;
    },
    resumo() {
      const t = todos(); const por = {};
      for (const e of t) { const m = por[e.ibge] || (por[e.ibge] = { ibge: e.ibge, municipio: e.municipio, total: 0 }); m.total++; }
      return { municipios: Object.entries(MUNICIPIOS).map(([ibge, m]) => ({ ibge, municipio: m.nome, estabelecimentos: (por[ibge] || {}).total || 0 })), total: t.length, fonte: this.fonte() };
    }
  };
}
