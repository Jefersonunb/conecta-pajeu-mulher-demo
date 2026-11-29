#!/usr/bin/env python3
"""Extrai dos planos populares (PDF da plataforma Ágora, Fiocruz Brasília) as tabelas de estratégias
(ODS, fator, nota, ação, prazo, responsável), o diagnóstico, a síntese dos resultados e a conclusão.

Uso: python3 extrair_agora.py --pdfs PASTA_COM_OS_PDFS --saida PASTA_DE_ORIGEM
Os PDFs: plano_popular_territorios_pajeu.pdf (Tabira) e plano_popular_territorios_solidao.pdf,
baixados de https://api.agora.fiocruz.br/api/downloads/. Precisa de pdfplumber e de pdftotext (poppler).
"""
import argparse, json, os, re, subprocess
import pdfplumber
ap = argparse.ArgumentParser(); ap.add_argument('--pdfs', required=True); ap.add_argument('--saida', required=True)
A = ap.parse_args()
os.chdir(A.pdfs)
for nome in ('pajeu', 'solidao'):
    if not os.path.exists(f'plano_popular_territorios_{nome}.txt'):
        subprocess.run(['pdftotext', '-layout', f'plano_popular_territorios_{nome}.pdf', f'plano_popular_territorios_{nome}.txt'], check=True)

# ---------------------------------------------------------------- tabelas de estratégias
SEC=[('POTENCIALIZAR A RESILI','resiliencia'),('AFASTAR AS AMEAÇAS','ameaca'),('ENFRENTAR AS VULNERABILIDADES','vulnerabilidade'),('DAS INCERTEZAS','incerteza'),('DOS RESULTADOS','fim')]
COLS=['ods','fator','nota','acao','prazo','responsavel']
def run(nome):
    pdf=pdfplumber.open(f'plano_popular_territorios_{nome}.pdf')
    sec=None; recs=[]; cur=None
    for pi,p in enumerate(pdf.pages):
        if pi<14: continue
        tabs=p.find_tables()
        words=p.extract_words(x_tolerance=1.5)
        # titulos de seção (fora de tabela)
        events=[]
        lines={}
        for w in words: lines.setdefault(round(w['top']),[]).append(w)
        for t,ws in lines.items():
            txt=' '.join(x['text'] for x in sorted(ws,key=lambda w:w['x0']))
            for k,s in SEC:
                if k in txt and len(txt)<80: events.append((t,'sec',s))
        for tb in tabs:
            events.append((tb.bbox[1],'tab',tb))
        events.sort(key=lambda e:e[0])
        for top,kind,obj in events:
            if kind=='sec':
                if cur: recs.append(cur); cur=None
                sec=obj; continue
            if sec in (None,'fim'): continue
            tb=obj
            xs=sorted(set(round(c[0]) for c in tb.cells))
            # funde x muito próximos
            b=[]
            for x in xs:
                if not b or x-b[-1]>8: b.append(x)
            if len(b)<6: continue
            # se mais de 6 colunas, escolhe pelas larguras: mantém 6 principais pelo header? usa primeiras ocorrências do header
            x0,y0,x1,y1=tb.bbox
            tw=[w for w in words if w['x0']>=x0-1 and w['x1']<=x1+1 and w['top']>=y0-1 and w['bottom']<=y1+1]
            c0cells=sorted([c for c in tb.cells if abs(round(c[0])-b[0])<=8], key=lambda c:c[1])
            # funde células da coluna 0 que não começam com ODS (mesmo registro)
            faixas=[]
            for c in c0cells:
                ws0=[w for w in tw if w['x0']<b[1]-2 and w['top']>=c[1]-1 and w['bottom']<=c[3]+1]
                t0=' '.join(w['text'] for w in ws0)
                if 'ODS' in t0 or not faixas: faixas.append([c[1],c[3], 'ODS' in t0])
                else: faixas[-1][1]=c[3]
            for fy0,fy1,temods in faixas:
                ws=[w for w in tw if fy0-1<=(w['top']+w['bottom'])/2<=fy1+1]
                line=' '.join(w['text'] for w in ws)
                if 'FATOR' in line and 'NOTA' in line and len(line)<120: continue
                if not ws: continue
                cells=[[] for _ in b]
                for w in sorted(ws,key=lambda w:(round(w['top']),w['x0'])):
                    ci=max([i for i,x in enumerate(b) if w['x0']>=x-2] or [0])
                    cells[ci].append(w['text'])
                if temods:
                    if cur: recs.append(cur)
                    cur={'secao':sec,'pagina':pi+1,'_c':cells}
                elif cur:
                    for i,c in enumerate(cells[:len(cur['_c'])]): cur['_c'][i]+=c
    if cur: recs.append(cur)
    return recs

