#!/usr/bin/env python3
"""Monta os dados públicos da Sala de Situação Territorial do Pajeú.

Uso:  python3 montar.py --origem PASTA_COM_AS_EXTRACOES [--saida ../../app/public/territorio]

A pasta de origem traz as extrações já feitas (nada aqui acessa banco de dados):
  parteA.json      municípios, fontes, indicadores municipais e médias de PE e do Brasil
  parteC.json      equipamentos públicos (escolas, saúde, CRAS/CREAS, bibliotecas, ensino superior)
  parteD.json      limites dos municípios (IBGE, SIRGAS 2000)
  parteE.json.gz   setores censitários e bairros do Censo 2022, regiões de saúde, denominadores
  matriz.json      eixos e fatores da matriz de cartografia social
  agora_estruturado.json, plano_pajeu.json, plano_solidao.json  diagnóstico, cartografia social
                   e plano popular de Tabira e Solidão (Fiocruz Brasília, plataforma Ágora)
  sidra/*.json     consultas à API do SIDRA/IBGE (municípios, PE e Brasil)
O conteúdo levantado à mão (estudos, contexto, linha do tempo) fica em curadoria.json, ao lado deste script.
"""
import argparse, collections, difflib, gzip, json, math, os, re, unicodedata
from datetime import date

AQUI = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument('--origem', required=True)
ap.add_argument('--saida', default=os.path.join(AQUI, '..', '..', 'app', 'public', 'territorio'))
args = ap.parse_args()
O = lambda *p: os.path.join(args.origem, *p)
ler = lambda p: json.load(gzip.open(p) if p.endswith('.gz') else open(p, encoding='utf-8'))

TABIRA, SOLIDAO = 2614600, 2614402
DESTAQUES = [TABIRA, SOLIDAO]

def norm(s):
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', unicodedata.normalize('NFKD', (s or '').lower()).encode('ascii', 'ignore').decode())).strip()

def slugify(s):
    return norm(s).replace(' ', '-')

# ---------------------------------------------------------------- geometria
def parse_wkt(w):
    w = w.split(';', 1)[-1].strip()
    if w.startswith('POINT'):
        x, y = re.findall(r'-?\d+\.?\d*', w)[:2]
        return float(x), float(y)
    polys = []
    for poly in re.findall(r'\(\(([^()]*(?:\([^()]*\)[^()]*)*)\)\)', w.replace('MULTIPOLYGON', '').strip()[1:-1] if w.startswith('MULTIPOLYGON') else w):
        anel_ext = poly.split('),')[0] if '),' in poly else poly
        pts = [tuple(map(float, p.split())) for p in anel_ext.replace('(', '').replace(')', '').split(',') if p.strip()]
        polys.append(pts)
    if not polys:  # fallback
        for anel in re.findall(r'\(([^()]+)\)', w):
            polys.append([tuple(map(float, p.split())) for p in anel.split(',') if p.strip()])
    return polys

def dp(pts, tol):
    if len(pts) < 4: return pts
    a, b = pts[0], pts[-1]
    dmax, idx = 0, 0
    ax, ay = a; bx, by = b; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy) or 1e-12
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        d = abs(dy * px - dx * py + bx * ay - by * ax) / L if (dx or dy) else math.hypot(px - ax, py - ay)
        if d > dmax: dmax, idx = d, i
    if dmax > tol:
        return dp(pts[:idx + 1], tol)[:-1] + dp(pts[idx:], tol)
    return [a, b]

def simplificar(polys, tol, casas):
    out = []
    for anel in polys:
        s = dp(anel, tol)
        if len(s) >= 4:
            out.append([[round(x, casas), round(y, casas)] for x, y in s])
    if not out and polys:
        anel = max(polys, key=len)
        out.append([[round(x, casas), round(y, casas)] for x, y in anel])
    return out

def area_centroide(polys):
    A = cx = cy = 0
    for anel in polys:
        for (x1, y1), (x2, y2) in zip(anel, anel[1:]):
            c = x1 * y2 - x2 * y1; A += c; cx += (x1 + x2) * c; cy += (y1 + y2) * c
    if abs(A) < 1e-12:
        xs = [p[0] for a in polys for p in a]; ys = [p[1] for a in polys for p in a]
        return [round(sum(xs) / len(xs), 4), round(sum(ys) / len(ys), 4)]
    return [round(cx / (3 * A), 4), round(cy / (3 * A), 4)]

# ---------------------------------------------------------------- origem
A = ler(O('parteA.json'))
C = ler(O('parteC.json'))
D = ler(O('parteD.json'))
E = ler(O('parteE.json.gz'))
MZ = ler(O('matriz.json'))
AG = ler(O('agora_estruturado.json'))
PLANO = {TABIRA: ler(O('plano_pajeu.json')), SOLIDAO: ler(O('plano_solidao.json'))}
CUR = ler(os.path.join(AQUI, 'curadoria.json'))

geo_pk_para_cod = {int(k): int(v['codigo']) for k, v in A['municipios'].items()}
regiao = {r['municipio_codigo_ibge']: r for r in E['censo.municipioregiaosaude']}
pop_total = {d['municipio_codigo_ibge']: d['valor'] for d in E['censo.denominadormunicipal'] if d['tipo'] == 'pop_total'}

# ---------------------------------------------------------------- SIDRA
def sidra(nome, nivel=''):
    p = O('sidra', nome + nivel + '.json')
    if not os.path.exists(p): return []
    d = ler(p)
    return d[1:] if d and isinstance(d, list) else []

def sv(r):
    if r.get('V') == '-': return 0.0  # no SIDRA, '-' é zero absoluto
    try: return float(r['V'])
    except (TypeError, ValueError): return None

def chave_local(r):
    return int(r['D1C']) if r['NC'] == '6' else ('PE' if r['NC'] == '3' else 'BR')

S = collections.defaultdict(dict)   # S[slug][local] = valor
def pega(nome, slug, filtro, ano_campo=None):
    for nivel in ('', '_n3_26', '_n1_all'):
        for r in sidra(nome, nivel):
            if filtro(r):
                v = sv(r)
                if v is not None: S[slug][chave_local(r)] = v

pega('pop22', 'sidra_pop_2022', lambda r: r['D2C'] == '93')
pega('pop22', 'sidra_area_km2', lambda r: r['D2C'] == '6318')
pega('estim', 'sidra_pop_estimada_2025', lambda r: r['D3C'] == '2025')
pega('sexo', 'sidra_mulheres', lambda r: r.get('D4C') == '5')
pega('quilombola', 'sidra_quilombolas', lambda r: r['D2C'] == '4709')
pega('indig', 'sidra_indigenas', lambda r: r['D2C'] == '350' and all(r.get(k, 'Total') == 'Total' for k in ('D4N', 'D5N')))
pega('idade', 'sidra_idade_mediana', lambda r: r['D2C'] == '10613')
pega('idade', 'sidra_indice_envelhecimento', lambda r: r['D2C'] == '10612')
pega('idade', 'sidra_razao_sexo', lambda r: r['D2C'] == '8845')
pega('alfab', 'sidra_alfabetizacao_15', lambda r: all(r.get(k) in (None, 'Total') for k in ('D4N', 'D5N', 'D6N')))
for cod, slug in (('513', 'sidra_vab_agro'), ('517', 'sidra_vab_industria'), ('6575', 'sidra_vab_servicos'), ('525', 'sidra_vab_adm')):
    pega('vab', slug, lambda r, c=cod: r['D2C'] == c)
