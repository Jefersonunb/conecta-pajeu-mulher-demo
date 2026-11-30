#!/usr/bin/env python3
"""Baixa do IBGE (API do SIDRA) os dados com recorte de sexo para a Sala de Cooperação Social do Pajeú Mulher.

Uso:  python3 baixar_mulher.py --saida ORIGEM/mulher.json

Para cada consulta, baixa os 17 municípios do Pajeú, Pernambuco e o Brasil. Grava as linhas como vieram
(variável, período, categorias e valor): as contas ficam no montar.py.
"""
import argparse, json, time, urllib.request

ap = argparse.ArgumentParser(); ap.add_argument('--saida', required=True); a = ap.parse_args()
MUN = '2600104,2602506,2603405,2603900,2605608,2606903,2607109,2607703,2611533,2612471,2612802,2613602,2613909,2614402,2614600,2615706,2615904'
GRUPOS_5 = '93070,93084,93085,93086,93087,93088,93089,93090,93091,93092,93093,93094,93095,93096,93097,93098,49108,49109,60040,60041,6653'
CONSULTAS = {
    # chave: (tabela, resto da consulta)
    'piramide': (9514, 'v/93/p/2022/c2/4,5/c287/' + GRUPOS_5 + '/c286/113635'),
    'renda_pc': (10295, 'v/13431,13534/p/2022/c2/4,5/c86/95251/c58/95253'),
    'pobreza': (10296, 'v/13604/p/2022/c2/4,5/c86/95251/c386/9680,9681,9682'),
    'alfab': (9543, 'v/2513/p/2022/c2/4,5/c86/95251/c287/100362'),
    'deficiencia': (10130, 'v/11852/p/2022/c2/4,5/c839/46583,58765'),
    'anos_estudo': (10062, 'v/13285/p/2022/c2/4,5/c86/95251/c58/108866'),
    'instrucao': (10061, 'v/2667/p/2022/c2/4,5/c86/95251/c58/108866/c1568/120704,99713,9493'),
    'ocupacao': (10268, 'v/140,696/p/2022/c2/4,5/c86/95251/c58/82072'),
    'previdencia': (10264, 'v/4090/p/2022/c2/4,5/c86/95251/c526/15349,15350/c12064/100971'),
    'rend_trab': (10289, 'v/13536,13537/p/2022/c2/4,5/c86/95251'),
    'salario_min': (10292, 'v/4090/p/2022/c2/4,5/c11915/96177,99822,99823,99824'),
    'roca': (10269, 'v/3739,13417/p/2022/c2/4,5/c86/95251/c58/95253'),
    'chefia': (9879, 'v/800/p/2022/c460/45902/c68/9902/c11561/100679,100681/c12237/104570/c11562/72593'),
    'monoparental': (9882, 'v/800/p/2022/c1887/72603,72607/c11561/100679,100681'),
    'nasc_idade_mae': (2612, 'v/218/p/all/c235/0/c2/0/c237/0/c238/0/c240/0,5370,5414'),
    'obitos_fem': (2654, 'v/343/p/all/c244/0/c1836/0,99818/c2/5/c260/0,5959,5966,5967,5968,5969,5970,5971,5972/c257/0'),
    'raca_fem': (9606, 'v/93/p/2022/c86/95251,2777,2779,2780/c2/5/c287/100362'),
}
NIVEIS = (('n6/' + MUN, 'mun'), ('n3/26', 'PE'), ('n1/all', 'BR'))

def get(url, tent=4):
    for i in range(tent):
        try:
            with urllib.request.urlopen(url, timeout=120) as r: return json.load(r)
        except Exception as e:
            if i == tent - 1: raise
            time.sleep(3 * (i + 1))

saida = {'fonte': 'IBGE, API do SIDRA', 'consultas': {}}
for chave, (t, resto) in CONSULTAS.items():
    linhas = []
    for nivel, rot in NIVEIS:
        url = 'https://apisidra.ibge.gov.br/values/t/%d/%s/%s' % (t, nivel, resto)
        d = get(url)
        cab, rows = d[0], d[1:]
        for r in rows:
            loc = r['D1C'] if rot == 'mun' else rot
            cats = {}
            for k in sorted(cab):
                if k.startswith('D') and k.endswith('C') and k not in ('D1C',):
                    nome = cab[k]
                    if nome in ('Variável (Código)',): cats['v'] = r[k]
                    elif nome in ('Ano (Código)',): cats['p'] = r[k]
                    else: cats[nome.replace(' (Código)', '')] = r[k]
            v = r['V']
            val = 0.0 if v == '-' else (float(v) if v not in ('...', 'X', '..', '') else None)
            linhas.append({'loc': loc, 'c': cats, 'v': val})
    saida['consultas'][chave] = {'tabela': t, 'linhas': linhas}
    print(chave, t, len(linhas))
json.dump(saida, open(a.saida, 'w', encoding='utf-8'), ensure_ascii=False)