def consolidar(R):
    """Junta as linhas de cada registro e descarta só as cópias aninhadas da MESMA linha
    (mesma estratégia, ODS e fator, e uma ação que começa igual). A mesma ação pode
    aparecer de propósito em fatores diferentes: essas linhas ficam."""
    out = []
    for r in R:
        c = [' '.join(x) for x in r['_c']]
        rec = {'secao': r['secao'], 'pagina': r['pagina'], 'ods': c[0], 'fator': c[1], 'nota': c[2], 'acao': c[3], 'prazo': c[4], 'responsavel': ' '.join(c[5:]).strip()}
        dup = None
        for o in out[-4:]:
            if o['secao'] == rec['secao'] and o['ods'] == rec['ods'] and o['fator'] == rec['fator'] and (o['acao'].startswith(rec['acao'][:50]) or rec['acao'].startswith(o['acao'][:50])):
                dup = o
        if dup is not None:
            if len(rec['acao']) > len(dup['acao']): dup.update(rec)
        else:
            out.append(rec)
    return out

for nome in ('pajeu', 'solidao'):
    recs = consolidar(run(nome))
    json.dump(recs, open(os.path.join(A.saida, f'plano_{nome}.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(nome, len(recs), 'linhas de estratégia')

# ---------------------------------------------------------------- diagnóstico e resultados
def reflow(lines):
    paras=[]; cur=[]; bullets=False
    for l in lines:
        s=l.strip()
        if not s:
            if cur: paras.append(' '.join(cur)); cur=[]
            continue
        if 'Plataforma de Inteligência Cooperativa com Atenção' in s or re.fullmatch(r'\d{1,2}',s): continue
        if s.startswith('•'):
            if cur: paras.append(' '.join(cur))
            cur=['• '+s[1:].strip()]; continue
        cur.append(s)
    if cur: paras.append(' '.join(cur))
    # junta parágrafos quebrados (sem ponto final) com o próximo
    out=[]
    for p in paras:
        p=re.sub(r'\s+',' ',p).replace('- ','-') if False else re.sub(r'\s+',' ',p)
        if out and not out[-1].startswith('•') and not re.search(r'[.:;!?)]$',out[-1]) and not p.startswith('•'):
            out[-1]+=' '+p
        else: out.append(p)
    return out
def extrai(nome, cidade):
    L=open(f'plano_popular_territorios_{nome}.txt',encoding='utf-8').read().split('\n')
    def idx(pat, start=0):
        for i in range(start,len(L)):
            if re.match(pat, L[i]): return i
    i_apres=idx(r'^APRESENTAÇÃO$',30)
    i_porque=idx(r'^POR QUE',i_apres)
    i_pic=idx(r'^PLATAFORMA DE INTELIGÊNCIA COOPERATIVA',i_porque)
    i_plano=idx(r'^PLANO POPULAR TERRITORIAL',i_pic)
    i_res=idx(r'^ESTRATÉGIAS PARA POTENCIALIZAR',i_plano)
    i_dos=idx(r'^DOS RESULTADOS',i_res)
    i_fim=idx(r'^AMEAÇAS, VULNERABILIDADES E RESILIÊNCIA EM',i_dos)
    secoes=[]
    secoes.append({'titulo':'Apresentação','paragrafos':reflow(L[i_apres+1:i_porque])})
    # diagnóstico: quebra por subtítulos
    marc=[(i_porque,L[i_porque].strip().title().replace('Por Que','Por que'))]
    for i in range(i_porque+1,i_pic):
        s=L[i]
        m=re.match(r'^\s{2,4}([a-h])\. (.+)$',s)
        if m: marc.append((i,m.group(2).strip()))
        elif re.fullmatch(r'[A-ZÇÃÁÉÍÓÚÊÂÔ ]{10,}',s.strip()) and not s.startswith(' '): marc.append((i,s.strip().capitalize()))
        elif s.strip() in ('Políticas Públicas e Infraestrutura',): marc.append((i,s.strip()))
    diag=[]
    for k,(i,t) in enumerate(marc):
        j=marc[k+1][0] if k+1<len(marc) else i_pic
        ps=reflow(L[i+1:j])
        if ps: diag.append({'titulo':t,'paragrafos':ps})
    oficina=reflow(L[i_plano+1:i_res])
    # resultados narrativos
    R=L[i_dos+1:i_fim]
    blocos=[]; cat=None; cur=None; intro=[]
    for s in R:
        st=s.strip()
        if st in ('RESILIÊNCIA','AMEAÇAS','VULNERABILIDADE','VULNERABILIDADES','INCERTEZAS','INCERTEZA'):
            cat={'RESILIÊNCIA':'resiliencia','AMEAÇAS':'ameaca','VULNERABILIDADE':'vulnerabilidade','VULNERABILIDADES':'vulnerabilidade'}.get(st,'incerteza'); cur=None; continue
        m=re.match(r'^(\d{1,2})\. (.+)$',st)
        if m and cat and len(st)<140 and not st.endswith('.'):
            cur={'categoria':cat,'titulo':m.group(2),'linhas':[]}; blocos.append(cur); continue
        if cur is not None:
            if cur['linhas'] and not cur['linhas'][-1].strip() and False: pass
            cur['linhas'].append(s)
        elif cat: intro.append((cat,s))
    for b in blocos:
        # título pode continuar na linha seguinte se terminar sem ")" 
        lin=b.pop('linhas')
        while '(' in b['titulo'] and not b['titulo'].endswith(')') and lin:
            b['titulo']+=' '+lin.pop(0).strip()
        txt=reflow(lin)
        sec='texto'; b['texto']=[]; b['propostas']=[]; b['atores']=[]
        for p in txt:
            if re.match(r'^(Propostas para Solução|Principais Estratégias Existentes|Estratégias|Propostas)',p): sec='propostas'; continue
            if re.match(r'^Atores (Envolvidos|Responsáveis)',p): sec='atores'; continue
            if sec=='texto': b['texto'].append(p)
            else: b[sec].append(p.lstrip('• ').strip())
        m=re.search(r'\((ODS[^)]*)\)',b['titulo']); b['ods']=m.group(1) if m else ''
        b['titulo']=re.sub(r'\s*\(ODS[^)]*\)','',b['titulo']).strip()
    concl=reflow(L[i_fim+2:]); concl=[re.sub(r'^(DESENVOLVIMENTO )?SUSTENTÁVEL ','',p) for p in concl]
    return {'cidade':cidade,'secoes':secoes,'diagnostico':diag,'oficina':oficina,'resultados':blocos,'conclusao':concl}

out = {'tabira': extrai('pajeu', 'Tabira'), 'solidao': extrai('solidao', 'Solidão')}
json.dump(out, open(os.path.join(A.saida, 'agora_estruturado.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('diagnóstico e resultados gravados')
