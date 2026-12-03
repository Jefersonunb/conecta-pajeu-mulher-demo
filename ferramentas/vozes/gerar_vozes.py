#!/usr/bin/env python3
"""Gera as gravações do "Saiba mais" com voz feminina neural em português do Brasil.

Voz: pf_dora, do modelo Kokoro-82M (licença Apache 2.0), rodando no próprio computador (kokoro-onnx).
Nenhum texto sai do computador.

Uso:
    pip install kokoro-onnx soundfile num2words
    python3 ferramentas/vozes/gerar_vozes.py                 # todos os folhetos de app/lib/conteudos.js
    python3 ferramentas/vozes/gerar_vozes.py --so pep cadunico
    python3 ferramentas/vozes/gerar_vozes.py --textos conteudos.json   # textos editados (exportados da Gestão)

Saída: app/public/audio/folhetos/<id>.mp3 e manifest.json. O app só toca a gravação quando o texto do
folheto é exatamente o que foi gravado (impressão digital no manifest); se a coordenação editar o texto,
volta a usar a voz do aparelho até a gravação ser refeita.
"""
import argparse, datetime, json, os, re, subprocess, sys, tempfile, urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
SAIDA = os.path.join(RAIZ, 'app', 'public', 'audio', 'folhetos')
MODELOS = os.path.join(AQUI, 'modelo')
URL = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
ARQS = ['kokoro-v1.0.onnx', 'voices-v1.0.bin']
VOZ, VELOCIDADE = 'pf_dora', 0.94
PAUSA = {'titulo': 0.8, 'paragrafo': 0.55, 'item': 0.32, 'estrofe': 0.45}


def texto_do_conteudo(c):
    """Mesmo texto que o app monta (portal.js, textoDoConteudo) — base da impressão digital."""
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


# ---------- texto para a fala ----------
from num2words import num2words


def extenso(n, feminino=False, ordinal=False):
    s = num2words(int(n), lang='pt_BR', to='ordinal' if ordinal else 'cardinal')
    if ordinal and feminino:
        s = ' '.join(w[:-1] + 'a' if w.endswith('o') else w for w in s.split())
    elif feminino:
        s = re.sub(r'\bum$', 'uma', s); s = re.sub(r'\bdois$', 'duas', s)
        s = re.sub(r'\b(duz|trez|quatroc|quinh|seisc|setec|oitoc|novec)entos\b', lambda m: m.group(0)[:-2] + 'as', s)
    return s


FEMININOS = r'(horas?|semanas?|doses?|vezes|vez|consultas?|gestantes?|mulheres|pessoas?|crianças?|meninas?|semana|gramas?)'
SIGLAS = [
    (r'PE\.GOV', 'Pê É ponto Gov'), (r'DNA-HPV', 'dê ene á, agá pê vê'), (r'\bHPV\b', 'agá pê vê'),
    (r'\bHIV\b', 'agá i vê'), (r'\bCVV\b', 'cê vê vê'), (r'\bVSR\b', 'vê ésse érre'), (r'\bBPC\b', 'bê pê cê'),
    (r'\bCPF\b', 'cê pê éfe'), (r'\bDIU\b', 'diú'), (r'\bPrEP\b', 'Prép'), (r'\bPEP\b', 'Pép'), (r'\bCRAS\b', 'Crás'),
    (r'\bCREAS\b', 'Creás'), (r'CadÚnico', 'Cad Único'), (r'\bdTpa\b', 'dê tê pê á'), (r'\bdT\b', 'dê tê'),
    (r'\bUBS\b', 'u bê ésse'), (r'\bDEAM\b', 'Deám'), (r'\bINSS\b', 'i ene ésse ésse'), (r'\bIST\b', 'i ésse tê'),
    (r'\bIST?s\b', 'i ésse tês'), (r'Covid-19', 'Covid dezenove'), (r'\bEPDS\b', 'ê pê dê ésse'),
]