for cod, slug in (('2670', 'sidra_rebanho_bovino'), ('2681', 'sidra_rebanho_caprino'), ('2677', 'sidra_rebanho_ovino')):
    pega('rebanho', slug, lambda r, c=cod: r.get('D4C') == c)
pega('nascidos', 'sidra_nascidos_vivos', lambda r: True)
for loc in list(S['sidra_vab_agro']):
    tot = sum(S[s].get(loc) or 0 for s in ('sidra_vab_agro', 'sidra_vab_industria', 'sidra_vab_servicos', 'sidra_vab_adm'))
    if tot: S['sidra_pct_vab_agro'][loc] = 100 * S['sidra_vab_agro'][loc] / tot
for loc, p in S['sidra_pop_2022'].items():
    a = S['sidra_area_km2'].get(loc)
    if a: S['sidra_densidade'][loc] = p / a
    q = S['sidra_quilombolas'].get(loc)
    if q is not None and p: S['sidra_pct_quilombola'][loc] = 100 * q / p

# ---------------------------------------------------------------- indicadores
TEMAS = [
    ('indices', 'Índices de referência'), ('populacao', 'População e domicílios'),
    ('infraestrutura', 'Infraestrutura e serviços'), ('educacao', 'Educação'), ('saude', 'Saúde'),
    ('saude_rede', 'Saúde: rede e recursos'), ('saude_atencao', 'Saúde: atenção e produção'),
    ('seguranca', 'Violência e vigilância epidemiológica'), ('economia', 'Economia e produção'), ('clima', 'Clima e ambiente')]
TEMA_DE = {}
for t, slugs in {
    'indices': ['ips', 'idsc', 'ibp', 'idh', 'gini', 'ivs'],
    'populacao': ['censo22_populacao', 'censo22_domicilios', 'censo22_pct_urbano', 'censo22_renda_domiciliar', 'censo22_renda_percapita',
                  'censo22_pct_alfabetizados', 'censo22_pct_mulheres', 'censo22_pct_pretos_pardos', 'censo22_pct_indigena',
                  'censo22_pct_deficiencia', 'censo22_pct_extrema_pobreza', 'censo22_pct_pobreza', 'censo2010_populacao',
                  'sidra_pop_2022', 'sidra_pop_estimada_2025', 'sidra_mulheres', 'sidra_area_km2', 'sidra_densidade', 'sidra_idade_mediana',
                  'sidra_indice_envelhecimento', 'sidra_razao_sexo', 'sidra_quilombolas', 'sidra_pct_quilombola', 'sidra_indigenas',
                  'sidra_alfabetizacao_15'],
    'infraestrutura': ['censo22_pct_esgoto_adequado', 'censo22_pct_agua_rede', 'censo22_pct_lixo_coletado', 'censo22_pct_internet',
                       'entorno22_pct_sem_iluminacao_publica', 'entorno22_pct_sem_calcada', 'entorno22_pct_sem_arborizacao'],
    'educacao': ['ideb'],
    'saude_rede': ['cnes_estab_por_mil', 'cnes_leitos_por_mil', 'cnes_leitos_sus_por_mil', 'cnes_medicos_por_mil', 'cnes_enfermeiros_por_mil', 'cnes_dentistas_por_mil'],
    'saude_atencao': ['sih_internacoes_sus_por_mil', 'sih_letalidade_hospitalar', 'sia_mamografias_por_100', 'sia_citopatologicos_por_100'],
    'saude': ['sim_taxa_mortalidade_geral', 'sim_taxa_mortalidade_infantil', 'sinasc_taxa_natalidade', 'sinasc_pct_baixo_peso', 'cobertura_esf', 'sidra_nascidos_vivos'],
    'seguranca': ['taxa_homicidios'],
    'economia': ['pib_municipal', 'pib_percapita', 'sidra_pct_vab_agro', 'sidra_rebanho_caprino', 'sidra_rebanho_ovino', 'sidra_rebanho_bovino'],
    'clima': ['queimadas25_focos_calor', 'cemaden_pontos_risco'],
}.items():
    for s in slugs: TEMA_DE[s] = t

CURTO = {"ips": "IPS", "idsc": "IDSC-BR", "ibp": "IBP", "idh": "IDHM", "gini": "Gini", "ivs": "IVS", "censo22_populacao": "População (amostra 2022)",
         "censo22_domicilios": "Domicílios (amostra 2022)", "censo22_pct_urbano": "% Urbano", "censo22_renda_domiciliar": "Renda domiciliar",
         "censo22_renda_percapita": "Renda per capita", "censo22_pct_esgoto_adequado": "% Esgoto adequado", "censo22_pct_agua_rede": "% Água de rede",
         "censo22_pct_lixo_coletado": "% Lixo coletado", "censo22_pct_internet": "% Internet", "censo22_pct_deficiencia": "% Com deficiência",
         "censo22_pct_mulheres": "% Mulheres", "censo22_pct_pretos_pardos": "% Pretos e pardos", "censo22_pct_indigena": "% Indígena", "pib_municipal": "PIB",
         "pib_percapita": "PIB per capita", "censo2010_populacao": "População (2010)", "censo22_pct_extrema_pobreza": "% Extrema pobreza",
         "censo22_pct_pobreza": "% Pobreza", "censo22_pct_alfabetizados": "% Alfabetizados", "entorno22_pct_sem_iluminacao_publica": "% Sem iluminação pública",
         "entorno22_pct_sem_calcada": "% Sem calçada", "entorno22_pct_sem_arborizacao": "% Sem arborização", "sim_taxa_mortalidade_geral": "Mortalidade geral",
         "sim_taxa_mortalidade_infantil": "Mortalidade infantil", "sinasc_taxa_natalidade": "Natalidade", "sinasc_pct_baixo_peso": "% Baixo peso ao nascer",
         "ideb": "Ideb", "taxa_homicidios": "Homicídios", "cobertura_esf": "Cobertura ESF", "queimadas25_focos_calor": "Focos de queimada",
         "cemaden_pontos_risco": "Risco geológico/hidrológico", "cnes_estab_por_mil": "Estabelecimentos de saúde", "cnes_leitos_por_mil": "Leitos",
         "cnes_leitos_sus_por_mil": "Leitos SUS", "cnes_medicos_por_mil": "Médicos", "cnes_enfermeiros_por_mil": "Enfermeiros",
         "cnes_dentistas_por_mil": "Dentistas", "sih_internacoes_sus_por_mil": "Internações SUS", "sih_letalidade_hospitalar": "Letalidade hospitalar",
         "sia_mamografias_por_100": "Mamografias de rastreamento", "sia_citopatologicos_por_100": "Citopatológicos de rastreamento"}
