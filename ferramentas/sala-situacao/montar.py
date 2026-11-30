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
    ('seguranca', 'Violência e vigilância epidemiológica'), ('economia', 'Economia e produção'), ('clima', 'Clima e ambiente'),
    ('mulher', 'Mulheres'), ('adapta', 'Clima e adaptação (AdaptaBrasil)')]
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
# endereços que saíram do ar ou mudaram (conferidos em 30/11/2026)
TROCA_URL = {'http://sim.saude.gov.br/': 'http://tabnet.datasus.gov.br/cgi/deftohtm.exe?sim/cnv/obt10pe.def',
             'http://sinasc.saude.gov.br/': 'http://tabnet.datasus.gov.br/cgi/deftohtm.exe?sinasc/cnv/nvpe.def',
             'https://www.ipea.gov.br/atlasviolencia/downloads': 'https://www.ipea.gov.br/atlasviolencia/'}
for f in fontes.values(): f['url'] = TROCA_URL.get(f['url'], f['url'])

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

# ---------------------------------------------------------------- mulheres (IBGE com recorte de sexo e SDS-PE)
# mulher.json (baixar_mulher.py) e sds.json (agregar_sds.py). Os indicadores entram no tema "mulher";
# as estruturas para os gráficos (pirâmide, séries, diferenças entre mulheres e homens) vão em "mulher".
MU = ler(O('mulher.json'))['consultas'] if os.path.exists(O('mulher.json')) else None
SDS = ler(O('sds.json')) if os.path.exists(O('sds.json')) else None
CF = ler(O('conferencia.json')) if os.path.exists(O('conferencia.json')) else None  # conferir_fontes.py
mulher = {}
AUX = {}  # numeradores e denominadores das razões (não aparecem como indicadores)
def add_ind(slug, nome, curto, unidade, sentido, ano, fonte, url, vals, ref, texto, tema='mulher', agregacao='intensivo', num=None, den=None, fator=100, descricao=''):
    ind = {'slug': slug, 'nome': nome, 'curto': curto, 'unidade': unidade, 'descricao': descricao, 'tema': tema, 'agregacao': agregacao, 'sentido': sentido,
           'ano': ano, 'fonte': fonte, 'url': url, 'origem': 'mulher' if tema == 'mulher' else tema}
    if num:
        ind.update({'agregacao': 'razao100' if fator == 100 else 'razao', 'num': '_n_' + slug, 'den': '_d_' + slug, 'fator': fator})
        AUX['_n_' + slug] = {str(k): v for k, v in num.items() if k not in ('PE', 'BR')}
        AUX['_d_' + slug] = {str(k): v for k, v in den.items() if k not in ('PE', 'BR')}
    indicadores.append(ind); IND[slug] = ind
    valores[slug] = {str(k): round(v, 4) for k, v in vals.items() if k not in ('PE', 'BR') and v is not None}
    r = {k: round(ref[k], 4) for k in ('PE', 'BR') if ref and ref.get(k) is not None}
    if r: refs[slug] = r
    verif[slug] = {'status': 'oficial', 'texto': texto}
    return ind

def mq(chave, **filtro):
    """Valores de uma consulta do SIDRA por local, filtrando pelas categorias pedidas."""
    out = {}
    for l in MU[chave]['linhas']:
        if all(str(l['c'].get(k)) == str(v) for k, v in filtro.items()) and l['v'] is not None:
            out[l['loc'] if l['loc'] in ('PE', 'BR') else int(l['loc'])] = l['v']
    return out
def razao(n, d, f=100):
    return {k: f * n[k] / d[k] for k in d if d.get(k) and n.get(k) is not None}
