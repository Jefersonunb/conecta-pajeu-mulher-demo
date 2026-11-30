#!/usr/bin/env python3
"""Confere os registros da sala com as fontes oficiais e grava ORIGEM/conferencia.json.

Uso:  python3 -I conferir_fontes.py --saida ORIGEM/conferencia.json [--cache PASTA] [--pdf-sds PASTA]

O montar.py lê o conferencia.json e, onde a fonte oficial diverge, usa o número oficial e registra
na sala o que foi conferido ou corrigido. Fontes consultadas (todas públicas):
  - DATASUS TabNet (SINAN, SIM e CNES): http://tabnet.datasus.gov.br/cgi/
  - IBGE SIDRA (Censo 2022 e Pesquisa Urbanística do Entorno): https://apisidra.ibge.gov.br/
  - IDSC-BR, Instituto Cidades Sustentáveis: https://idsc.cidadessustentaveis.org.br/
  - SDS-PE, planilhas anuais por município em PDF (vítimas distintas): https://www.sds.pe.gov.br/estatisticas/indicadores-criminais
Com --pdf-sds, lê os PDFs da SDS de uma pasta local em vez de baixar.
Só saem contagens e taxas por município: nada que identifique pessoas.
"""
import argparse, base64, datetime, gzip, hashlib, html, json, os, re, statistics, subprocess, tempfile, time, unicodedata
import urllib.parse, urllib.request

ap = argparse.ArgumentParser()
ap.add_argument('--saida', required=True); ap.add_argument('--cache'); ap.add_argument('--pdf-sds')
a = ap.parse_args()

PAJEU = {'2600104': 'Afogados da Ingazeira', '2602506': 'Brejinho', '2603405': 'Calumbi', '2603900': 'Carnaíba', '2605608': 'Flores',
         '2606903': 'Iguaracy', '2607109': 'Ingazeira', '2607703': 'Itapetim', '2611533': 'Quixaba', '2612471': 'Santa Cruz da Baixa Verde',
         '2612802': 'Santa Terezinha', '2613602': 'São José do Egito', '2613909': 'Serra Talhada', '2614402': 'Solidão', '2614600': 'Tabira',
         '2615706': 'Triunfo', '2615904': 'Tuparetama'}
C6 = {c[:6]: c for c in PAJEU}
POP22 = {'PE': 9058931, 'BR': 203080756}   # Censo 2022, Tabela 4714
norm = lambda s: unicodedata.normalize('NFKD', str(s).upper()).encode('ascii', 'ignore').decode().strip()

def baixar(url, data=None, enc=None):
    k = hashlib.md5((url + str(data)).encode()).hexdigest()
    arq = os.path.join(a.cache, k) if a.cache else None
    if arq and os.path.exists(arq): return open(arq, 'rb').read()
    hdr = {'User-Agent': 'Mozilla/5.0 (sala-cooperacao-pajeu)'}
    if data: hdr['Content-Type'] = 'application/x-www-form-urlencoded'
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=hdr), timeout=180) as r: b = r.read(); break
        except Exception:
            if i == 3: raise
            time.sleep(3 * (i + 1))
    if arq: os.makedirs(a.cache, exist_ok=True); open(arq, 'wb').write(b)
    return b

# ---------------------------------------------------------------- TabNet
TN = 'http://tabnet.datasus.gov.br/cgi/'
def tn_defs(defn):
    h = baixar(TN + 'deftohtm.exe?' + defn).decode('latin1')
    return {m.group(1): [(v, html.unescape(t).strip()) for v, t in re.findall(r'<OPTION[^>]*VALUE="([^"]*)"[^>]*>([^<]*)', m.group(2), re.I)]
            for m in re.finditer(r'<SELECT[^>]*NAME="([^"]+)"[^>]*>(.*?)</SELECT>', h, re.S | re.I)}

