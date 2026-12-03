#!/usr/bin/env python3
"""Gera as gravações do "Saiba mais" com uma voz feminina brasileira da Microsoft Azure (Neural).

A chave fica no arquivo azure-fala.txt, na raiz do projeto (nunca vai ao GitHub):
    linha 1: a chave (KEY 1 do recurso de Fala no portal da Azure)
    linha 2: a região do recurso (ex.: brazilsouth). Se faltar, usa brazilsouth.
Também aceita as variáveis AZURE_FALA_CHAVE e AZURE_FALA_REGIAO.

Uso (só Python 3, sem pacotes extras; o ffmpeg, se houver, iguala o volume):
    python3 ferramentas/vozes/gerar_vozes.py --vozes          # lista as vozes femininas pt-BR disponíveis
    python3 ferramentas/vozes/gerar_vozes.py --amostras       # um trecho em cada voz, em amostras-voz/
    python3 ferramentas/vozes/gerar_vozes.py --voz pt-BR-FranciscaNeural            # todos os folhetos
    python3 ferramentas/vozes/gerar_vozes.py --voz pt-BR-FranciscaNeural --so pep   # só alguns
    python3 ferramentas/vozes/gerar_vozes.py --textos conteudos.json ...            # textos editados na Gestão

Saída: app/public/audio/folhetos/<id>.mp3 e manifest.json. O app só toca a gravação quando o texto do
folheto é exatamente o que foi gravado (impressão digital); se a coordenação editar o texto, volta a voz
do aparelho até a gravação ser refeita. Os 20 folhetos somam uns 13 mil caracteres (a camada gratuita da
Azure cobre 500 mil por mês).
"""
import argparse, datetime, json, os, re, shutil, subprocess, sys, tempfile, urllib.error, urllib.request
from xml.sax.saxutils import escape

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
SAIDA = os.path.join(RAIZ, 'app', 'public', 'audio', 'folhetos')
AMOSTRAS = os.path.join(RAIZ, 'amostras-voz')
ARQ_CHAVE = os.path.join(RAIZ, 'azure-fala.txt')
FORMATO = 'audio-24khz-48kbitrate-mono-mp3'
PAUSA = {'titulo': 700, 'paragrafo': 450, 'item': 280, 'estrofe': 400}   # milissegundos
RITMO = '-6%'   # um pouco mais devagar que o normal, para quem ouve pelo celular

# Como se fala (o resto a voz da Azure já lê bem em pt-BR: números, horas, leis)
FALA = [
    (r'PE\.GOV', 'Pê É ponto Gov'), (r'\bPrEP\b', 'Prép'), (r'\bPEP\b', 'Pép'), (r'\bCRAS\b', 'Crás'), (r'\bCREAS\b', 'Creás'),
    (r'CadÚnico', 'Cadúnico'), (r'\bdTpa\b', 'dê tê pê á'), (r'\bdT\b', 'dê tê'), (r'\bDIU\b', 'diú'), (r'\bDEAM\b', 'Deám'),
]


def texto_do_conteudo(c):
    """Mesmo texto que o app monta (portal.js, textoDoConteudo): base da impressão digital."""
    partes = [c['titulo']]
    for x in c.get('corpo') or []:
        if isinstance(x, dict) and x.get('estrofe'): partes.append('. '.join(x['estrofe']))
        elif isinstance(x, list): partes.append('. '.join(x))
        else: partes.append(x)
    return '. '.join(partes)


def impressao(texto):
    """FNV-1a 32 bits sobre as unidades UTF-16, igual ao app (base.js, impressaoTexto)."""
    h = 0x811c9dc5
    b = texto.encode('utf-16-le')
    for i in range(0, len(b), 2):
        h ^= b[i] | (b[i + 1] << 8)
        h = (h * 0x01000193) & 0xffffffff
    return format(h, '08x')


def ssml_de(t):
    t = re.sub(r'\s*\(\d{2,3}/\d{2,3}\)', '', t)                       # "(140/90)" repete o que já foi dito
    t = re.sub(r'\s+', ' ', t).strip()
    if t and t[-1] not in '.!?:;': t += '.'
    s = escape(t)
    for a, b in FALA: s = re.sub(a, lambda m: '<sub alias="' + escape(b) + '">' + m.group(0) + '</sub>', s)
    return s


def trechos(c):
    out = [(c['titulo'], PAUSA['titulo'])]
    for x in c.get('corpo') or []:
        if isinstance(x, dict) and x.get('estrofe'): out += [(v, PAUSA['estrofe']) for v in x['estrofe']]
        elif isinstance(x, list):
            out += [(i, PAUSA['item']) for i in x]
            out[-1] = (out[-1][0], PAUSA['paragrafo'])
        elif x: out.append((x, PAUSA['paragrafo']))
    return out


def ssml(voz, partes):
    corpo = ''.join(ssml_de(t) + f'<break time="{p}ms"/>' for t, p in partes)
    return (f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="pt-BR">'
            f'<voice name="{escape(voz)}"><prosody rate="{RITMO}">{corpo}</prosody></voice></speak>')