SIDRA_URL = lambda t: 'https://sidra.ibge.gov.br/tabela/%d' % t
FONTE_T = lambda t: 'IBGE, Censo 2022 (Tabela %d)' % t
TXT_OF = 'Baixado direto do IBGE/SIDRA, com recorte de sexo.'
if MU:
    H, M = '4', '5'
    # composição: chefia e arranjos
    tot = mq('chefia', **{'Sexo da pessoa responsável pelo domicílio': '100679'}); fem = mq('chefia', **{'Sexo da pessoa responsável pelo domicílio': '100681'})
    add_ind('mulher_pct_chefia', 'Domicílios com uma mulher como pessoa responsável', '% Domicílios chefiados por mulheres', '% dos domicílios', 0, 2022, FONTE_T(9879), SIDRA_URL(9879),
            razao(fem, tot), razao(fem, tot), TXT_OF, num=fem, den=tot, descricao='Pessoa responsável é quem os moradores apontam como responsável pelo domicílio no Censo.')
    mono = mq('monoparental', **{'Presença de cônjuge da pessoa responsável e filhos da pessoa responsável ou do cônjuge': '72607', 'Sexo da pessoa responsável pelo domicílio': '100681'})
    add_ind('mulher_pct_mae_solo', 'Domicílios de mulher responsável sem cônjuge e com filhos', '% Mães solo responsáveis', '% dos domicílios', 0, 2022, FONTE_T(9882), SIDRA_URL(9882),
            razao(mono, tot), razao(mono, tot), TXT_OF, num=mono, den=tot, descricao='Domicílios em que a responsável é mulher, não há cônjuge e há filhos ou enteados: é o arranjo de quem cria os filhos sozinha.')
    # renda
    rpc_f = mq('renda_pc', v='13431', Sexo=M); rpc_h = mq('renda_pc', v='13431', Sexo=H)
    add_ind('mulher_renda_pc', 'Rendimento domiciliar per capita médio das mulheres', 'Renda per capita das mulheres', 'R$ por mês', 1, 2022, FONTE_T(10295), SIDRA_URL(10295),
            rpc_f, rpc_f, TXT_OF, descricao='Renda de todos os moradores do domicílio dividida pelo número de moradores, média entre as mulheres. Como a renda é dividida na casa, quase não muda entre mulheres e homens: a diferença aparece no rendimento do trabalho.')
    rt_f = mq('rend_trab', v='13536', Sexo=M); rt_h = mq('rend_trab', v='13536', Sexo=H)
    add_ind('mulher_rend_trab', 'Rendimento médio de todos os trabalhos das mulheres ocupadas', 'Rendimento do trabalho das mulheres', 'R$ por mês', 1, 2022, FONTE_T(10289), SIDRA_URL(10289),
            rt_f, rt_f, TXT_OF)
    add_ind('mulher_rend_trab_razao', 'Rendimento do trabalho das mulheres em relação ao dos homens', 'Rendimento delas / deles', '% do rendimento dos homens', 1, 2022, FONTE_T(10289), SIDRA_URL(10289),
            razao(rt_f, rt_h), razao(rt_f, rt_h), TXT_OF, descricao='100% seria igualdade. Abaixo de 100%, as mulheres ocupadas ganham menos que os homens ocupados, em média.')
    p_f = mq('ocupacao', v='140', Sexo=M); o_f = mq('ocupacao', v='696', Sexo=M); p_h = mq('ocupacao', v='140', Sexo=H); o_h = mq('ocupacao', v='696', Sexo=H)
    add_ind('mulher_ocupacao', 'Nível de ocupação das mulheres de 14 anos ou mais', '% Mulheres ocupadas', '% das mulheres de 14 anos ou mais', 1, 2022, FONTE_T(10268), SIDRA_URL(10268),
            razao(o_f, p_f), razao(o_f, p_f), TXT_OF, num=o_f, den=p_f, descricao='Mulheres que trabalharam na semana de referência do Censo, em relação a todas as mulheres de 14 anos ou mais. Trabalho doméstico e de cuidado sem pagamento não entra.')
    gap = {k: razao(o_h, p_h)[k] - razao(o_f, p_f)[k] for k in razao(o_f, p_f) if k in razao(o_h, p_h)}
    add_ind('mulher_gap_ocupacao', 'Diferença entre o nível de ocupação dos homens e o das mulheres', 'Diferença na ocupação', 'pontos percentuais', -1, 2022, FONTE_T(10268), SIDRA_URL(10268),
            gap, gap, TXT_OF, descricao='Quantos pontos percentuais a ocupação dos homens fica acima da das mulheres.')
    pv_t = mq('previdencia', Sexo=M, **{'Condição de contribuição para instituto de previdência oficial no trabalho principal': '15349'})
    pv_c = mq('previdencia', Sexo=M, **{'Condição de contribuição para instituto de previdência oficial no trabalho principal': '15350'})
    add_ind('mulher_previdencia', 'Mulheres ocupadas que contribuem para a previdência', '% Ocupadas com previdência', '% das mulheres ocupadas', 1, 2022, FONTE_T(10264), SIDRA_URL(10264),
            razao(pv_c, pv_t), razao(pv_c, pv_t), TXT_OF, num=pv_c, den=pv_t, descricao='Contribuir para o INSS ou outro instituto garante aposentadoria, licença-maternidade e auxílio-doença.')
    sm = lambda c: mq('salario_min', Sexo=M, **{'Classes de rendimento nominal mensal de todos os trabalhos': c})
    sm_t = sm('96177'); sm_1 = {k: sum(sm(c).get(k, 0) for c in ('99822', '99823', '99824')) for k in sm_t}
    add_ind('mulher_ate_1sm', 'Mulheres ocupadas que ganham até 1 salário mínimo no trabalho', '% Ocupadas com até 1 salário mínimo', '% das mulheres ocupadas', -1, 2022, FONTE_T(10292), SIDRA_URL(10292),
            razao(sm_1, sm_t), razao(sm_1, sm_t), TXT_OF, num=sm_1, den=sm_t)
    pb = lambda c: mq('pobreza', Sexo=M, **{'Classes de rendimento nominal mensal domiciliar per capita': c})
    pb_t = pb('9680'); pb_14 = pb('9681'); pb_12 = {k: pb_14.get(k, 0) + pb('9682').get(k, 0) for k in pb_t}
    add_ind('mulher_pobreza', 'Mulheres com renda domiciliar per capita de até meio salário mínimo', '% Mulheres na pobreza', '% das mulheres', -1, 2022, FONTE_T(10296), SIDRA_URL(10296),
            razao(pb_12, pb_t), razao(pb_12, pb_t), TXT_OF, num=pb_12, den=pb_t)
    add_ind('mulher_extrema_pobreza', 'Mulheres com renda domiciliar per capita de até um quarto de salário mínimo', '% Mulheres na extrema pobreza', '% das mulheres', -1, 2022, FONTE_T(10296), SIDRA_URL(10296),
            razao(pb_14, pb_t), razao(pb_14, pb_t), TXT_OF, num=pb_14, den=pb_t)
    rc_t = mq('roca', v='3739', Sexo=M); rc_r = mq('roca', v='13417', Sexo=M)
    add_ind('mulher_roca', 'Mulheres não ocupadas que trabalharam na roça ou na criação para alimentar a casa', '% Trabalho na roça para a casa', '% das mulheres de 10 anos ou mais não ocupadas', 0, 2022, FONTE_T(10269), SIDRA_URL(10269),
            razao(rc_r, rc_t), razao(rc_r, rc_t), TXT_OF, num=rc_r, den=rc_t, descricao='Trabalho na roça, criação de animais, pesca ou coleta para a alimentação da família, que o Censo não conta como ocupação.')
    # educação
    al = mq('alfab', Sexo=M)
    add_ind('mulher_alfab', 'Taxa de alfabetização das mulheres de 15 anos ou mais', '% Mulheres alfabetizadas', '%', 1, 2022, FONTE_T(9543), SIDRA_URL(9543), al, al, TXT_OF)
    ae = mq('anos_estudo', Sexo=M)
    add_ind('mulher_anos_estudo', 'Média de anos de estudo das mulheres de 25 anos ou mais', 'Anos de estudo das mulheres', 'anos', 1, 2022, FONTE_T(10062), SIDRA_URL(10062), ae, ae, TXT_OF)
    in_t = mq('instrucao', Sexo=M, **{'Nível de instrução': '120704'}); in_s = mq('instrucao', Sexo=M, **{'Nível de instrução': '99713'})
    add_ind('mulher_superior', 'Mulheres de 25 anos ou mais com ensino superior completo', '% Mulheres com superior', '% das mulheres de 25 anos ou mais', 1, 2022, FONTE_T(10061), SIDRA_URL(10061),
            razao(in_s, in_t), razao(in_s, in_t), TXT_OF, num=in_s, den=in_t)
    # identidade e deficiência
    rf_t = mq('raca_fem', **{'Cor ou raça': '95251'}); rf_n = {k: mq('raca_fem', **{'Cor ou raça': '2777'}).get(k, 0) + mq('raca_fem', **{'Cor ou raça': '2779'}).get(k, 0) for k in rf_t}
    add_ind('mulher_negras', 'Mulheres pretas e pardas na população feminina', '% Mulheres negras', '% das mulheres', 0, 2022, 'IBGE, Censo 2022 (Tabela 9606)', SIDRA_URL(9606),
            razao(rf_n, rf_t), razao(rf_n, rf_t), TXT_OF, num=rf_n, den=rf_t, descricao='Pretas e pardas, pela classificação do IBGE.')
    df_t = mq('deficiencia', Sexo=M, **{'Existência de deficiência': '46583'}); df_d = mq('deficiencia', Sexo=M, **{'Existência de deficiência': '58765'})
    add_ind('mulher_deficiencia', 'Mulheres de 2 anos ou mais com deficiência', '% Mulheres com deficiência', '% das mulheres de 2 anos ou mais', 0, 2022, FONTE_T(10130), SIDRA_URL(10130),
            razao(df_d, df_t), razao(df_d, df_t), TXT_OF, num=df_d, den=df_t)
    # nascimentos por idade da mãe (série)
    nasc = collections.defaultdict(dict)
    for l in MU['nasc_idade_mae']['linhas']:
        if l['v'] is None: continue
        loc = l['loc'] if l['loc'] in ('PE', 'BR') else l['loc']
        nasc[loc].setdefault(l['c']['p'], {})[l['c']['Idade da mãe na ocasião do parto']] = l['v']
    ult = max(int(a) for a in nasc['PE'])
    ado = {k: (s[str(ult)].get('5370', 0) + s[str(ult)].get('5414', 0)) for k, s in nasc.items() if str(ult) in s}
    tn = {k: s[str(ult)].get('0') for k, s in nasc.items() if str(ult) in s}
    serie_ado = {k: {a: round(100 * (v.get('5370', 0) + v.get('5414', 0)) / v['0'], 2) for a, v in s.items() if v.get('0')} for k, s in nasc.items()}
    ind = add_ind('mulher_maes_adolescentes', 'Nascidos vivos de mães com menos de 20 anos', '% Mães adolescentes', '% dos nascidos vivos', -1, ult, 'IBGE, Estatísticas do Registro Civil (Tabela 2612)', SIDRA_URL(2612),
                  razao(ado, tn), razao(ado, tn), 'Baixado direto do IBGE/SIDRA (Registro Civil), com a série de 2003 a %d.' % ult, num=ado, den=tn,
                  descricao='Partos de meninas e jovens de até 19 anos, pelo município de residência da mãe. Em municípios pequenos a porcentagem oscila muito de um ano para o outro.')
    series['mulher_maes_adolescentes'] = {k: s for k, s in serie_ado.items() if k != 'BR'}
    m15 = {k: s[str(ult)].get('5370', 0) for k, s in nasc.items() if str(ult) in s}
    add_ind('mulher_maes_menos15', 'Nascidos vivos de mães com menos de 15 anos', 'Mães com menos de 15 anos', 'nascimentos no ano', -1, ult, 'IBGE, Estatísticas do Registro Civil (Tabela 2612)', SIDRA_URL(2612),
            m15, {}, 'Baixado direto do IBGE/SIDRA (Registro Civil).', agregacao='extensivo',
            descricao='Toda gravidez antes dos 14 anos é tratada pela lei como resultado de estupro de vulnerável e exige proteção e notificação.')
    series['mulher_maes_menos15'] = {k: {a: v.get('5370', 0) for a, v in s.items()} for k, s in nasc.items() if k not in ('PE', 'BR')}
    # óbitos de mulheres
    ob = collections.defaultdict(lambda: collections.defaultdict(dict))
    for l in MU['obitos_fem']['linhas']:
        if l['v'] is None: continue
        ob[l['loc']][l['c']['p']][(l['c']['Natureza do óbito'], l['c']['Idade do(a) falecido(a)'])] = l['v']
    IDF = ('5959', '5966', '5967', '5968', '5969', '5970', '5971', '5972')
    ultob = max(int(a) for a in ob['PE'])
    fert = {k: {a: sum(v.get(('0', i), 0) for i in IDF) for a, v in s.items()} for k, s in ob.items()}
    nn = {k: {a: v.get(('99818', '0'), 0) for a, v in s.items()} for k, s in ob.items()}
    add_ind('mulher_obitos_fertil', 'Óbitos de mulheres de 10 a 49 anos (idade fértil)', 'Óbitos em idade fértil', 'óbitos no ano', 0, ultob, 'IBGE, Estatísticas do Registro Civil (Tabela 2654)', SIDRA_URL(2654),
            {k: s.get(str(ultob)) for k, s in fert.items()}, {}, 'Baixado direto do IBGE/SIDRA (Registro Civil), série desde 2003.', agregacao='extensivo',
            descricao='Todo óbito de mulher em idade fértil deve ser investigado pela vigilância para saber se foi morte materna.')
    series['mulher_obitos_fertil'] = {k: s for k, s in fert.items() if k not in ('PE', 'BR')}
    add_ind('mulher_obitos_nao_naturais', 'Óbitos de mulheres por causas não naturais (acidentes, agressões, suicídio)', 'Óbitos não naturais de mulheres', 'óbitos no ano', -1, ultob, 'IBGE, Estatísticas do Registro Civil (Tabela 2654)', SIDRA_URL(2654),
            {k: s.get(str(ultob)) for k, s in nn.items()}, {}, 'Baixado direto do IBGE/SIDRA (Registro Civil), série desde 2003.', agregacao='extensivo')
    series['mulher_obitos_nao_naturais'] = {k: s for k, s in nn.items() if k not in ('PE', 'BR')}
    # pirâmide e pares mulher x homem para os gráficos
    GR = ['0 a 4', '5 a 9', '10 a 14', '15 a 19', '20 a 24', '25 a 29', '30 a 34', '35 a 39', '40 a 44', '45 a 49', '50 a 54', '55 a 59', '60 a 64', '65 a 69', '70 a 74', '75 a 79', '80 a 84', '85 a 89', '90 a 94', '95 a 99', '100 ou mais']
    CG = '93070,93084,93085,93086,93087,93088,93089,93090,93091,93092,93093,93094,93095,93096,93097,93098,49108,49109,60040,60041,6653'.split(',')
    pir = collections.defaultdict(lambda: {'H': [0] * len(CG), 'M': [0] * len(CG)})
    for l in MU['piramide']['linhas']:
        k = l['loc']; s = 'H' if l['c']['Sexo'] == H else 'M'; i = CG.index(l['c']['Idade'])
        pir[k][s][i] = int(l['v'] or 0)
    mulher['piramide'] = {'grupos': GR, 'dados': dict(pir), 'fonte': 'IBGE, Censo 2022 (Tabela 9514)'}
    PAR = [('Renda per capita domiciliar (R$)', rpc_f, rpc_h, 10295, 1), ('Rendimento do trabalho (R$)', rt_f, rt_h, 10289, 1),
           ('Ocupadas na semana do Censo (%)', razao(o_f, p_f), razao(o_h, p_h), 10268, 1),
           ('Ocupadas que contribuem para a previdência (%)', razao(pv_c, pv_t), razao(mq('previdencia', Sexo=H, **{'Condição de contribuição para instituto de previdência oficial no trabalho principal': '15350'}), mq('previdencia', Sexo=H, **{'Condição de contribuição para instituto de previdência oficial no trabalho principal': '15349'})), 10264, 1),
           ('Alfabetizadas, 15 anos ou mais (%)', al, mq('alfab', Sexo=H), 9543, 1), ('Anos de estudo, 25 anos ou mais', ae, mq('anos_estudo', Sexo=H), 10062, 1),
           ('Superior completo, 25 anos ou mais (%)', razao(in_s, in_t), razao(mq('instrucao', Sexo=H, **{'Nível de instrução': '99713'}), mq('instrucao', Sexo=H, **{'Nível de instrução': '120704'})), 10061, 1),
           ('Com deficiência (%)', razao(df_d, df_t), razao(mq('deficiencia', Sexo=H, **{'Existência de deficiência': '58765'}), mq('deficiencia', Sexo=H, **{'Existência de deficiência': '46583'})), 10130, 0)]
    mulher['pares'] = [{'nome': n, 'tabela': t, 'sentido': s, 'M': {str(k): round(v, 2) for k, v in f.items()}, 'H': {str(k): round(v, 2) for k, v in h.items()}} for n, f, h, t, s in PAR]
    # população feminina e masculina (pesos da agregação feminina)
    mulher['pop'] = {str(k): {'M': sum(v['M']), 'H': sum(v['H'])} for k, v in pir.items()}