EXTENSIVOS = {'censo22_populacao', 'censo22_domicilios', 'censo2010_populacao', 'pib_municipal', 'cemaden_pontos_risco', 'queimadas25_focos_calor'}
POS = ['ips', 'idsc', 'idh', 'cobertura_esf', 'ideb', 'pib_percapita', 'esgoto', 'agua', 'lixo', 'internet', 'alfabetiza', 'renda']
NEG = ['ibp', 'ivs', 'gini', 'homicidio', 'mortalidade', 'letalidade', 'pobreza', 'baixo_peso', 'sem_iluminacao', 'sem_calcada', 'sem_arborizacao', 'sinan_casos_']
EXTRA = [t for t in os.environ.get('SALA_TERMOS_PROIBIDOS', '').split(',') if t.strip()]  # nomes de sistemas de origem que não podem aparecer
PROIBIDO = re.compile('|'.join([re.escape(t.strip()) for t in EXTRA] + [r'comando|importad|readme|pysus|django|esfor[cç]o de importa|desta leva|baixar microdados']), re.I)
def descricao_publica(t):
    t = re.sub(r'\s*-\s*ver ressalva no README[^)]*', '', t or '')
    frases = re.split(r'(?<=[.!?])\s+', t)
    return ' '.join(f for f in frases if f and not PROIBIDO.search(f)).strip()

def sentido(slug):
    if any(k in slug for k in NEG): return -1
    if any(k in slug for k in POS): return 1
    return 0

fontes = {}
for k, f in A['fontes'].items():
    fontes[int(k)] = {'nome': f['nome'], 'url': f.get('url') or ''}

indicadores, valores, comp, anos, refs = [], {}, {}, {}, {}
por_ind = collections.defaultdict(list)
for v in A['valores']: por_ind[v['indicador']].append(v)
agreg = collections.defaultdict(dict)
for g in A['agregados']: agreg[g['indicador']][g['escopo']] = g

for k, i in sorted(A['indicadores'].items(), key=lambda kv: int(kv[0])):
    s = i['slug']
    if s.startswith('denominador_'): continue
    vs = por_ind.get(int(k), [])
    if not vs: continue
    ano = collections.Counter(v['periodo'] for v in vs).most_common(1)[0][0]
    vals, cps = {}, {}
    for v in vs:
        cod = geo_pk_para_cod.get(v['unidade'])
        if cod is None or v['valor'] is None: continue
        vals[str(cod)] = round(v['valor'], 4)
        c = {a: b for a, b in (v.get('componentes') or {}).items() if isinstance(b, (int, float)) and a not in ('populacao_ano',)}
        if c: cps[str(cod)] = c
    ext = s in EXTENSIVOS
    ref = {}
    if not ext:
        for esc in ('PE', 'BR'):
            g = agreg[int(k)].get(esc)
            if g and g.get('media_ponderada') is not None: ref[esc] = round(g['media_ponderada'], 4)
    f = fontes.get(i['fonte'], {})
    indicadores.append({'slug': s, 'nome': i['nome'], 'curto': CURTO.get(s, i['nome']), 'unidade': i['unidade'], 'descricao': descricao_publica(i.get('descricao')),
                        'tema': TEMA_DE.get(s, 'seguranca' if s.startswith('sinan_') else 'saude'), 'agregacao': 'extensivo' if ext else 'intensivo',
                        'sentido': sentido(s), 'ano': ano, 'fonte': f.get('nome', ''), 'url': f.get('url', ''), 'origem': 'catalogo'})
    valores[s] = vals; anos[s] = ano
    if cps: comp[s] = cps
    if ref: refs[s] = ref

SIDRA_DEF = [
    ('sidra_pop_2022', 'População residente (Censo 2022, universo)', 'População 2022', 'habitantes', 'extensivo', 2022, 'Tabela 4714'),
    ('sidra_mulheres', 'Mulheres residentes (Censo 2022, universo)', 'Mulheres', 'pessoas', 'extensivo', 2022, 'Tabela 9514'),
    ('sidra_area_km2', 'Área territorial', 'Área', 'km²', 'extensivo', 2022, 'Tabela 4714'),
    ('sidra_densidade', 'Densidade demográfica (Censo 2022)', 'Densidade', 'hab./km²', 'razao:sidra_pop_2022/sidra_area_km2', 2022, 'Tabela 4714'),
    ('sidra_idade_mediana', 'Idade mediana da população (Censo 2022)', 'Idade mediana', 'anos', 'intensivo', 2022, 'Tabela 9515'),
    ('sidra_indice_envelhecimento', 'Índice de envelhecimento: pessoas de 65 anos ou mais para cada 100 de até 14 anos (Censo 2022)', 'Envelhecimento', 'idosos por 100 jovens', 'intensivo', 2022, 'Tabela 9515'),
    ('sidra_razao_sexo', 'Razão de sexo: homens para cada 100 mulheres (Censo 2022)', 'Razão de sexo', 'homens por 100 mulheres', 'intensivo', 2022, 'Tabela 9515'),
    ('sidra_quilombolas', 'Pessoas quilombolas (Censo 2022)', 'Quilombolas', 'pessoas', 'extensivo', 2022, 'Tabela 9578'),
    ('sidra_pct_quilombola', 'Percentual de pessoas quilombolas na população (Censo 2022)', '% Quilombola', '%', 'razao100:sidra_quilombolas/sidra_pop_2022', 2022, 'Tabela 9578'),
    ('sidra_indigenas', 'Pessoas indígenas (Censo 2022)', 'Indígenas', 'pessoas', 'extensivo', 2022, 'Tabela 9718'),
    ('sidra_pct_vab_agro', 'Participação da agropecuária no valor adicionado bruto', '% Agropecuária no PIB', '% do valor adicionado', 'intensivo', 2021, 'Tabela 5938'),
    ('sidra_rebanho_caprino', 'Efetivo de caprinos (Pesquisa da Pecuária Municipal)', 'Caprinos', 'cabeças', 'extensivo', 2025, 'Tabela 3939'),
    ('sidra_rebanho_ovino', 'Efetivo de ovinos (Pesquisa da Pecuária Municipal)', 'Ovinos', 'cabeças', 'extensivo', 2025, 'Tabela 3939'),
    ('sidra_rebanho_bovino', 'Efetivo de bovinos (Pesquisa da Pecuária Municipal)', 'Bovinos', 'cabeças', 'extensivo', 2025, 'Tabela 3939'),
    ('sidra_nascidos_vivos', 'Nascidos vivos registrados no ano, por residência da mãe (Registro Civil)', 'Nascidos vivos', 'nascimentos', 'extensivo', 2024, 'Tabela 2612'),
]
for slug, nome, curto, un, agg, ano, tab in SIDRA_DEF:
    d = S.get(slug, {})
    vals = {str(k): round(v, 4) for k, v in d.items() if isinstance(k, int)}
    if not vals: continue
    ind = {'slug': slug, 'nome': nome, 'curto': curto, 'unidade': un, 'descricao': 'IBGE, SIDRA, ' + tab + '.', 'tema': TEMA_DE.get(slug, 'populacao'),
           'agregacao': agg.split(':')[0], 'sentido': 1 if slug == 'sidra_alfabetizacao_15' else 0, 'ano': ano,
           'fonte': 'IBGE, SIDRA (' + tab + ')', 'url': 'https://sidra.ibge.gov.br/tabela/' + tab.split()[-1], 'origem': 'sidra'}
    if ':' in agg:
        n, dd = agg.split(':')[1].split('/'); ind['num'] = n; ind['den'] = dd; ind['fator'] = 100 if agg.startswith('razao100') else 1
    indicadores.append(ind); valores[slug] = vals; anos[slug] = ano
    if not agg.startswith('extensivo'):
        refs[slug] = {esc: round(d[esc], 4) for esc in ('PE', 'BR') if esc in d}