def credenciais():
    chave, regiao = os.environ.get('AZURE_FALA_CHAVE', ''), os.environ.get('AZURE_FALA_REGIAO', '')
    if not chave and os.path.exists(ARQ_CHAVE):
        linhas = [l.strip().lstrip('﻿') for l in open(ARQ_CHAVE, encoding='utf-8', errors='ignore') if l.strip()]
        linhas = [l.split('=', 1)[1].strip() if '=' in l else l for l in linhas]
        if linhas: chave = linhas[0]
        if len(linhas) > 1: regiao = linhas[1]
    if not chave: sys.exit('Falta a chave da Azure: cole-a na primeira linha de azure-fala.txt (na raiz do projeto).')
    return chave, (regiao or 'brazilsouth').lower().replace(' ', '')


def pedir(url, chave, dados=None, cabec=None):
    req = urllib.request.Request(url, data=dados, headers={'Ocp-Apim-Subscription-Key': chave, 'User-Agent': 'conecta-pajeu-vozes', **(cabec or {})})
    try:
        with urllib.request.urlopen(req, timeout=120) as r: return r.read()
    except urllib.error.HTTPError as e:
        motivo = {401: 'chave recusada (confira a chave e a região em azure-fala.txt)', 429: 'limite de pedidos; tente de novo em 1 minuto'}.get(e.code, e.read()[:300].decode('utf-8', 'ignore'))
        sys.exit(f'A Azure respondeu {e.code}: {motivo}')


def vozes_femininas(chave, regiao):
    lst = json.loads(pedir(f'https://{regiao}.tts.speech.microsoft.com/cognitiveservices/voices/list', chave))
    return [v for v in lst if v.get('Locale') == 'pt-BR' and v.get('Gender') == 'Female']


def sintetizar(chave, regiao, voz, partes, destino):
    audio = pedir(f'https://{regiao}.tts.speech.microsoft.com/cognitiveservices/v1', chave, ssml(voz, partes).encode('utf-8'),
                  {'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': FORMATO})
    if shutil.which('ffmpeg'):
        with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as t: t.write(audio)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', t.name, '-af', 'loudnorm=I=-18:TP=-1.5:LRA=9',
                        '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', destino], check=True)
        os.unlink(t.name)
    else:
        open(destino, 'wb').write(audio)
    dur = None
    if shutil.which('ffprobe'):
        out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', destino], capture_output=True, text=True).stdout.strip()
        dur = round(float(out)) if out else None
    return dur


def textos_padrao():
    js = "import { CONTEUDOS_PADRAO } from 'file://" + os.path.join(RAIZ, 'app', 'lib', 'conteudos.js').replace('\\', '/') + "'; console.log(JSON.stringify(CONTEUDOS_PADRAO));"
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js]))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--vozes', action='store_true', help='lista as vozes femininas pt-BR')
    ap.add_argument('--amostras', action='store_true', help='grava um trecho em cada voz feminina pt-BR (amostras-voz/)')
    ap.add_argument('--voz', help='voz para gravar os folhetos (ex.: pt-BR-FranciscaNeural)')
    ap.add_argument('--so', nargs='*', help='só estes folhetos (ids)')
    ap.add_argument('--textos', help='JSON com os folhetos (id, titulo, corpo); padrão: app/lib/conteudos.js')
    a = ap.parse_args()
    chave, regiao = credenciais()
    if a.vozes or a.amostras:
        vs = vozes_femininas(chave, regiao)
        for v in vs: print(v['ShortName'], '|', v.get('LocalName', ''), '|', v.get('VoiceType', ''), '|', ', '.join(v.get('StyleList', []) or []))
        if a.amostras:
            os.makedirs(AMOSTRAS, exist_ok=True)
            lista = {c['id']: c for c in textos_padrao()}
            pep, alerta = lista['pep'], lista['gravidez-alerta']
            partes = [(pep['titulo'], PAUSA['titulo']), (pep['corpo'][1] if len(pep['corpo']) > 1 else pep['corpo'][0], PAUSA['paragrafo'])]
            partes += [(alerta['corpo'][0], PAUSA['paragrafo'])] + [(i, PAUSA['item']) for i in alerta['corpo'][1][:4]]
            for v in vs:
                d = os.path.join(AMOSTRAS, v['ShortName'] + '.mp3')
                sintetizar(chave, regiao, v['ShortName'], partes, d)
                print('amostra:', d)
        return
    if not a.voz: sys.exit('Escolha a voz com --voz (veja --vozes ou --amostras).')
    lista = json.load(open(a.textos, encoding='utf-8')) if a.textos else textos_padrao()
    if a.so: lista = [c for c in lista if c['id'] in a.so]
    os.makedirs(SAIDA, exist_ok=True)
    mpath = os.path.join(SAIDA, 'manifest.json')
    man = json.load(open(mpath, encoding='utf-8')) if os.path.exists(mpath) else {}
    man.setdefault('itens', {}); man.pop('obs', None)
    for c in lista:
        destino = os.path.join(SAIDA, c['id'] + '.mp3')
        dur = sintetizar(chave, regiao, a.voz, trechos(c), destino)
        man['itens'][c['id']] = {'impressao': impressao(texto_do_conteudo(c)), 'arquivo': c['id'] + '.mp3', 'segundos': dur, 'voz': a.voz}
        print(f"{c['id']}: {dur} s, {os.path.getsize(destino) // 1024} KB", flush=True)
    man.update({'voz': a.voz + ' (Microsoft Azure Neural)', 'gerado': datetime.date.today().isoformat()})
    tmp = mpath + '.novo'
    json.dump(man, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); os.replace(tmp, mpath)


if __name__ == '__main__':
    main()