if SDS:
    POPF = {k: v['M'] for k, v in mulher.get('pop', {}).items()}
    b = SDS['bases']; ult_fato = SDS['ultimo_fato']
    ano_cheio = int(ult_fato[:4]) - (0 if ult_fato[5:] == '12-31' else 1)
    def serie_sds(base):
        s = collections.defaultdict(dict)
        for k, v in b[base]['ano'].items():
            c, a = k.split('|'); s[c][a] = v
        for c in [str(m) for m in geo_pk_para_cod.values()]:
            for a in range(2012, int(ult_fato[:4]) + 1): s[c].setdefault(str(a), 0)
        s['PE'] = dict(b[base]['ano_pe'])
        return s
    URL_SDS = 'https://www.sds.pe.gov.br/estatisticas/indicadores-criminais'
    FONTE_SDS = 'Secretaria de Defesa Social de Pernambuco (SDS-PE), microdados'
    TXT_SDS = 'Contado a partir dos microdados públicos da SDS-PE (vítimas do sexo feminino), atualizados até %s.' % ult_fato
    OFI = (CF or {}).get('sds') or {}
    def serie_oficial(chave):
        """Vítimas distintas por município e ano, da planilha anual oficial da SDS-PE (conferir_fontes.py)."""
        s = {c: dict(v) for c, v in OFI[chave]['anual'].items()}
        for c in [str(m) for m in geo_pk_para_cod.values()]: s.setdefault(c, {})
        return s
    if 'vd' in OFI:
        # Os microdados têm uma linha por vítima e por crime: a mesma mulher aparece de novo se o boletim tem ameaça e lesão.
        # A contagem oficial da SDS-PE (desde março de 2026) é de vítimas distintas; vale ela.
        vd = serie_oficial('vd'); ano_cheio = OFI['vd']['ate']
        FONTE_VD = 'Secretaria de Defesa Social de Pernambuco (SDS-PE), vítimas por município'
        TXT_VD = ('Conferido com a planilha anual oficial da SDS-PE por município (vítimas distintas em ocorrências consumadas, até %d). '
                  'Antes a sala contava as linhas dos microdados, em que a mesma vítima aparece uma vez por crime: em 2025 isso dava 34%% a mais no estado '
                  '(Tabira: %d registros para %d vítimas).') % (ano_cheio, b['violencia_domestica']['ano'].get('2614600|%d' % ano_cheio, 0), vd['2614600'].get(str(ano_cheio), 0))
    else:
        vd = serie_sds('violencia_domestica'); FONTE_VD = FONTE_SDS; TXT_VD = TXT_SDS
    cnt = {c: s.get(str(ano_cheio), 0) for c, s in vd.items() if c != 'PE'}
    den = {c: POPF[c] for c in cnt if POPF.get(c)}
    add_ind('mulher_vd_taxa', 'Mulheres vítimas de violência doméstica e familiar, por 10 mil mulheres', 'Violência doméstica (taxa)', 'vítimas por 10 mil mulheres', 0, ano_cheio, FONTE_VD, URL_SDS,
            {c: 10000 * cnt[c] / den[c] for c in den}, {'PE': 10000 * vd['PE'].get(str(ano_cheio), 0) / POPF['PE']}, TXT_VD + ' Taxa sobre a população feminina do Censo 2022.',
            num={int(c): v for c, v in cnt.items()}, den={int(c): v for c, v in den.items()}, fator=10000,
            descricao='Registros policiais de violência doméstica e familiar contra a mulher (Lei Maria da Penha) pelo município do fato. Mede o que chega à polícia: onde há mais confiança e mais serviço, aparecem mais registros.')
    series['mulher_vd_taxa'] = {c: {a: round(10000 * v / (POPF[c] if c in POPF else POPF['PE']), 2) for a, v in s.items() if int(a) <= ano_cheio} for c, s in vd.items() if c in POPF or c == 'PE'}
    add_ind('mulher_vd_vitimas', 'Mulheres vítimas de violência doméstica e familiar (registros policiais)', 'Violência doméstica (vítimas)', 'vítimas no ano', 0, ano_cheio, FONTE_VD, URL_SDS,
            {int(c): v for c, v in cnt.items()}, {}, TXT_VD, agregacao='extensivo',
            descricao='Mulheres distintas vítimas de violência doméstica e familiar em ocorrências consumadas, pelo município do fato. Uma mulher que sofreu dois crimes no mesmo boletim conta uma vez.')
    series['mulher_vd_vitimas'] = {c: {a: v for a, v in s.items()} for c, s in vd.items() if c != 'PE'}
    if 'estupro' in OFI:
        es = serie_oficial('estupro')
        es_mic = serie_sds('estupro')
        ndif = sum(1 for c in es if c != 'PE' and es[c].get(str(ano_cheio), 0) != es_mic.get(c, {}).get(str(ano_cheio), 0))
        TXT_ES = ('Conferido com a planilha anual oficial da SDS-PE por município (vítimas distintas, até %d). Em %d município(s) os microdados davam 1 vítima a mais em %d; vale o oficial.'
                  % (ano_cheio, ndif, ano_cheio)) if ndif else 'Igual à planilha anual oficial da SDS-PE por município (vítimas distintas, até %d).' % ano_cheio
    else:
        es = serie_sds('estupro'); TXT_ES = TXT_SDS
    add_ind('mulher_estupro', 'Mulheres e meninas vítimas de estupro, incluindo estupro de vulnerável (registros policiais)', 'Estupros de mulheres e meninas', 'vítimas no ano', 0, ano_cheio, FONTE_VD if 'estupro' in OFI else FONTE_SDS, URL_SDS,
            {int(c): s.get(str(ano_cheio), 0) for c, s in es.items() if c != 'PE'}, {}, TXT_ES, agregacao='extensivo',
            descricao='Números pequenos: um caso a mais muda muito. A subnotificação de violência sexual é alta.')
    series['mulher_estupro'] = {c: s for c, s in es.items() if c != 'PE'}
    mv = serie_sds('mvi')
    for c in mv:
        for a in range(2004, 2012): mv[c].setdefault(str(a), 0)
    TXT_MV = TXT_SDS
    if 'mvi_total' in OFI:
        TXT_MV += ' A planilha oficial da SDS-PE por município traz só o total (homens e mulheres); o total dos microdados confere com ela de 2004 a %d.' % OFI['mvi_total']['ate']
    add_ind('mulher_mvi', 'Mulheres vítimas de mortes violentas intencionais (homicídio, feminicídio, latrocínio e outras)', 'Mortes violentas de mulheres', 'vítimas no ano', -1, ano_cheio, FONTE_SDS, URL_SDS,
            {int(c): s.get(str(ano_cheio), 0) for c, s in mv.items() if c != 'PE'}, {}, TXT_MV, agregacao='extensivo')
    series['mulher_mvi'] = {c: {a: v for a, v in s.items() if int(a) >= 2004} for c, s in mv.items() if c != 'PE'}
    if 'vd' in OFI:
        for s_ in ('mulher_vd_taxa', 'mulher_vd_vitimas'): verif[s_]['status'] = 'corrigido'
    if 'estupro' in OFI: verif['mulher_estupro']['status'] = 'corrigido' if ndif else 'conferido'
    if 'mvi_total' in OFI: verif['mulher_mvi']['status'] = 'conferido'
    def por_mun(base, campo):
        o = collections.defaultdict(dict)
        for k, v in b[base][campo].items():
            c, g = k.split('|'); o[c][g] = v
        return dict(o)
    mulher['violencia'] = {'ultimo_fato': ult_fato, 'ano_cheio': ano_cheio, 'fonte': FONTE_SDS, 'url': URL_SDS,
                           'vd_natureza': por_mun('violencia_domestica', 'grupo'), 'vd_idade': por_mun('violencia_domestica', 'idade'),
                           'estupro_tipo': por_mun('estupro', 'grupo'), 'mvi_tipo': por_mun('mvi', 'grupo'),
                           'desde': {'vd_natureza': 2023, 'vd_idade': 2023, 'estupro_tipo': 2023, 'mvi_tipo': 2015},
                           'pe': {'vd': vd['PE'], 'estupro': es['PE'], 'mvi': mv['PE']}}