def para_fala(t):
    t = re.sub(r'\s*\(\d{2,3}/\d{2,3}\)', '', t)                       # "(140/90)" repete o que já foi dito
    for a, b in SIGLAS: t = re.sub(a, b, t)
    t = re.sub(r'Lei (\d{1,2})\.(\d{3})/(\d{4})', lambda m: 'Lei ' + extenso(m.group(1) + m.group(2)) + ', de ' + extenso(m.group(3)), t)
    t = re.sub(r'(\d+)ª', lambda m: extenso(m.group(1), feminino=True, ordinal=True), t)
    t = re.sub(r'(\d+)º', lambda m: extenso(m.group(1), ordinal=True), t)
    t = re.sub(r'\b(\d+)h\b', lambda m: extenso(m.group(1), feminino=True) + ' horas', t)
    t = re.sub(r'\b(\d+) g\b', lambda m: extenso(m.group(1)) + ' gramas', t)
    t = re.sub(r'\b(\d+) ' + FEMININOS + r'\b', lambda m: extenso(m.group(1), feminino=True) + ' ' + m.group(2), t)
    t = t.replace('(', ', ').replace(')', ',').replace(' – ', ', ').replace('–', ' a ')
    t = re.sub(r'\s+,', ',', t); t = re.sub(r',\s*([,.;:?!])', r'\1', t); t = re.sub(r',{2,}', ',', t)
    t = re.sub(r'\s{2,}', ' ', t).strip().rstrip(',').strip()
    if t and t[-1] not in '.!?:;': t += '.'
    return t


def trechos(c):
    """(texto, pausa depois) na ordem da leitura: título, parágrafos, itens de lista, estrofes."""
    out = [(para_fala(c['titulo']), PAUSA['titulo'])]
    for x in c.get('corpo') or []:
        if isinstance(x, dict) and x.get('estrofe'):
            out += [(para_fala(v), PAUSA['estrofe']) for v in x['estrofe']]
        elif isinstance(x, list):
            out += [(para_fala(i), PAUSA['item']) for i in x]
            out[-1] = (out[-1][0], PAUSA['paragrafo'])
        elif x:
            out.append((para_fala(x), PAUSA['paragrafo']))
    return out


def baixar_modelo():
    os.makedirs(MODELOS, exist_ok=True)
    for a in ARQS:
        p = os.path.join(MODELOS, a)
        if not os.path.exists(p):
            print('Baixando', a, '...', flush=True)
            urllib.request.urlretrieve(URL + a, p + '.parcial'); os.replace(p + '.parcial', p)
    return [os.path.join(MODELOS, a) for a in ARQS]


def textos_padrao():
    js = "import { CONTEUDOS_PADRAO } from 'file://" + os.path.join(RAIZ, 'app', 'lib', 'conteudos.js').replace('\\', '/') + "'; console.log(JSON.stringify(CONTEUDOS_PADRAO));"
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js]))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--textos', help='JSON com a lista de folhetos (id, titulo, corpo)')
    ap.add_argument('--so', nargs='*', help='gerar só estes ids')
    ap.add_argument('--mostrar', action='store_true', help='só mostra o texto preparado para a fala')
    a = ap.parse_args()
    lista = json.load(open(a.textos, encoding='utf-8')) if a.textos else textos_padrao()
    if a.so: lista = [c for c in lista if c['id'] in a.so]
    if a.mostrar:
        for c in lista: print('##', c['id']); [print(' ', t, f'[{p}s]') for t, p in trechos(c)]
        return
    import numpy as np, soundfile as sf
    from kokoro_onnx import Kokoro
    k = Kokoro(*baixar_modelo())
    os.makedirs(SAIDA, exist_ok=True)
    mpath = os.path.join(SAIDA, 'manifest.json')
    man = json.load(open(mpath, encoding='utf-8')) if os.path.exists(mpath) else {'itens': {}}
    for c in lista:
        sr, blocos = 24000, [np.zeros(int(0.25 * 24000), dtype=np.float32)]
        for t, pausa in trechos(c):
            s, sr = k.create(t, voice=VOZ, speed=VELOCIDADE, lang='pt-br')
            blocos += [s.astype(np.float32), np.zeros(int(pausa * sr), dtype=np.float32)]
        audio = np.concatenate(blocos)
        audio = audio / max(1e-6, float(np.max(np.abs(audio)))) * 0.89          # volume uniforme entre folhetos
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as w: sf.write(w.name, audio, sr)
        destino = os.path.join(SAIDA, c['id'] + '.mp3')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w.name, '-af', 'highpass=f=70,loudnorm=I=-18:TP=-1.5:LRA=7',
                        '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '40k', destino], check=True)
        os.unlink(w.name)
        dur = round(len(audio) / sr)
        man['itens'][c['id']] = {'impressao': impressao(texto_do_conteudo(c)), 'arquivo': c['id'] + '.mp3', 'segundos': dur}
        print(f"{c['id']}: {dur} s, {os.path.getsize(destino) // 1024} KB", flush=True)
    man.update({'voz': 'Dora (pf_dora, Kokoro-82M, Apache 2.0)', 'gerado': datetime.date.today().isoformat()})
    json.dump(man, open(mpath, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
