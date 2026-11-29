#!/usr/bin/env python3
"""Agrega os microdados públicos da Secretaria de Defesa Social de Pernambuco (SDS-PE) para o Pajeú.

Uso:  python3 -I agregar_sds.py --vd VIOLENCIA_DOMESTICA.xlsx --estupro ESTUPRO.xlsx --mvi MVI.xlsx --saida ORIGEM/sds.json

Os arquivos ficam em https://www.sds.pe.gov.br/estatisticas/indicadores-criminais (planilhas de microdados).
Só vítimas do sexo feminino. Sai apenas contagem por município e ano (e, para 2023 em diante, por natureza
e por faixa de idade): nada que identifique pessoas.
"""
import argparse, collections, json, unicodedata
import openpyxl

ap = argparse.ArgumentParser()
ap.add_argument('--vd', required=True); ap.add_argument('--estupro', required=True); ap.add_argument('--mvi', required=True)
ap.add_argument('--saida', required=True)
a = ap.parse_args()
n = lambda s: unicodedata.normalize('NFKD', str(s or '').upper()).encode('ascii', 'ignore').decode().strip()
PJ = {'AFOGADOS DA INGAZEIRA': 2600104, 'BREJINHO': 2602506, 'CALUMBI': 2603405, 'CARNAIBA': 2603900, 'FLORES': 2605608, 'IGUARACY': 2606903,
      'IGUARACI': 2606903, 'INGAZEIRA': 2607109, 'ITAPETIM': 2607703, 'QUIXABA': 2611533, 'SANTA CRUZ DA BAIXA VERDE': 2612471,
      'SANTA TEREZINHA': 2612802, 'SAO JOSE DO EGITO': 2613602, 'SERRA TALHADA': 2613909, 'SOLIDAO': 2614402, 'TABIRA': 2614600,
      'TRIUNFO': 2615706, 'TUPARETAMA': 2615904}
GRUPO_VD = [('LESAO CORPORAL', 'Lesão corporal e vias de fato'), ('VIAS DE FATO', 'Lesão corporal e vias de fato'), ('AMEACA', 'Ameaça e perseguição'),
            ('PERSEGUICAO', 'Ameaça e perseguição'), ('INJURIA', 'Crimes contra a honra'), ('DIFAMACAO', 'Crimes contra a honra'), ('CALUNIA', 'Crimes contra a honra'),
            ('ESTUPRO', 'Violência sexual'), ('ASSEDIO', 'Violência sexual'), ('IMPORTUNACAO', 'Violência sexual'), ('VIOLENCIA PSICOLOGICA', 'Violência psicológica')]
def grupo_vd(s):
    for k, g in GRUPO_VD:
        if k in s: return g
    return 'Dano e outros'
def faixa(v):
    """Faixa de idade: a SDS usa '1) 00-11' etc.; no MVI vem a idade em anos."""
    if v is None or n(v) in ('(VAZIO)', '', 'NAO INFORMADO'): return 'Não informada'
    if isinstance(v, (int, float)):
        v = int(v)
        return '0 a 11' if v < 12 else '12 a 17' if v < 18 else '18 a 24' if v < 25 else '25 a 34' if v < 35 else '35 a 64' if v < 65 else '65 ou mais'
    s = str(v)
    m = {'00-11': '0 a 11', '12-17': '12 a 17', '18-24': '18 a 24', '25-29': '25 a 34', '30-34': '25 a 34', '35-64': '35 a 64', '65': '65 ou mais'}
    for k, r in m.items():
        if k in s: return r
    return 'Não informada'

saida = {'ultimo_fato': None, 'bases': {}}
def agrega(chave, arq, col, grupo, desde=2023):
    wb = openpyxl.load_workbook(arq, read_only=True)
    ws = next(w for w in wb.worksheets if w.max_row > 100)
    R = {'ano': collections.Counter(), 'ano_pe': collections.Counter(), 'grupo': collections.Counter(), 'idade': collections.Counter(), 'ultimo': None}
    cab = None
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i == 0: cab = [n(c) for c in r]; continue
        d = dict(zip(cab, r))
        if n(d.get('SEXO')) != 'FEMININO': continue
        tot = d.get('TOTAL DE VITIMAS') or 0
        ano = d.get('ANO'); data = d.get('DATA DO FATO') or d.get('DATA')
        if not ano: continue
        ano = int(ano)
        R['ano_pe'][str(ano)] += tot
        if data and (R['ultimo'] is None or data > R['ultimo']): R['ultimo'] = data
        c = PJ.get(n(d.get(col)))
        if not c: continue
        R['ano']['%d|%d' % (c, ano)] += tot
        if ano >= desde:
            R['grupo']['%d|%s' % (c, grupo(n(d.get('NATUREZA') or d.get('NATUREZA JURIDICA'))))] += tot
            R['idade']['%d|%s' % (c, faixa(d.get('IDADE SENASP', d.get('IDADE'))))] += tot
    R['ultimo'] = R['ultimo'].strftime('%Y-%m-%d') if R['ultimo'] else None
    saida['bases'][chave] = R
    print(chave, R['ultimo'], 'PE', sorted(R['ano_pe'].items())[-3:], 'Tabira', [(k, v) for k, v in sorted(R['ano'].items()) if k.startswith('2614600|20')][-4:])

agrega('violencia_domestica', a.vd, 'MUNICIPIO DO FATO', grupo_vd)
agrega('estupro', a.estupro, 'MUNICIPIO DO FATO', lambda s: 'Estupro de vulnerável' if 'VULNERAVEL' in s else 'Estupro')
agrega('mvi', a.mvi, 'MUNICIPIO', lambda s: 'Feminicídio' if 'FEMINIC' in s else ('Homicídio' if 'HOMIC' in s else 'Outras mortes violentas intencionais'), desde=2015)
saida['ultimo_fato'] = max(b['ultimo'] for b in saida['bases'].values() if b['ultimo'])
json.dump(saida, open(a.saida, 'w', encoding='utf-8'), ensure_ascii=False)