# ---------------------------------------------------------------- AdaptaBrasil (risco climático)
AD = ler(O('adapta.json')) if os.path.exists(O('adapta.json')) else None
adapta_saida = None
if AD:
    ARV = {n['id']: n for n in AD['arvore']}
    com = set(int(i) for i in AD['dados'])
    manter = set()
    for i in com:
        while i is not None and i not in manter:
            manter.add(i); i = (ARV.get(i) or {}).get('pai')
    nos = [ {k: v for k, v in ARV[i].items() if k != 'tem'} for i in sorted(manter) if i in ARV]
    for n in nos:
        n['nome'] = n['nome'].strip(); n['cenarios'] = ARV[n['id']].get('tem', [])
    adapta_saida = {'gerado_em': date.today().isoformat(), 'fonte': AD['fonte'], 'url': AD['url'], 'setores': AD['setores'],
                    'cenarios': {'49': 'Otimista (SSP2-4.5)', '50': 'Pessimista (SSP5-8.5)'}, 'arvore': nos,
                    'dados': {i: {k: {c: v[0] for c, v in vals.items()} for k, vals in d.items()} for i, d in AD['dados'].items()},
                    'classes': {i: {k: {c: v[1] for c, v in vals.items()} for k, vals in d.items()} for i, d in AD['dados'].items()},
                    'pe': AD['pe']}
    # os índices de risco por setor (nível 2) entram também nos indicadores principais
    projecoes = {}
    CURTO_AD = {2: 'Risco de estresse hídrico', 5001: 'Risco à segurança alimentar', 5048: 'Risco ao acesso a alimentos', 10001: 'Risco ao acesso à energia',
                10024: 'Risco à oferta de energia', 50001: 'Risco de malária', 50030: 'Risco de leishmaniose tegumentar', 50055: 'Risco de leishmaniose visceral',
                50076: 'Risco de arboviroses', 60001: 'Risco de deslizamentos', 60041: 'Risco de inundações e enxurradas', 90001: 'Risco à integridade do bioma'}
    for n in nos:
        if n['nivel'] != 2 or str(n['id']) not in AD['dados']: continue
        d = AD['dados'][str(n['id'])]
        pres = sorted(k for k in d if k.endswith('|'))
        if not pres: continue
        k0 = pres[0]; ano0 = int(k0.split('|')[0])
        setor = AD['setores'].get(str(n['setor']), '')
        slug = 'adapta_%d' % n['id']
        add_ind(slug, n['titulo'] or n['nome'], CURTO_AD.get(n['id'], n['nome']), 'índice de 0 a 1', -1 if n['pessimista'] == 1 else 1, ano0, 'AdaptaBrasil MCTI', AD['url'],
                {int(c): v[0] for c, v in d[k0].items()}, {'PE': AD['pe'][str(n['id']) + '|' + k0][0]},
                'Baixado direto do AdaptaBrasil MCTI. A referência de PE é a média simples dos municípios do estado.', tema='adapta',
                descricao=(setor + '. ' if setor else '') + n['desc'] + ' Quanto mais perto de 1, ' + ('maior o risco.' if n['pessimista'] == 1 else 'melhor.'))
        IND[slug]['adapta_id'] = n['id']
        projecoes[slug] = {k: {c: v[0] for c, v in vv.items()} for k, vv in d.items() if not k.endswith('|')}