def tn(defn, linha, arquivos, incremento=None, filtros=None):
    """Tabula no TabNet e devolve {código de 6 dígitos ou 'UF:nome' ou 'TOTAL': quantidade}."""
    sel = tn_defs(defn)
    L = [v for v, t in sel['Linha'] if v == linha] or [v for v, t in sel['Linha'] if v.startswith(linha)]
    arq = [v for v, t in sel['Arquivos'] if t.strip() in arquivos]
    if not L or len(arq) != len(arquivos): raise SystemExit('TabNet %s: linha ou período não encontrado' % defn)
    incs = [v for v, t in sel['Incremento'] if v]
    inc = incs[0] if incremento is None else [v for v in incs if v.startswith(incremento)][0]
    campos = [('Linha', L[0]), ('Coluna', '--Não-Ativa--'), ('Incremento', inc)] + [('Arquivos', x) for x in arq]
    for k in sel:
        if k.startswith('S'):
            for v in (filtros or {}).get(k, ['TODAS_AS_CATEGORIAS__']): campos.append((k, v))
    campos += [('formato', 'prn'), ('mostre', 'Mostra')]
    t = baixar(TN + 'tabcgi.exe?' + defn, urllib.parse.urlencode(campos, encoding='latin1').encode()).decode('latin1')
    pre = re.search(r'<PRE>(.*?)</PRE>', t, re.S | re.I)
    if not pre:
        if 'Nenhum registro' in t: return {}
        raise SystemExit('TabNet %s: sem tabela' % defn)
    out = {}
    for l in [html.unescape(x) for x in pre.group(1).splitlines() if x.strip()][1:]:
        p = [c.strip().strip('"') for c in l.split(';')]
        if len(p) < 2: continue
        n = int(p[1].replace('.', '')) if p[1].replace('.', '').isdigit() else 0
        m = re.match(r'(\d{6}) ', p[0]) or re.match(r'(\d{2}) ', p[0])
        if m: out[m.group(1)] = n
        elif p[0].lower().startswith('total'): out['TOTAL'] = n
        else: out['UF:' + norm(p[0])] = n
    return out

saida = {'gerado_em': datetime.date.today().isoformat(), 'nota': 'Conferência automática com as fontes oficiais (conferir_fontes.py).'}

# SINAN 2022: casos notificados por município de residência; PE e Brasil pela UF de residência
SINAN = {'sinan_casos_dengue': ('denguebpe', 'denguebbr'), 'sinan_casos_chikungunya': ('chikunbr', 'chikunbr'), 'sinan_casos_zika': ('zikabr', 'zikabr'),
         'sinan_casos_tuberculose': ('tubercbr', 'tubercbr'), 'sinan_casos_hanseniase': ('hanswbr', 'hanswbr'),
         'sinan_casos_sifilis_adquirida': ('sifilisadquiridabr', 'sifilisadquiridabr'), 'sinan_casos_hepatites_virais': ('hepabr', 'hepabr'),
         'sinan_casos_leptospirose': ('leptobr', 'leptobr'), 'sinan_casos_meningite': ('meninbr', 'meninbr'), 'sinan_casos_coqueluche': ('coquebr', 'coquebr')}
saida['sinan'] = {}
for slug, (dm, duf) in SINAN.items():
    sel = tn_defs('sinannet/cnv/%s.def' % dm)
    lm = [v for v, t in sel['Linha'] if 'resid' in v.lower() and v.lower().startswith('mun')][0]
    o = tn('sinannet/cnv/%s.def' % dm, lm, ['2022'])
    sel = tn_defs('sinannet/cnv/%s.def' % duf)
    lu = ([v for v, t in sel['Linha'] if v.lower().startswith('uf') and 'resid' in v.lower()] or [v for v, t in sel['Linha'] if v.lower().startswith('uf')])[0]
    u = tn('sinannet/cnv/%s.def' % duf, lu, ['2022'])
    pe = u.get('26') or next((v for k, v in u.items() if 'PERNAMBUCO' in k), None)
    saida['sinan'][slug] = {'ano': 2022, 'casos': {c: o.get(c6, 0) for c6, c in C6.items()}, 'PE': pe, 'BR': u.get('TOTAL'),
                            'tabnet': TN + 'deftohtm.exe?sinannet/cnv/%s.def' % dm}
    print('SINAN', slug, 'Tabira', saida['sinan'][slug]['casos']['2614600'], 'PE', pe, 'BR', u.get('TOTAL'))

