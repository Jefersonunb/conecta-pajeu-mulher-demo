#!/usr/bin/env python3
"""Baixa das fontes oficiais os números usados para conferir e corrigir a Sala de Cooperação Social do Pajeú.

Uso: python3 baixar_oficiais.py --saida PASTA_DE_ORIGEM   (grava oficial.json)

Fontes (todas públicas, sem chave):
  - IBGE SIDRA, API de valores (apisidra.ibge.gov.br): Censo 2022, resultados do universo
  - IBGE Cidades, API de indicadores (servicodados.ibge.gov.br/api/v1/pesquisas): séries municipais
    de PIB per capita, mortalidade infantil, Ideb e população estimada
  - IBGE, API de malhas (servicodados.ibge.gov.br/api/v3/malhas): limites municipais atuais
"""
import argparse, json, subprocess, time
from datetime import date

ap = argparse.ArgumentParser(); ap.add_argument('--saida', required=True)
A = ap.parse_args()

MUN = [2600104, 2602506, 2603405, 2603900, 2605608, 2606903, 2607109, 2607703, 2611533, 2612471, 2612802, 2613602, 2613909, 2614402, 2614600, 2615706, 2615904]
LISTA = ','.join(map(str, MUN))

def baixar(url, tentativas=3):
    for t in range(tentativas):
        r = subprocess.run(['curl', '-sg', '-m', '90', url], capture_output=True, text=True)
        if r.returncode == 0 and r.stdout.strip().startswith(('[', '{')):
            return json.loads(r.stdout)
        time.sleep(3)
    raise RuntimeError('falhou: ' + url)

def sidra(tabela, resto):
    """Valores de uma tabela do SIDRA para os 17 municípios, Pernambuco e Brasil."""
    out = {}
    for nivel in ('n6/' + LISTA, 'n3/26', 'n1/all'):
        for r in baixar(f'https://apisidra.ibge.gov.br/values/t/{tabela}/{nivel}/{resto}')[1:]:
            loc = r['D1C'] if r['NC'] == '6' else ('PE' if r['NC'] == '3' else 'BR')
            cats = tuple(r[k] for k in sorted(r) if k.startswith('D') and k.endswith('C') and k not in ('D1C', 'D3C'))
            v = 0.0 if r['V'] == '-' else (float(r['V']) if r['V'] not in ('...', '..', 'X', '') else None)
            out.setdefault(loc, {})[cats] = v
    return out

def soma(dados, *chaves):
    res = {}
    for loc, d in dados.items():
        vs = [d.get(k) for k in chaves]
        res[loc] = None if any(v is None for v in vs) else round(sum(vs), 4)
    return res

def unico(dados):
    return {loc: (list(d.values())[0] if len(d) == 1 else None) for loc, d in dados.items()}

# chave da categoria = (variável, classificações...) na ordem D2C, D4C, D5C...
CENSO = {}
CENSO['censo22_pct_agua_rede'] = dict(valores=soma(sidra(6803, 'v/1000381/p/2022/c1821/72144'), ('1000381', '72144')),
    nome='Domicílios com água da rede geral como forma principal de abastecimento (Censo 2022)', unidade='% dos domicílios', fonte='IBGE, Censo 2022, Tabela 6803', ano=2022)
CENSO['censo22_pct_esgoto_adequado'] = dict(valores=soma(sidra(6805, 'v/1000381/p/2022/c11558/46290'), ('1000381', '46290')),
    nome='Domicílios com esgoto por rede geral, rede pluvial ou fossa ligada à rede (Censo 2022)', unidade='% dos domicílios', fonte='IBGE, Censo 2022, Tabela 6805', ano=2022)
CENSO['censo22_pct_lixo_coletado'] = dict(valores=soma(sidra(6892, 'v/1000381/p/2022/c67/2520'), ('1000381', '2520')),
    nome='Domicílios com lixo coletado (Censo 2022)', unidade='% dos domicílios', fonte='IBGE, Censo 2022, Tabela 6892', ano=2022)
CENSO['censo22_pct_internet'] = dict(valores=soma(sidra(9936, 'v/1000381/p/2022/c2072/77585/c63/95826/c125/2932'), ('1000381', '77585', '95826', '2932')),
    nome='Domicílios com conexão à internet (Censo 2022)', unidade='% dos domicílios', fonte='IBGE, Censo 2022, Tabela 9936', ano=2022)
pob = sidra(10296, 'v/1013604/p/2022/c2/6794/c86/95251/c386/9681,9682')
CENSO['censo22_pct_extrema_pobreza'] = dict(valores=soma(pob, ('1013604', '6794', '95251', '9681')),
    nome='Moradores com renda domiciliar per capita de até 1/4 de salário mínimo (Censo 2022)', unidade='% dos moradores', fonte='IBGE, Censo 2022, Tabela 10296', ano=2022)
CENSO['censo22_pct_pobreza'] = dict(valores=soma(pob, ('1013604', '6794', '95251', '9681'), ('1013604', '6794', '95251', '9682')),
    nome='Moradores com renda domiciliar per capita de até 1/2 salário mínimo (Censo 2022)', unidade='% dos moradores', fonte='IBGE, Censo 2022, Tabela 10296', ano=2022)