# ---------------------------------------------------------------- conferência com TabNet, SIDRA, IDSC e SDS (conferencia.json)
# Gerado por conferir_fontes.py. Onde a fonte oficial diverge, vale o número oficial; a sala mostra o que mudou.
TABNET = 'http://tabnet.datasus.gov.br/cgi/deftohtm.exe?'
def br(x, casas=2): return ('%.*f' % (casas, x)).replace('.', ',')
def nomes(cods): return ', '.join(NOME_MUN[int(c)] for c in cods)
NOME_MUN = {int(it['pk']): it['nm_municip'] for it in D['itens'] if it['model'] == 'ibge.municipio'}
PAJ_COD = [str(c) for c in geo_pk_para_cod.values()]
if CF:
    POPC = {str(k): v for k, v in S['sidra_pop_2022'].items() if isinstance(k, int)}
    dia = '/'.join(reversed(CF['gerado_em'].split('-')))
    # SINAN 2022: casos por município de residência; município sem caso é 0, não "sem dado"
    for slug, x in CF['sinan'].items():
        if slug not in valores: continue
        antes = valores[slug]
        novos = {c: round(1e5 * n / POPC[c], 4) for c, n in x['casos'].items()}
        zeros = [c for c in novos if c not in antes]
        mud = [c for c in novos if c in antes and abs(antes[c] - novos[c]) > 0.01]
        valores[slug] = novos
        comp[slug] = {c: {'notificacoes': x['casos'][c], 'populacao_referencia': POPC[c]} for c in novos}
        refs[slug] = {'PE': round(1e5 * x['PE'] / 9058931, 4), 'BR': round(1e5 * x['BR'] / 203080756, 4)}
        IND[slug]['url'] = x['tabnet']
        tx = 'Refeito com o TabNet/SINAN em %s (casos de 2022 por município de residência, população do Censo 2022).' % dia
        if mud: tx += ' Mudou em %s: a base atual do SINAN tem outro número de casos que a base de origem.' % nomes(mud)
        if zeros: tx += (' %s não tiveram casos' % nomes(zeros) if len(zeros) <= 4 else ' %d municípios não tiveram casos' % len(zeros)) + ': agora aparecem com 0, e não como "sem dado".'
        tx += ' A referência de PE e do Brasil agora é a taxa do estado e do país no TabNet.'
        verif[slug] = {'status': 'corrigido' if (mud or zeros) else 'conferido', 'texto': tx}
    # Homicídios 2024 (SIM): municípios sem óbito por agressão passam a 0
    if 'taxa_homicidios' in valores:
        h = CF['homicidios']['obitos']; z = [c for c, n in h.items() if n == 0 and c not in valores['taxa_homicidios']]
        for c in z: valores['taxa_homicidios'][c] = 0.0
        IND['taxa_homicidios']['url'] = 'https://www.ipea.gov.br/atlasviolencia/'
        verif['taxa_homicidios'] = {'status': 'corrigido' if z else 'conferido', 'texto':
            'Conferido com o SIM no TabNet em %s: os óbitos por agressão e intervenção legal de 2024 por residência batem com as taxas (Tabira %d, Solidão %d, Serra Talhada %d) sobre a população estimada de 2024.%s Em municípios pequenos, um homicídio muda muito a taxa.'
            % (dia, h['2614600'], h['2614402'], h['2613909'], (' %s não tiveram homicídio em 2024: agora aparecem com 0.' % nomes(z)) if z else '')}
    # CNES dez/2022: estabelecimentos (todos os cadastrados, públicos e privados)
    if 'cnes_estab_por_mil' in valores:
        q = CF['cnes_estab']['quantidade']
        antes = comp.get('cnes_estab_por_mil', {})
        valores['cnes_estab_por_mil'] = {c: round(1000 * n / POPC[c], 4) for c, n in q.items()}
        comp['cnes_estab_por_mil'] = {c: {'quantidade': n, 'populacao_referencia': POPC[c]} for c, n in q.items()}
        refs['cnes_estab_por_mil'] = {'PE': round(1000 * CF['cnes_estab']['PE'] / 9058931, 4), 'BR': round(1000 * CF['cnes_estab']['BR'] / 203080756, 4)}
        IND['cnes_estab_por_mil'].update({'url': CF['cnes_estab']['tabnet'], 'descricao': 'Todos os estabelecimentos de saúde cadastrados no CNES no município (públicos e privados, incluindo consultórios), por mil habitantes, em dezembro de 2022.'})
        verif['cnes_estab_por_mil'] = {'status': 'corrigido', 'texto': 'Trocado pela contagem oficial do TabNet/CNES de dezembro de 2022 (todos os estabelecimentos). A base de origem contava menos: Tabira %s, agora %d; Serra Talhada %s, agora %d.'
            % (antes.get('2614600', {}).get('quantidade', '?'), q['2614600'], antes.get('2613909', {}).get('quantidade', '?'), q['2613909'])}
    for slug, k, rot in (('cnes_medicos_por_mil', 'medicos', 'médicos'), ('cnes_enfermeiros_por_mil', 'enfermeiros', 'enfermeiros'), ('cnes_dentistas_por_mil', 'dentistas', 'dentistas')):
        if slug not in valores: continue
        t = CF['cnes_prof'][k]
        sala = {c: round(valores[slug][c] * POPC[c] / 1000) for c in ('2614600', '2614402', '2613909') if c in valores[slug]}
        igual = sum(1 for c, n in t.items() if c in valores[slug] and abs(valores[slug][c] * POPC[c] / 1000 - n) < 0.6)
        verif[slug] = {'status': 'divergente' if igual < 15 else 'conferido', 'texto':
            ('O TabNet/CNES (profissionais, indivíduos, dez/2022) dá números menores: Tabira %d %s (aqui %d), Solidão %d (aqui %d), Serra Talhada %d (aqui %d). '
             'A base de origem conta cada profissional com vínculo no município, inclusive quem atende em mais de um; o TabNet agrupa de outro jeito. Use com cautela.')
            % (t['2614600'], rot, sala.get('2614600', 0), t['2614402'], sala.get('2614402', 0), t['2613909'], sala.get('2613909', 0)) if igual < 15 else
            'Igual ao TabNet/CNES (profissionais, indivíduos, dez/2022) em %d dos 17 municípios.' % igual}
        IND[slug]['url'] = CF['cnes_prof']['tabnet']
    for slug in ('cnes_leitos_por_mil', 'cnes_leitos_sus_por_mil'):
        if slug in valores:
            verif[slug] = {'status': 'conferido', 'texto': 'Igual ao TabNet/CNES (leitos de internação, dezembro de 2022) nos 17 municípios, conferido em %s.' % dia}
            IND[slug]['url'] = TABNET + 'cnes/cnv/leiintpe.def'
    # % de mulheres (Censo 2022, Tabela 9514)
    if 'censo22_pct_mulheres' in valores:
        v = CF['pct_mulheres']['valores']; antes = valores['censo22_pct_mulheres']
        mud = [c for c in PAJ_COD if c in antes and abs(antes[c] - v[c]) > 0.01]
        valores['censo22_pct_mulheres'] = {c: v[c] for c in PAJ_COD}
        refs['censo22_pct_mulheres'] = {'PE': v['PE'], 'BR': v['BR']}
        IND['censo22_pct_mulheres'].update({'url': 'https://sidra.ibge.gov.br/tabela/9514', 'fonte': 'IBGE, Censo 2022, Tabela 9514'})
        verif['censo22_pct_mulheres'] = {'status': 'corrigido' if mud else 'conferido', 'texto': (
            'Conferido com o IBGE (Tabela 9514). ' + '; '.join('%s estava com %s, o oficial é %s' % (NOME_MUN[int(c)], br(antes[c]), br(v[c])) for c in mud) + '.') if mud
            else 'Igual ao IBGE (Tabela 9514) nos 17 municípios.'}
    # Pesquisa Urbanística do Entorno (Censo 2022): moradores em setores selecionados
    for slug, x in CF['entorno'].items():
        if slug not in valores: continue
        v = x['valores']; antes = valores[slug]
        mud = [c for c in PAJ_COD if c in antes and abs(antes[c] - v[c]) > 0.06]
        valores[slug] = {c: v[c] for c in PAJ_COD if c in v}
        refs[slug] = {'PE': v['PE'], 'BR': v['BR']}
        IND[slug]['url'] = 'https://sidra.ibge.gov.br/tabela/%d' % x['tabela']
        verif[slug] = {'status': 'corrigido' if mud else 'conferido', 'texto': 'Conferido com o IBGE (Tabela %d, moradores em setores da Pesquisa do Entorno): igual nos municípios%s. As referências de PE e do Brasil foram refeitas com a mesma tabela.'
            % (x['tabela'], (' exceto %s, corrigido' % nomes(mud)) if mud else '')}
    # IDSC-BR: edição mais recente
    if 'idsc' in valores:
        x = CF['idsc']; ed = str(x['edicao']); ant = str(IND['idsc']['ano'])
        iguais = sum(1 for c, s_ in x['serie'].items() if c in valores['idsc'] and abs(s_.get(ant, -1) - valores['idsc'][c]) < 0.01)
        valores['idsc'] = {c: s_[ed] for c, s_ in x['serie'].items() if ed in s_}
        series['idsc'] = {c: {a: v for a, v in s_.items()} for c, s_ in x['serie'].items()}
        refs['idsc'] = {'PE': x['PE'], 'BR': x['BR']}
        IND['idsc']['ano'] = int(ed)
        verif['idsc'] = {'status': 'corrigido' if ed != ant else 'conferido', 'texto': ('A edição %s conferia com o painel do IDSC-BR em %d dos 17 municípios; atualizado para a edição %s, com a série desde 2015. ' % (ant, iguais, ed) if ed != ant else 'Igual ao painel do IDSC-BR. ')
            + 'Referência de PE e do Brasil: média simples dos municípios.'}