# ---------------------------------------------------------------- conferência com as fontes oficiais
# oficial.json (baixar_oficiais.py) traz os números do IBGE. Onde o valor do catálogo diverge, vale o oficial,
# e a sala mostra o que foi conferido, corrigido ou não pôde ser conferido.
OF = ler(O('oficial.json')) if os.path.exists(O('oficial.json')) else None
IND = {i['slug']: i for i in indicadores}
verif = {}
def diverg(slug, novos):
    """Maior diferença entre o catálogo e o oficial, nos 17 municípios."""
    antigos = valores.get(slug, {})
    difs = [(abs(antigos[c] - v), c) for c, v in novos.items() if c in antigos and v is not None and antigos[c] is not None]
    return max(difs) if difs else (0, None)

def retirar(slug, motivo):
    global indicadores
    indicadores = [i for i in indicadores if i['slug'] != slug]
    valores.pop(slug, None); comp.pop(slug, None); refs.pop(slug, None)
    verif[slug] = {'status': 'retirado', 'texto': motivo}

series = {}
if OF:
    for slug, d in OF['censo'].items():
        muni = {c: v for c, v in d['valores'].items() if c not in ('PE', 'BR') and v is not None}
        ind = IND.get(slug)
        tab = d['fonte'].split('Tabela ')[-1]
        if ind is None:
            ind = {'slug': slug, 'tema': 'populacao', 'agregacao': 'intensivo', 'sentido': 1, 'descricao': '', 'origem': 'sidra'}
            indicadores.append(ind); IND[slug] = ind
            verif[slug] = {'status': 'oficial', 'texto': 'Incluído direto da fonte oficial na conferência.'}
        else:
            dmax, cmax = diverg(slug, muni)
            casas_ = 0 if 'domicílios' == d['unidade'] else 2
            if dmax > (0.5 if casas_ == 0 else 0.05):
                verif[slug] = {'status': 'corrigido', 'texto': 'O valor anterior vinha da amostra do Censo ou de outro recorte; foi trocado pelo resultado oficial do universo. Maior diferença: %s em %s.' % (('%.0f' % dmax) if casas_ == 0 else ('%.2f' % dmax).replace('.', ','), next((m['nm_municip'] for m in D['itens'] if m['model'] == 'ibge.municipio' and str(m['pk']) == cmax), cmax))}
            else:
                verif[slug] = {'status': 'conferido', 'texto': 'Igual ao resultado oficial do IBGE nos 17 municípios.'}
        ind.update({'nome': d['nome'], 'unidade': d['unidade'], 'fonte': d['fonte'], 'ano': d['ano'], 'url': 'https://sidra.ibge.gov.br/tabela/' + tab,
                    'agregacao': 'extensivo' if d['unidade'] == 'domicílios' else 'intensivo'})
        if slug == 'censo22_renda_mediana':
            ind.update({'curto': 'Renda per capita mediana', 'descricao': 'Metade dos moradores vive com até este valor por mês. Mediana: não se soma entre municípios; com mais de um município a sala mostra a média ponderada das medianas.'})
        if slug == 'censo22_domicilios': ind['curto'] = 'Domicílios'
        if slug == 'censo22_pct_alfabetizados': ind['curto'] = '% Alfabetizados (15 anos ou mais)'
        if slug == 'censo22_pct_urbano': ind['curto'] = '% População urbana'
        valores[slug] = {c: round(v, 4) for c, v in muni.items()}
        comp.pop(slug, None)
        r = {esc: d['valores'][esc] for esc in ('PE', 'BR') if d['valores'].get(esc) is not None}
        if ind['agregacao'] == 'extensivo': refs.pop(slug, None)
        else: refs[slug] = r

    retirar('censo22_renda_domiciliar', 'Retirado: a média domiciliar da amostra divergia dos resultados oficiais de rendimento e não há tabela municipal equivalente. No lugar, a renda per capita média e a mediana oficiais.')
    retirar('censo22_populacao', 'Retirado: repetia a população do Censo 2022 (fica "População 2022", do universo).')

    S_ = OF['series']
    def por_serie(slug, ano_titulo, nome, curto, unidade, fonte, url, tema, sentido, texto, agregacao='intensivo', chave=None, descricao=''):
        chave = chave or slug
        ser = {c: s for c, s in S_.get(chave, {}).items() if c != 'PE'}
        ind = IND.get(slug)
        novos = {c: s.get(str(ano_titulo)) for c, s in ser.items()}
        if ind is None:
            ind = {'slug': slug, 'descricao': '', 'origem': 'ibge_cidades'}
            indicadores.append(ind); IND[slug] = ind
            verif[slug] = {'status': 'oficial', 'texto': texto}
        else:
            # compara o valor antigo com a série oficial NO MESMO ANO do valor antigo
            ano_antigo = str(ind.get('ano'))
            mesmos = {c: s.get(ano_antigo) for c, s in ser.items() if s.get(ano_antigo) is not None}
            dmax, cmax = diverg(slug, mesmos)
            ndif = sum(1 for c, v in mesmos.items() if c in valores.get(slug, {}) and abs(valores[slug][c] - v) > 0.05)
            verif[slug] = {'status': 'corrigido' if dmax > 0.05 else 'conferido', 'texto': texto + (' Comparando o mesmo ano (%s), %d município(s) divergiam; maior diferença: %s.' % (ano_antigo, ndif, ('%.2f' % dmax).replace('.', ',')) if dmax > 0.05 else '')}
        ind.update({'nome': nome, 'curto': curto, 'unidade': unidade, 'fonte': fonte, 'url': url, 'tema': tema, 'sentido': sentido, 'ano': ano_titulo, 'agregacao': agregacao, 'descricao': descricao})
        valores[slug] = {c: v for c, v in novos.items() if v is not None}
        comp.pop(slug, None)
        series[slug] = {c: {a: v for a, v in s.items()} for c, s in S_.get(chave, {}).items()}
        pe = S_.get(chave, {}).get('PE', {})
        anos_pe = sorted(int(a) for a in pe if int(a) <= ano_titulo)
        refs.pop(slug, None)
        if anos_pe:
            refs[slug] = {'PE': pe[str(anos_pe[-1])]}
            if anos_pe[-1] != ano_titulo: refs[slug]['ano_ref'] = anos_pe[-1]
        return ind

    por_serie('pib_percapita', 2023, 'PIB per capita', 'PIB per capita', 'R$ por habitante', 'IBGE, PIB dos Municípios (IBGE Cidades)', 'https://cidades.ibge.gov.br/', 'economia', 1,
              'Série oficial do IBGE (2010 a 2023). O valor anterior dividia o PIB de 2023 pela população estimada de 2026.',
              descricao='Produto Interno Bruto do município dividido pela população, calculado pelo IBGE. Mede a produção, não a renda das famílias: veja também a renda per capita do Censo.')
    refs['pib_percapita'] = {'PE': OF['pib_percapita_ref']['PE'], 'BR': OF['pib_percapita_ref']['BR']}
    por_serie('sim_taxa_mortalidade_infantil', 2024, 'Taxa de mortalidade infantil', 'Mortalidade infantil', 'óbitos de menores de 1 ano por mil nascidos vivos',
              'Ministério da Saúde (SIM e Sinasc), via IBGE Cidades', 'https://cidades.ibge.gov.br/', 'saude', -1,
              'Série oficial de 2006 a 2025 (2024 é o último ano consolidado; 2025 é preliminar). O valor anterior contava menos óbitos que o Ministério da Saúde: em Tabira, 4 óbitos em 2022, quando foram 5 (taxa 13,55).',
              descricao='Óbitos de crianças com menos de 1 ano para cada mil nascidas vivas, no ano, pelo município de residência da mãe. Em municípios pequenos, um óbito a mais ou a menos muda muito a taxa: olhe a série inteira antes de concluir.')
    por_serie('ideb', 2025, 'Ideb dos anos iniciais do ensino fundamental, rede pública', 'Ideb anos iniciais', 'nota de 0 a 10', 'INEP, via IBGE Cidades', 'https://cidades.ibge.gov.br/', 'educacao', 1,
              'Conferido com o INEP (via IBGE Cidades): igual nos 17 municípios. Agora com a série de 2005 a 2025.',
              descricao='Índice de Desenvolvimento da Educação Básica dos anos iniciais (1º ao 5º ano), rede pública. Junta aprendizado (Saeb) e aprovação.')
    por_serie('ideb_finais', 2025, 'Ideb dos anos finais do ensino fundamental, rede pública', 'Ideb anos finais', 'nota de 0 a 10', 'INEP, via IBGE Cidades', 'https://cidades.ibge.gov.br/', 'educacao', 1,
              'Incluído na conferência, com a série de 2005 a 2025.',
              descricao='Índice de Desenvolvimento da Educação Básica dos anos finais (6º ao 9º ano), rede pública.')
    por_serie('pop_estimada', 2026, 'População residente estimada (IBGE)', 'População estimada', 'habitantes', 'IBGE, Estimativas de População', 'https://cidades.ibge.gov.br/', 'populacao', 0,
              'Estimativa mais recente do IBGE (2026), com a série desde 2011.', agregacao='extensivo', chave='populacao_estimada',
              descricao='População estimada pelo IBGE para 1º de julho de cada ano, usada pelo TCU nas transferências.')
    refs.pop('pop_estimada', None)
    for s in ('ideb', 'ideb_finais'):
        ser_pe = S_.get(s, {}).get('PE', {})
        if ser_pe.get('2025') is not None: refs[s] = {'PE': ser_pe['2025']}