CENSO['censo22_pct_alfabetizados'] = dict(valores=soma(sidra(9542, 'v/1000950/p/2022/c59/1023/c2/6794/c86/95251/c287/100362'), ('1000950', '1023', '6794', '95251', '100362')),
    nome='Taxa de alfabetização das pessoas de 15 anos ou mais (Censo 2022)', unidade='% das pessoas de 15 anos ou mais', fonte='IBGE, Censo 2022, Tabela 9542', ano=2022)
raca = sidra(9605, 'v/1000093/p/2022/c86/2777,2779,2780')
CENSO['censo22_pct_pretos_pardos'] = dict(valores=soma(raca, ('1000093', '2777'), ('1000093', '2779')),
    nome='População preta ou parda (Censo 2022)', unidade='% da população', fonte='IBGE, Censo 2022, Tabela 9605', ano=2022)
CENSO['censo22_pct_indigena'] = dict(valores=soma(raca, ('1000093', '2780')),
    nome='População de cor ou raça indígena (Censo 2022)', unidade='% da população', fonte='IBGE, Censo 2022, Tabela 9605', ano=2022)
CENSO['censo22_pct_deficiencia'] = dict(valores=unico(sidra(10125, 'v/13403/p/2022/c2/6794/c58/95253')),
    nome='Pessoas de 2 anos ou mais com deficiência (Censo 2022)', unidade='% das pessoas de 2 anos ou mais', fonte='IBGE, Censo 2022, Tabela 10125', ano=2022)
renda = sidra(10295, 'v/13431,13534/p/2022/c2/6794/c86/95251/c58/95253')
CENSO['censo22_renda_percapita'] = dict(valores=soma(renda, ('13431', '6794', '95251', '95253')),
    nome='Rendimento domiciliar per capita médio (Censo 2022)', unidade='R$ por mês', fonte='IBGE, Censo 2022, Tabela 10295', ano=2022)
CENSO['censo22_renda_mediana'] = dict(valores=soma(renda, ('13534', '6794', '95251', '95253')),
    nome='Rendimento domiciliar per capita mediano (Censo 2022)', unidade='R$ por mês', fonte='IBGE, Censo 2022, Tabela 10295', ano=2022, novo=True)
CENSO['censo22_pct_urbano'] = dict(valores=soma(sidra(9923, 'v/1000093/p/2022/c1/1'), ('1000093', '1')),
    nome='População que mora em área urbana (Censo 2022)', unidade='% da população', fonte='IBGE, Censo 2022, Tabela 9923', ano=2022)
CENSO['censo22_domicilios'] = dict(valores=soma(sidra(6803, 'v/381/p/2022/c1821/72129'), ('381', '72129')),
    nome='Domicílios particulares permanentes ocupados (Censo 2022)', unidade='domicílios', fonte='IBGE, Censo 2022, Tabela 6803', ano=2022)

# séries do IBGE Cidades (localidades com código de 6 dígitos)
COD6 = {str(c)[:6]: c for c in MUN}
SERIES = {47001: 'pib_percapita', 30279: 'sim_taxa_mortalidade_infantil', 78187: 'ideb', 78192: 'ideb_finais', 29171: 'populacao_estimada'}
series = {}
dados = baixar('https://servicodados.ibge.gov.br/api/v1/pesquisas/-/indicadores/' + '|'.join(map(str, SERIES)) + '/resultados/' + '|'.join(COD6) + '|26')
for ind in dados:
    slug = SERIES[ind['id']]
    for r in ind['res']:
        loc = 'PE' if r['localidade'] == '26' else str(COD6.get(r['localidade']))
        s = {}
        for ano, v in r['res'].items():
            if v in (None, '', '...', '..', 'X'): continue
            s[ano] = 0.0 if v == '-' else float(v)
        series.setdefault(slug, {})[loc] = s

# limites municipais atuais
malhas = {}
for c in MUN:
    g = baixar(f'https://servicodados.ibge.gov.br/api/v3/malhas/municipios/{c}?formato=application/vnd.geo+json&qualidade=maxima')
    malhas[str(c)] = g['features'][0]['geometry']

saida = {
    'baixado_em': date.today().isoformat(),
    'censo': {k: {'valores': {loc: v for loc, v in d['valores'].items()}, **{kk: vv for kk, vv in d.items() if kk != 'valores'}} for k, d in CENSO.items()},
    'series': series,
    'malhas': malhas,
    # Contas Regionais 2023 (IBGE, nov/2025): PIB per capita de Pernambuco e do Brasil
    'pib_percapita_ref': {'ano': 2023, 'PE': 29857.27, 'BR': 53886.67,
                          'fonte': 'IBGE, Sistema de Contas Regionais 2023',
                          'url': 'https://agenciadenoticias.ibge.gov.br/pt/agencia-noticias/45142-pib-cresce-em-todos-os-27-estados-do-pais-em-2023.html'},
}
with open(f'{A.saida}/oficial.json', 'w', encoding='utf-8') as f:
    json.dump(saida, f, ensure_ascii=False)
print('indicadores do Censo:', len(CENSO), '| séries:', {k: len(v) for k, v in series.items()}, '| malhas:', len(malhas))