if 'queimadas25_focos_calor' in valores:
    verif['queimadas25_focos_calor'] = {'status': 'conferido', 'texto': 'Igual à contagem de focos do satélite de referência do INPE em 2025 (BDQueimadas, arquivo anual), nos 17 municípios.'}
if 'ibp' in valores:
    verif['ibp'] = {'status': 'nao_conferido', 'texto': 'Não deu para conferir: a base municipal do IBP é entregue pelo CIDACS/Fiocruz mediante cadastro. É do Censo 2010 e não terá atualização.'}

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
    'sinasc_taxa_natalidade': ('conferido', 'Igual ao Sinasc no TabNet (nascidos vivos de 2022 por residência da mãe) nos 17 municípios. Também bate com o Registro Civil do IBGE (Tabira 369 e 368; Solidão 75 e 74).'),
    'sim_taxa_mortalidade_geral': ('conferido', 'Igual ao SIM no TabNet (óbitos de 2022 por residência) nos 17 municípios. Próximo do Registro Civil do IBGE (Tabira 238 e 229; Solidão 43 e 40).'),
    'sinasc_pct_baixo_peso': ('conferido', 'Igual ao Sinasc no TabNet (nascidos com menos de 2,5 kg em 2022) nos 17 municípios. Em municípios pequenos o percentual oscila muito (Solidão: 11 de 75).'),
    'sih_internacoes_sus_por_mil': ('conferido', 'Igual ao SIH no TabNet (internações de janeiro a dezembro de 2022 por residência) nos 17 municípios.'),
    'sih_letalidade_hospitalar': ('conferido', 'Igual ao SIH no TabNet (óbitos sobre internações em 2022) nos 17 municípios.'),
    'censo2010_populacao': ('conferido', 'Igual ao Censo 2010 do IBGE (SIDRA) nos 17 municípios.'),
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
                 'ibp': 'Não deu para conferir: a base municipal do IBP é entregue pelo CIDACS/Fiocruz mediante cadastro. É do Censo 2010 e não terá atualização.', 'entorno22_pct_sem_iluminacao_publica': 'Ainda não conferido com a tabela do entorno do IBGE.',
                 'entorno22_pct_sem_calcada': 'Ainda não conferido com a tabela do entorno do IBGE.', 'entorno22_pct_sem_arborizacao': 'Ainda não conferido com a tabela do entorno do IBGE.'}