# conferências feitas fora do código (registradas aqui para aparecer na sala)
CONF_EXTERNA = {
    'ips': ('conferido', 'Conferido com a lista oficial do IPS Brasil 2026 para 13 dos 17 municípios (iguais) e com a média do Brasil (63,40).'),
    'idh': ('conferido', 'Tabira 0,605 e Solidão 0,585 conferem com o Atlas Brasil e o IBGE Cidades (Censo 2010).'),
    'ivs': ('conferido', 'Tabira 0,440 confere com o Atlas da Vulnerabilidade Social (Censo 2010), citado no plano popular.'),
    'gini': ('conferido', 'Tabira 0,51 confere com o plano popular (Censo 2010). O IBGE não publicou Gini municipal do Censo 2022.'),
    'pib_municipal': ('conferido', 'Igual ao PIB dos Municípios 2023 do IBGE (Tabela 5938) nos 17 municípios.'),
    'sidra_pop_2022': ('conferido', 'Igual ao Censo 2022 e à soma dos setores censitários nos 17 municípios.'),
    'sidra_area_km2': ('conferido', 'Igual à área de 2022 do IBGE Cidades. O IBGE revisou a área em 2023 (Tabira 388,46 km²; Solidão 138,60 km²).'),
    'censo22_pct_extrema_pobreza': ('conferido', 'Igual ao resultado oficial do IBGE (Tabela 10296) nos 17 municípios.'),
    'censo22_pct_pobreza': ('conferido', 'Igual ao resultado oficial do IBGE (Tabela 10296) nos 17 municípios.'),
    'sinasc_taxa_natalidade': ('conferido internamente', 'Nascimentos do Sinasc batem com o Registro Civil do IBGE em 2022 (Tabira 369 e 368; Solidão 75 e 74).'),
    'sim_taxa_mortalidade_geral': ('conferido internamente', 'Óbitos do SIM próximos do Registro Civil do IBGE em 2022 (Tabira 238 e 229; Solidão 43 e 40).'),
    'sinasc_pct_baixo_peso': ('conferido internamente', 'Recalculado a partir dos números de nascidos e de baixo peso. Em municípios pequenos o percentual oscila muito (Solidão: 11 de 75).'),
    'sih_internacoes_sus_por_mil': ('conferido internamente', 'Recalculado a partir das internações e da população.'),
    'sih_letalidade_hospitalar': ('conferido internamente', 'Recalculado a partir de óbitos e internações em todos os municípios.'),
    'cobertura_esf': ('conferido internamente', 'Valor limitado a 100%: o cálculo bruto do Ministério passa de 100% em Tabira (168%) e Solidão (194%).'),
}
for s in [i['slug'] for i in indicadores]:
    if s.startswith('cnes_'): CONF_EXTERNA.setdefault(s, ('conferido internamente', 'Recalculado a partir da quantidade no CNES e da população.'))
    if s.startswith('sinan_'): CONF_EXTERNA.setdefault(s, ('conferido internamente', 'Recalculado a partir das notificações e da população. Casos notificados, não necessariamente confirmados; números pequenos.'))
    if s.startswith('sidra_') and s not in CONF_EXTERNA: CONF_EXTERNA[s] = ('oficial', 'Baixado direto do IBGE/SIDRA.')