# SIM 2024: óbitos por agressão e intervenção legal, por residência (taxa de homicídios)
o = tn('sim/cnv/obt10pe.def', 'Município', ['2024'], 'Óbitos_p/Residênc', filtros={'SGrupo_CID-10': ['246', '248']})
saida['homicidios'] = {'ano': 2024, 'obitos': {c: o.get(c6, 0) for c6, c in C6.items()}, 'tabnet': TN + 'deftohtm.exe?sim/cnv/obt10pe.def'}
print('SIM homicídios 2024', saida['homicidios']['obitos'])

# CNES dez/2022: estabelecimentos (todos os cadastrados) e profissionais (indivíduos)
o = tn('cnes/cnv/estabpe.def', 'Município', ['Dez/2022'])
ob = tn('cnes/cnv/estabbr.def', [v for v, t in tn_defs('cnes/cnv/estabbr.def')['Linha']][0], ['Dez/2022'])
saida['cnes_estab'] = {'competencia': 'Dez/2022', 'quantidade': {c: o.get(c6, 0) for c6, c in C6.items()}, 'PE': o.get('TOTAL'), 'BR': ob.get('TOTAL'),
                       'tabnet': TN + 'deftohtm.exe?cnes/cnv/estabpe.def'}
s = tn_defs('cnes/cnv/prid02pe.def')
grupos = lambda lst: [v for v, t in lst if v != 'TODAS_AS_CATEGORIAS__']
prof = {'medicos': {'SMédicos': grupos(s['SMédicos'])},
        'enfermeiros': {'SOcupações_de_Nível_Superior': [v for v, t in s['SOcupações_de_Nível_Superior'] if 'nfermeir' in t]},
        'dentistas': {'SOcupações_de_Nível_Superior': [v for v, t in s['SOcupações_de_Nível_Superior'] if 'entista' in t]}}
saida['cnes_prof'] = {'competencia': 'Dez/2022', 'tabnet': TN + 'deftohtm.exe?cnes/cnv/prid02pe.def'}
for k, f in prof.items():
    o = tn('cnes/cnv/prid02pe.def', 'Município', ['Dez/2022'], filtros=f)
    saida['cnes_prof'][k] = {c: o.get(c6, 0) for c6, c in C6.items()}
print('CNES', saida['cnes_estab']['quantidade']['2614600'], {k: saida['cnes_prof'][k]['2614600'] for k in prof})

# ---------------------------------------------------------------- IBGE SIDRA
def sidra(caminho):
    return json.loads(baixar('https://apisidra.ibge.gov.br/values' + caminho))[1:]
MUN = ','.join(PAJEU)
r = sidra('/t/9514/n6/%s/n3/26/n1/all/v/93/p/2022/c2/6794,5/c287/100362/c286/113635' % MUN)
tot, mul = {}, {}
for x in r:
    k = {'26': 'PE', '1': 'BR'}.get(x['D1C'], x['D1C'])
    (mul if x['D4C'] == '5' else tot)[k] = float(x['V'])
saida['pct_mulheres'] = {'ano': 2022, 'tabela': 9514, 'valores': {k: round(100 * mul[k] / tot[k], 4) for k in tot}}

ENT = {'entorno22_pct_sem_iluminacao_publica': ('9587', '/v/9598/p/2022/c2/6794/c58/95253/c14/200,72255', '72255'),
       'entorno22_pct_sem_calcada': ('9587', '/v/9598/p/2022/c2/6794/c58/95253/c14/200,72267', '72267'),
       'entorno22_pct_sem_arborizacao': ('10053', None, '72278')}
md = json.loads(baixar('https://servicodados.ibge.gov.br/api/v3/agregados/10053/metadados'))
tot_esg = [x['id'] for c in md['classificacoes'] if c['id'] == 11558 for x in c['categorias']][0]
ENT['entorno22_pct_sem_arborizacao'] = ('10053', '/v/9598/p/2022/c11558/%s/c14/200,72278' % tot_esg, '72278')
saida['entorno'] = {}
for slug, (t, q, cat) in ENT.items():
    T = {}
    for x in sidra('/t/%s/n6/%s/n3/26/n1/all%s' % (t, MUN, q)):
        k = {'26': 'PE', '1': 'BR'}.get(x['D1C'], x['D1C'])
        c = [x[d] for d in x if d.endswith('C') and x[d] in ('200', cat)][-1]
        T.setdefault(k, {})[c] = float(x['V']) if x['V'] not in ('-', '...', 'X') else 0.0
    saida['entorno'][slug] = {'tabela': int(t), 'valores': {k: round(100 * v[cat] / v['200'], 4) for k, v in T.items() if v.get('200')}}