for i in indicadores:
    if i['verificacao']['status'] == 'nao_conferido' and i['slug'] in NAO_CONF_NOTA: i['verificacao']['texto'] = NAO_CONF_NOTA[i['slug']]
retirados = [{'slug': s, **v} for s, v in verif.items() if v['status'] == 'retirado']

PADRAO_MULHER = ['mulher_pct_chefia', 'mulher_rend_trab_razao', 'mulher_ocupacao', 'mulher_pobreza', 'mulher_vd_taxa', 'mulher_maes_adolescentes', 'mulher_alfab', 'mulher_previdencia']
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
def tel_institucional(t):
    """Só telefone fixo: número de celular no cadastro pode ser de uma pessoa, e a sala não publica dado pessoal."""
    t = (t or '').strip()
    return '' if re.search(r'(?<!\d)9\d{3,4}[-\s]?\d{4}', t) else t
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
        e = eq[k] = {'nome': it['nome'].strip(), 'cat': cat, 'ofertas': [], 'mun': cod, 'end': end, 'tel': tel_institucional(it.get('telefone')), 'x': round(x, 5), 'y': round(y, 5)}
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
if MU: lista_fontes.append({'nome': 'IBGE, Censo 2022 e Registro Civil: tabelas com recorte de sexo (SIDRA)', 'url': 'https://sidra.ibge.gov.br/', 'uso': '%d indicadores da Sala Pajeú Mulher, pirâmide etária e comparação entre mulheres e homens' % sum(1 for i in indicadores if i['tema'] == 'mulher' and i['fonte'].startswith('IBGE'))})
if SDS: lista_fontes.append({'nome': 'Secretaria de Defesa Social de Pernambuco (SDS-PE), planilhas anuais por município e microdados de violência doméstica, estupro e mortes violentas', 'url': 'https://www.sds.pe.gov.br/estatisticas/indicadores-criminais', 'uso': 'Violência contra a mulher por município, de 2012 a ' + SDS['ultimo_fato'][:4] + ' (só vítimas do sexo feminino). Os totais por ano vêm das planilhas oficiais de vítimas distintas; os microdados dão só a divisão por tipo de crime e idade.'})
if CF: lista_fontes.append({'nome': 'DATASUS TabNet (SINAN, SIM, Sinasc, SIH e CNES)', 'url': 'http://tabnet.datasus.gov.br/', 'uso': 'Conferência e correção dos indicadores de saúde por município, em ' + '/'.join(reversed(CF['gerado_em'].split('-')))})
if AD: lista_fontes.append({'nome': 'AdaptaBrasil MCTI', 'url': AD['url'], 'uso': '%d índices e indicadores de risco climático do Pajeú, com projeções para 2030 e 2050' % len(AD['dados'])})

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
    'municipios': municipios, 'destaques': DESTAQUES, 'temas': [{'chave': k, 'nome': n} for k, n in TEMAS], 'padrao': PADRAO, 'padrao_mulher': [s for s in PADRAO_MULHER if s in IND],
    'indicadores': indicadores, 'valores': dict(valores, **AUX), 'projecoes': projecoes if AD else {}, 'mulher': mulher, 'series': series, 'retirados': retirados, 'conferencia': conferencia, 'componentes': comp, 'referencias': refs,
    'equipamentos': equipamentos,
    'eixos': eixos, 'ods': ODS_NOME, 'trilha': trilha, 'etapas': {str(k): v for k, v in etapas.items()}, 'territorios': territorios,
    'estudos': CUR['estudos'], 'contexto': CUR['contexto'], 'linha_tempo': sorted(CUR['linha_tempo'], key=lambda e: e['data']),
    'fontes': lista_fontes,
    'cargas': {'indicadores': max((c['concluida_em'] or '')[:10] for c in A['cargas']) if A['cargas'] else '', 'curadoria': CUR['levantado_em'], 'montagem': hoje},
}
bruto = json.dumps(saida, ensure_ascii=False)
if EXTRA:
    for b_ in (bruto, json.dumps(adapta_saida or {}, ensure_ascii=False)):
        assert not re.search('|'.join(re.escape(t.strip()) for t in EXTRA), b_, re.I), 'referência a sistema de origem nos dados públicos'
os.makedirs(args.saida, exist_ok=True)
with open(os.path.join(args.saida, 'pajeu.json'), 'w', encoding='utf-8') as f:
    json.dump(saida, f, ensure_ascii=False, separators=(',', ':'))
if adapta_saida:
    with open(os.path.join(args.saida, 'pajeu-adapta.json'), 'w', encoding='utf-8') as f:
        json.dump(adapta_saida, f, ensure_ascii=False, separators=(',', ':'))
with open(os.path.join(args.saida, 'pajeu-setores.json'), 'w', encoding='utf-8') as f:
    json.dump({'gerado_em': hoje, 'fonte': 'IBGE, Censo Demográfico 2022: malha e agregados por setor censitário e por bairro', 'setores': setores, 'bairros': bairros}, f, ensure_ascii=False, separators=(',', ':'))
print('municípios', len(municipios), '| indicadores', len(indicadores), '| equipamentos', len(equipamentos), '| setores', len(setores), '| bairros', len(bairros),
      '| ações do plano', sum(len(t['plano']) for t in territorios))
for nome in ('pajeu.json', 'pajeu-setores.json', 'pajeu-adapta.json'):
    print(nome, os.path.getsize(os.path.join(args.saida, nome)) // 1024, 'KB')