for s, (st, tx) in CONF_EXTERNA.items():
    if s not in verif: verif[s] = {'status': st, 'texto': tx}
for i in indicadores:
    i['verificacao'] = verif.get(i['slug'], {'status': 'nao_conferido', 'texto': 'Ainda não conferido com uma segunda fonte. Valor da base de origem.'})
NAO_CONF_NOTA = {'taxa_homicidios': 'Ainda não conferido com o Atlas da Violência. Em municípios pequenos, um homicídio muda muito a taxa (Solidão: 1 caso).',
                 'queimadas25_focos_calor': 'Ainda não conferido com o painel do INPE.', 'idsc': 'Ainda não conferido com o painel do IDSC-BR.',
                 'ibp': 'Ainda não conferido com o CIDACS/Fiocruz.', 'entorno22_pct_sem_iluminacao_publica': 'Ainda não conferido com a tabela do entorno do IBGE.',
                 'entorno22_pct_sem_calcada': 'Ainda não conferido com a tabela do entorno do IBGE.', 'entorno22_pct_sem_arborizacao': 'Ainda não conferido com a tabela do entorno do IBGE.'}
for i in indicadores:
    if i['verificacao']['status'] == 'nao_conferido' and i['slug'] in NAO_CONF_NOTA: i['verificacao']['texto'] = NAO_CONF_NOTA[i['slug']]
retirados = [{'slug': s, **v} for s, v in verif.items() if v['status'] == 'retirado']

PADRAO = ['ips', 'idsc', 'cobertura_esf', 'sim_taxa_mortalidade_infantil', 'sih_letalidade_hospitalar', 'censo22_pct_esgoto_adequado', 'censo22_pct_pobreza', 'taxa_homicidios']

# ---------------------------------------------------------------- municípios
municipios = []
for it in D['itens']:
    if it['model'] != 'ibge.municipio': continue
    cod = int(it['pk'])
    if OF and str(cod) in OF['malhas']:
        gj = OF['malhas'][str(cod)]
        aneis = [p[0] for p in gj['coordinates']] if gj['type'] == 'MultiPolygon' else [gj['coordinates'][0]]
        polys = [[tuple(pt) for pt in a] for a in aneis]
    else:
        polys = parse_wkt(it['geom'])
    g = simplificar(polys, 0.0012, 4)
    r = regiao.get(cod, {})
    municipios.append({'codigo': cod, 'nome': it['nm_municip'], 'slug': slugify(it['nm_municip']), 'destaque': cod in DESTAQUES,
                       'regiao_saude': (r.get('regiao_nome') or '').title().replace('Região De Saúde', 'Região de Saúde').replace('Xi ', 'XI ').replace('X ', 'X '),
                       'macrorregiao': (r.get('macrorregiao_nome') or '').title().replace('Sertao', 'Sertão'),
                       'pop2022': int(S['sidra_pop_2022'].get(cod) or pop_total.get(cod) or 0),
                       'area_km2': round(S['sidra_area_km2'].get(cod) or 0, 1),
                       'peso': pop_total.get(cod) or S['sidra_pop_2022'].get(cod),
                       'centro': area_centroide(g), 'geom': g})
municipios.sort(key=lambda m: (DESTAQUES.index(m['codigo']) if m['destaque'] else 9, norm(m['nome'])))
for m in municipios:
    rs = m['regiao_saude']; m['regiao_saude'] = re.sub(r'^(x{0,3}i{0,3}v?i{0,3}) ', lambda x: x.group(1).upper() + ' ', rs, flags=re.I)
COD = {m['codigo'] for m in municipios}

# ---------------------------------------------------------------- equipamentos
ROTULO = {
    'unidade_basica': ('saude', 'Unidade básica de saúde'), 'polo': ('saude', 'Polo de saúde'), 'clinica': ('saude', 'Clínica ou ambulatório'),
    'hospital': ('saude', 'Hospital'), 'caps': ('saude', 'CAPS'), 'pronto_socorro': ('saude', 'Pronto-socorro'), 'saude_2025_outros': ('saude', 'Outro serviço de saúde'),
    'creche': ('educacao', 'Creche'), 'pre_escola': ('educacao', 'Pré-escola'), 'ensino_fundamental1': ('educacao', 'Fundamental anos iniciais'),
    'ensino_fundamental2': ('educacao', 'Fundamental anos finais'), 'ensino_medio': ('educacao', 'Ensino médio'), 'eja_fundamental': ('educacao', 'EJA fundamental'),
    'eja_medio': ('educacao', 'EJA médio'), 'educacao_profissional_tecnica': ('educacao', 'Educação profissional técnica'),
    'educacao_profissional': ('educacao', 'Educação profissional'), 'educacao_especial_inclusiva': ('educacao', 'Educação especial inclusiva'),
    'educacao_especial_exclusiva': ('educacao', 'Educação especial exclusiva'),
    'cras': ('assistencia', 'CRAS'), 'creas': ('assistencia', 'CREAS'), 'bibliotecas': ('cultura', 'Biblioteca pública'), 'ies': ('superior', 'Ensino superior')}
def rotulo(camada):
    for k in sorted(ROTULO, key=len, reverse=True):
        if k in camada: return ROTULO[k]
    return ('outro', camada)
eq = {}
for it in C['itens']:
    cod = int(it.get('cod_municipio') or 0)
    if cod not in COD or not it.get('geom'): continue
    x, y = parse_wkt(it['geom'])
    cat, rot = rotulo(it['camada'])
    k = (norm(it['nome']), round(x, 4), round(y, 4))
    e = eq.get(k)
    if not e:
        end = ', '.join(p for p in [((it.get('logradouro') or '') + (' ' + it['numero'] if it.get('numero') and it['numero'] not in ('s/n', 'S/N', '') else '')).strip(), it.get('bairro') or ''] if p)
        e = eq[k] = {'nome': it['nome'].strip(), 'cat': cat, 'ofertas': [], 'mun': cod, 'end': end, 'tel': (it.get('telefone') or '').strip(), 'x': round(x, 5), 'y': round(y, 5)}
    if rot not in e['ofertas']: e['ofertas'].append(rot)
equipamentos = sorted(eq.values(), key=lambda e: (e['mun'], e['cat'], e['nome']))
def dentro(x, y, g):
    ins = False
    for anel in g:
        for (x1, y1), (x2, y2) in zip(anel, anel[1:] + anel[:1]):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: ins = not ins
    return ins
GEO = {m['codigo']: m['geom'] for m in municipios}
for e in equipamentos:
    if not dentro(e['x'], e['y'], GEO[e['mun']]): e['aprox'] = True  # ponto do cadastro cai fora do município