# ---------------------------------------------------------------- IDSC-BR (edição mais recente)
h = baixar('https://idsc.cidadessustentaveis.org.br/').decode('utf-8', 'replace')
i = h.find('PAYLOAD_B64'); j = h.find('"', i); k = h.find('"', j + 1)
d = json.loads(gzip.decompress(base64.b64decode(h[j + 1:k])))
cid = d['base']['cid']; ed = d['base']['meta']['edicao']
def hist(n):
    return {int(p.split(',')[0]): float(p.split(',')[1]) for p in d['hist'][n].split(';') if p.split(',')[1]}
idx = {str(c[0]): n for n, c in enumerate(cid)}
ser = {c: hist(idx[c]) for c in PAJEU}
med = lambda f: round(statistics.mean(v for v in (hist(n).get(ed) for n, c in enumerate(cid) if f(c)) if v is not None), 4)
saida['idsc'] = {'edicao': ed, 'fonte': d['base']['meta']['fonte'], 'serie': ser, 'PE': med(lambda c: c[2] == 'PE'), 'BR': med(lambda c: True)}
print('IDSC', ed, ser['2614600'].get(ed), saida['idsc']['PE'], saida['idsc']['BR'])

# ---------------------------------------------------------------- SDS-PE: vítimas distintas por município e ano (PDFs oficiais)
SDS = {'vd': 'https://www.sds.pe.gov.br/images/indicadores/violecia-domestica/VIOL%C3%8ANCIA_ANUAL_POR_MUNIC%C3%8DPIO.pdf',
       'estupro': 'https://www.sds.pe.gov.br/images/indicadores/ESTUPRO/ESTUPRO_ANUAL_POR_MUNIC%C3%8DPIO.pdf',
       'mvi_total': 'https://www.sds.pe.gov.br/images/MVI_ANUAL_POR_MUNIC%C3%8DPIO.pdf'}
NOME_SDS = {norm(n): c for c, n in PAJEU.items()}; NOME_SDS['IGUARACI'] = '2606903'
saida['sds'] = {'nota': 'Vítimas distintas em ocorrências consumadas (metodologia da SDS-PE desde março de 2026, aplicada a toda a série).'}
for chave, url in SDS.items():
    if a.pdf_sds: b = open(os.path.join(a.pdf_sds, urllib.parse.unquote(url.rsplit('/', 1)[1])), 'rb').read()
    else: b = baixar(url)
    with tempfile.NamedTemporaryFile(suffix='.pdf') as f:
        f.write(b); f.flush()
        txt = subprocess.run(['pdftotext', '-layout', f.name, '-'], capture_output=True, text=True, check=True).stdout
    ult = max(int(y) for y in re.findall(r'DEZEMBRO DE (\d{4})', txt))
    out = {}
    for l in txt.splitlines():
        m = re.match(r'\s*([A-Z][A-Z ]+?)\s{2,}([\d. ]+)$', l)
        if not m: continue
        nome = m.group(1).strip()
        nums = [int(x.replace('.', '')) for x in m.group(2).split()]
        c = NOME_SDS.get(nome, 'PE' if nome == 'PERNAMBUCO' else None)
        if c: out[c] = {str(ult - len(nums) + 1 + n): v for n, v in enumerate(nums)}
    if len(out) != 18: raise SystemExit('SDS %s: esperava 17 municípios e PE, achei %d' % (chave, len(out)))
    saida['sds'][chave] = {'url': url, 'ate': ult, 'anual': out}
    print('SDS', chave, ult, 'Tabira', out['2614600'].get(str(ult)), 'PE', out['PE'].get(str(ult)))

json.dump(saida, open(a.saida, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('gravado', a.saida)
