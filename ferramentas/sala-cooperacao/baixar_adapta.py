#!/usr/bin/env python3
"""Baixa do AdaptaBrasil MCTI os índices de risco climático dos 17 municípios do Pajeú.

Uso:  python3 baixar_adapta.py --saida ORIGEM/adapta.json [--cache PASTA]

API pública: https://sistema.adaptabrasil.mcti.gov.br/api
  /hierarquia                                   árvore de índices e indicadores (com a legenda de cada um)
  /mapa-dados/PE/municipio/{id}/{ano}/{cenario} valores de todos os municípios de PE
Cenários: 49 = otimista (SSP2-4.5), 50 = pessimista (SSP5-8.5); o ano presente vem sem cenário.
Com --cache, guarda cada resposta em PASTA/{id}_{ano}_{cenario}.json e não baixa de novo.
"""
import argparse, json, os, time, urllib.request

ap = argparse.ArgumentParser(); ap.add_argument('--saida', required=True); ap.add_argument('--cache'); ap.add_argument('--hierarquia')
a = ap.parse_args()
BASE = 'https://sistema.adaptabrasil.mcti.gov.br/api'
PAJEU = {'2600104', '2602506', '2603405', '2603900', '2605608', '2606903', '2607109', '2607703', '2611533', '2612471', '2612802', '2613602',
         '2613909', '2614402', '2614600', '2615706', '2615904'}
SETOR = {1: 'Recursos hídricos', 2: 'Segurança alimentar', 3: 'Segurança energética', 4: 'Infraestrutura portuária', 5: 'Saúde',
         6: 'Desastres geo-hidrológicos', 7: 'Infraestrutura rodoviária', 8: 'Infraestrutura ferroviária', 9: 'Biodiversidade'}

def get(url):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'sala-cooperacao-pajeu'}), timeout=120) as r: return json.load(r)
        except Exception:
            if i == 3: raise
            time.sleep(3 * (i + 1))

H = json.load(open(a.hierarquia)) if a.hierarquia else get(BASE + '/hierarquia')
dados, pe, arvore = {}, {}, []
for h in H:
    anos = h.get('years') or []
    pedidos = []
    for k, ano in enumerate(sorted(anos)):
        pedidos += [(ano, None)] if k == 0 else [(ano, 49), (ano, 50)]
    vals = {}
    for ano, cen in pedidos:
        arq = os.path.join(a.cache, '%s_%s_%s.json' % (h['id'], ano, 'null' if cen is None else cen)) if a.cache else None
        if arq and os.path.exists(arq): lin = json.load(open(arq))
        else:
            lin = get('%s/mapa-dados/PE/municipio/%s/%s/%s' % (BASE, h['id'], ano, 'null' if cen is None else cen))
            if arq: json.dump(lin, open(arq, 'w'))
        lin = [l for l in lin if l.get('value') is not None]
        if not lin: continue
        chave = '%s|%s' % (ano, cen or '')
        vals[chave] = {l['geocod_ibge']: [round(l['value'], 3), l.get('rangelabel') or ''] for l in lin if str(l['geocod_ibge']) in PAJEU}
        pe[str(h['id']) + '|' + chave] = [round(sum(l['value'] for l in lin) / len(lin), 3), len(lin)]
    leg = [[i['label'], i['color'], i.get('minvalue'), i.get('maxvalue')] for i in (h.get('legend') or {}).get('items', []) if i.get('minvalue') is not None]
    no = {'id': h['id'], 'nome': (h.get('shortname') or h.get('name') or '').strip(), 'titulo': (h.get('title') or '').strip(), 'desc': (h.get('simple_description') or '').strip(),
          'nivel': h.get('level'), 'pai': int(h['indicator_id_master']) if str(h.get('indicator_id_master') or '').isdigit() else None,
          'setor': h.get('sep_id'), 'pessimista': h.get('pessimist'), 'legenda': leg}
    if any(vals.values()):
        dados[str(h['id'])] = vals
        no['tem'] = sorted(vals)
    arvore.append(no)
json.dump({'fonte': 'AdaptaBrasil MCTI', 'url': 'https://sistema.adaptabrasil.mcti.gov.br/', 'setores': SETOR, 'arvore': arvore, 'dados': dados, 'pe': pe},
          open(a.saida, 'w', encoding='utf-8'), ensure_ascii=False)
print('índices na árvore', len(arvore), '| com dado do Pajeú', len(dados))