# ---------------------------------------------------------------- setores e bairros (arquivo separado)
vi = collections.defaultdict(dict)
for v in E['censo.valorindicador']: vi[v['area']][v['indicador']] = v['valor']
setores, bairros = [], []
for a in E['censo.areageografica']:
    at = a.get('atributos_originais') or {}
    cod = int(at.get('CD_MUN') or a['codigo'][:7])
    if cod not in COD: continue
    polys = parse_wkt(a['geom'])
    if a['camada'] == 11:
        g = simplificar(polys, 0.00025, 5)
        val = vi.get(a['pk'], {})
        setores.append({'c': a['codigo'], 'm': cod, 's': 'U' if (at.get('SITUACAO') or '').startswith('Urb') else 'R', 'pop': val.get(49), 'dom': val.get(50),
                        'rm': round(val[51], 2) if val.get(51) is not None else None, 'rmd': round(val[52], 2) if val.get(52) is not None else None, 'g': g})
    elif a['camada'] == 12:
        g = simplificar(polys, 0.00025, 5)
        val = vi.get(a['pk'], {})
        bairros.append({'c': a['codigo'], 'n': a.get('nome') or at.get('NM_BAIRRO') or '', 'm': cod, 'pop': val.get(45), 'dom': val.get(46),
                        'rm': round(val[47], 2) if val.get(47) is not None else None, 'rmd': round(val[48], 2) if val.get(48) is not None else None, 'g': g})

# ---------------------------------------------------------------- cartografia social e plano popular
CORES_EIXO = ['#E9A72B', '#B3261E', '#E77F9A', '#4FB39E', '#23409A', '#5B4B8A']
eixos = [{'numero': e['numero'], 'nome': e['nome'].capitalize().replace('quem?', 'quem?'), 'foco': e['foco'], 'cor': CORES_EIXO[e['numero'] - 1]} for e in sorted(MZ['eixos'], key=lambda e: e['numero'])]
for e in eixos: e['nome'] = e['nome'][0] + e['nome'][1:].lower()
eixo_pk_num = {e['pk']: e['numero'] for e in MZ['eixos']}
fatores_matriz = {norm(f['fator']): f for f in MZ['fatores']}
ODS_EIXO = {1: 1, 2: 1, 3: 2, 4: 5, 5: 3, 6: 2, 7: 5, 8: 1, 9: 1, 10: 3, 11: 5, 12: 4, 13: 2, 14: 4, 15: 4, 16: 6, 17: 6, 18: 3}
ODS_NOME = {1: 'Erradicação da pobreza', 2: 'Fome zero e agricultura sustentável', 3: 'Saúde e bem-estar', 4: 'Educação de qualidade', 5: 'Igualdade de gênero',
            6: 'Água potável e saneamento', 7: 'Energia limpa e acessível', 8: 'Trabalho decente e crescimento econômico', 9: 'Indústria, inovação e infraestrutura',
            10: 'Redução das desigualdades', 11: 'Cidades e comunidades sustentáveis', 12: 'Consumo e produção responsáveis', 13: 'Ação contra a mudança do clima',
            14: 'Vida na água', 15: 'Vida terrestre', 16: 'Paz, justiça e instituições eficazes', 17: 'Parcerias e meios de implementação', 18: 'Igualdade étnico-racial'}
TEL = re.compile(r'\s*\(?\b\d{2}\)?[-\s]?9?\d{4}[-\s]?\d{4}\b\)?')
def limpa(s):
    s = TEL.sub('', s or '').strip()
    for rx, sub in ANONIMO: s = rx.sub(sub, s)
    s = re.sub(r'\s+([,.;:])', r'\1', re.sub(r'\s+', ' ', s))
    s = re.sub(r'\(\s*\)', '', s).strip(' ;')
    return s

MESES = {m: i + 1 for i, m in enumerate(['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'])}
def prazo_limite(p):
    t = norm(p)
    m = re.match(r'^(\d{1,2}) (mes|meses|ano|anos)\b', t)
    if m:  # prazos relativos contam a partir da oficina (mar/2025)
        meses = int(m.group(1)) * (12 if m.group(2).startswith('ano') else 1) + 3
        return '%04d-%02d' % (2025 + (meses - 1) // 12, (meses - 1) % 12 + 1)
    m = re.search(r'\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\w*\s*(?:de\s*)?(\d{2,4})\b', t)
    if m:
        a = int(m.group(2)); a = a + 2000 if a < 100 else a
        return '%04d-%02d' % (a, MESES[m.group(1)])
    anos = [int(x) for x in re.findall(r'\b(20\d{2})\b', t)]
    if 'semestre' in t:
        a = anos[0] if anos else 2025
        return '%04d-%02d' % (a, 6 if 'primeiro' in t or '1' in t.split('semestre')[0][-3:] else 12)
    if anos: return '%04d-12' % max(anos)
    return ''

ANONIMO = [(re.compile(r'Rosale Nunes Santos'), 'Uma liderança das associações')]

def nota(txt):
    m = re.match(r'\s*(\d{1,2})\s*\.?\s*(.*)$', txt or '')
    if not m: return None, (txt or '').strip(), None
    resto = m.group(2).strip()
    sinal = '+' if '(+)' in resto else ('-' if '(-)' in resto else None)
    return int(m.group(1)), re.sub(r'\s*\([+-]\)', '', resto).strip(), sinal

def eixo_de(fator, ods):
    k = norm(fator)
    f = fatores_matriz.get(k)
    if not f:
        m = difflib.get_close_matches(k, list(fatores_matriz), 1, 0.9)
        f = fatores_matriz[m[0]] if m else None
    if f: return eixo_pk_num.get(f['eixo']), f
    return ODS_EIXO.get(ods), None

CATEG = {'resiliencia': 'Resiliência', 'ameaca': 'Ameaça', 'vulnerabilidade': 'Vulnerabilidade', 'incerteza': 'Incerteza'}
INCERTEZAS = [
    {'variavel': 'Violência', 'descricao': 'Atos que atentam contra a integridade física, psicológica ou moral de pessoas ou grupos, incluindo violência interpessoal, doméstica, sexual, institucional e comunitária.', 'negativo': 'Cultura da violência', 'positivo': 'Políticas públicas e ações de prevenção à violência'},
    {'variavel': 'Infraestrutura deficitária', 'descricao': 'Insuficiência ou precariedade de saneamento, água, coleta de lixo, energia, pavimentação, mobilidade, iluminação pública e conectividade.', 'negativo': 'Degradação da infraestrutura da mobilidade', 'positivo': 'Proteção e segurança para a mobilidade das mulheres'},
    {'variavel': 'Trabalho e renda', 'descricao': 'Acesso a emprego, geração de renda e atividades produtivas formais e informais: desemprego, informalidade, distribuição de renda, capacitação e empreendedorismo.', 'negativo': 'Exploração infantil', 'positivo': 'Economia solidária'},
    {'variavel': 'Modo de produção no campo', 'descricao': 'Formas de organização do trabalho, uso da terra e das tecnologias na agropecuária: da produção familiar e agroecológica à produção intensiva do agronegócio.', 'negativo': 'Degradação do solo com agrotóxico', 'positivo': 'Manejo agroecológico'},
]
DOCS = {TABIRA: 'https://api.agora.fiocruz.br/api/downloads/plano_popular_territorios_pajeu.pdf', SOLIDAO: 'https://api.agora.fiocruz.br/api/downloads/plano_popular_territorios_solidao.pdf'}
territorios = []
for cod, chave in ((TABIRA, 'tabira'), (SOLIDAO, 'solidao')):
    ag = AG[chave]
    plano = []
    for n, r in enumerate(PLANO[cod]):
        odsn = int(re.sub(r'\D', '', r['ods']) or 0) or None
        nt, rot, sinal = nota(r['nota'])
        ex, fm = eixo_de(r['fator'], odsn)
        acao = limpa(r['acao']); resp = limpa(r['responsavel'])
        prazo = limpa(r['prazo'])
        if not acao and not resp: continue
        plano.append({'id': chave[0] + str(n + 1), 'categoria': r['secao'], 'ods': odsn, 'eixo': ex, 'fator': r['fator'].strip(), 'matriz': fm['codigo_matriz'] if fm else None,
                      'nota': nt, 'nota_rotulo': rot, 'sinal': sinal, 'acao': acao, 'prazo': prazo if prazo not in ('-', '', '***') else '', 'limite': prazo_limite(prazo), 'inicio': norm(prazo).startswith('a partir'), 'responsavel': resp})
    resultados = []
    for b in ag['resultados']:
        odss = [int(x) for x in re.findall(r'\d+', b.get('ods') or '')]
        resultados.append({'categoria': b['categoria'], 'titulo': b['titulo'], 'ods': odss, 'eixo': ODS_EIXO.get(odss[0]) if odss else None,
                           'texto': [limpa(t) for t in b['texto']], 'propostas': [limpa(t) for t in b['propostas']], 'atores': [limpa(t) for t in b['atores']]})
    territorios.append({'codigo': cod, 'nome': ag['cidade'], 'documento': DOCS[cod],
                        'apresentacao': ag['secoes'][0]['paragrafos'] if ag['secoes'] else [],
                        'diagnostico': [{'titulo': d['titulo'], 'paragrafos': [limpa(p) for p in d['paragrafos']]} for d in ag['diagnostico']],
                        'oficina': [limpa(p) for p in ag['oficina']], 'plano': plano, 'resultados': resultados,
                        'conclusao': [limpa(p) for p in ag['conclusao']], 'incertezas': INCERTEZAS})

trilha = [
    {'etapa': 'Articulação', 'texto': 'Reunir lideranças, organizações, gestão e universidade em torno do território.'},
    {'etapa': 'Cartografia social', 'texto': 'A comunidade aponta ameaças, vulnerabilidades, resiliências e incertezas, com notas de importância.'},
    {'etapa': 'Plano popular', 'texto': 'Para cada fator: a ação, o prazo e quem deve se envolver.'},
    {'etapa': 'Mobilização', 'texto': 'Levar o plano a conselhos, secretarias e câmara, e acompanhar as respostas.'}]
etapas = {TABIRA: [2, 2, 2, 1], SOLIDAO: [2, 2, 2, 1]}  # 2 feito, 1 em curso, 0 a fazer

# ---------------------------------------------------------------- fontes
lista_fontes = []
usadas = collections.Counter(i['fonte'] for i in indicadores)
for f in fontes.values():
    if f['nome'] in usadas: lista_fontes.append({'nome': f['nome'], 'url': f['url'], 'indicadores': usadas[f['nome']]})
for i in indicadores:
    if i['origem'] == 'sidra': pass
lista_fontes.sort(key=lambda f: -f['indicadores'])
lista_fontes += [{'nome': f['nome'], 'url': f['url'], 'uso': f['uso']} for f in CUR['fontes_extra']]

hoje = date.today().isoformat()
PAL = ler(O('agora_palavras.json')) if os.path.exists(O('agora_palavras.json')) else {}
conferencia = {
    'feita_em': hoje,
    'indicadores': collections.Counter(i['verificacao']['status'] for i in indicadores),
    'agora': [{'cidade': t['nome'], 'linhas': len(t['plano']), 'campos': PAL.get(t['nome'], {}).get('campos'),
               'cobertura': round(PAL.get(t['nome'], {}).get('media', 0) * 100, 1) if PAL.get(t['nome']) else None,
               'sem_nota': sum(1 for p in t['plano'] if p['nota'] is None)} for t in territorios],
    'equipamentos_aprox': sum(1 for e in equipamentos if e.get('aprox')),
    'setores_soma_ok': all(abs(sum((s_['pop'] or 0) for s_ in setores if s_['m'] == m['codigo']) - m['pop2022']) < 1 for m in municipios),
}
saida = {
    'versao': 1, 'gerado_em': hoje, 'titulo': 'Sala de Situação Territorial - Pajeú',
    'municipios': municipios, 'destaques': DESTAQUES, 'temas': [{'chave': k, 'nome': n} for k, n in TEMAS], 'padrao': PADRAO,
    'indicadores': indicadores, 'valores': valores, 'series': series, 'retirados': retirados, 'conferencia': conferencia, 'componentes': comp, 'referencias': refs,
    'equipamentos': equipamentos,
    'eixos': eixos, 'ods': ODS_NOME, 'trilha': trilha, 'etapas': {str(k): v for k, v in etapas.items()}, 'territorios': territorios,
    'estudos': CUR['estudos'], 'contexto': CUR['contexto'], 'linha_tempo': sorted(CUR['linha_tempo'], key=lambda e: e['data']),
    'fontes': lista_fontes,
    'cargas': {'indicadores': max((c['concluida_em'] or '')[:10] for c in A['cargas']) if A['cargas'] else '', 'curadoria': CUR['levantado_em'], 'montagem': hoje},
}
bruto = json.dumps(saida, ensure_ascii=False)
if EXTRA: assert not re.search('|'.join(re.escape(t.strip()) for t in EXTRA), bruto, re.I), 'referência a sistema de origem nos dados públicos'
os.makedirs(args.saida, exist_ok=True)
with open(os.path.join(args.saida, 'pajeu.json'), 'w', encoding='utf-8') as f:
    json.dump(saida, f, ensure_ascii=False, separators=(',', ':'))
with open(os.path.join(args.saida, 'pajeu-setores.json'), 'w', encoding='utf-8') as f:
    json.dump({'gerado_em': hoje, 'fonte': 'IBGE, Censo Demográfico 2022: malha e agregados por setor censitário e por bairro', 'setores': setores, 'bairros': bairros}, f, ensure_ascii=False, separators=(',', ':'))
print('municípios', len(municipios), '| indicadores', len(indicadores), '| equipamentos', len(equipamentos), '| setores', len(setores), '| bairros', len(bairros),
      '| ações do plano', sum(len(t['plano']) for t in territorios))
for nome in ('pajeu.json', 'pajeu-setores.json'):
    print(nome, os.path.getsize(os.path.join(args.saida, nome)) // 1024, 'KB')
