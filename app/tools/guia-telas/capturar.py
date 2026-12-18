import asyncio, sys
from playwright.async_api import async_playwright
import sys
# Captura as telas do Guia de navegação. Uso: python3 capturar.py http://localhost:18081 pasta-de-saida
B=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:18081'
OUT=(sys.argv[2] if len(sys.argv)>2 else 'telas').rstrip('/')+'/'
import os; os.makedirs(OUT, exist_ok=True)
async def shot(pg, nome, espera=900):
    await pg.wait_for_timeout(espera); await pg.mouse.move(1279,799)
    await pg.screenshot(path=OUT+nome+'.png'); print('ok', nome)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width':1280,'height':800}, device_scale_factor=1)
        await ctx.add_init_script("try{localStorage.setItem('cpm-tema','claro');localStorage.setItem('cpm-dicas','0');['publico','portal','equipe','coop'].forEach(k=>localStorage.setItem('cpm-tour-'+k,'1'))}catch(e){}")
        pg = await ctx.new_page()
        erros=[]; pg.on('pageerror', lambda e: erros.append(str(e)))
        await pg.goto(B+'/'); await shot(pg,'publico-inicio',1500)
        await pg.goto(B+'/#portal-pedir'); await pg.reload(); await shot(pg,'publico-pedir')
        await pg.goto(B+'/#portal'); await pg.reload(); await pg.wait_for_timeout(800)
        for nome, txt in [('publico-rede','Direitos e rede de proteção'),('publico-participe','Participe'),('publico-saiba','Saiba mais'),('publico-unidades','Unidades de saúde')]:
            await pg.goto(B+'/#portal'); await pg.reload(); await pg.wait_for_timeout(700)
            await pg.locator('.casa', has_text=txt).first.click(); await shot(pg,nome)
        await pg.goto(B+'/#equipe'); await pg.reload(); await shot(pg,'login-equipe')
        # portal da mulher (cidadã de teste)
        await pg.goto(B+'/#portal-entrar'); await pg.reload(); await pg.wait_for_timeout(1000)
        await shot(pg,'publico-entrar',200)
        await pg.fill('#pt-doc','demo@conecta-pajeu.exemplo'); await pg.fill('#formportal input[type=password]','demo-cidada')
        await pg.press('#formportal input[type=password]','Enter'); await shot(pg,'portal-inicio',1800)
        for aba in ['agenda','cuidados','mensagens','pressao','rede','participe','conta']:
            el = pg.locator('[data-act="portal-aba"][data-v="%s"]'%aba).first
            if await el.count(): await el.click(); await shot(pg,'portal-'+aba,900)
        # sair do portal: limpar contexto
        await ctx.clear_cookies()
        await pg.goto(B+'/#equipe'); await pg.reload(); await pg.wait_for_timeout(900)
        await pg.fill('#lg-login','demo@conecta-pajeu.exemplo'); await pg.fill('#lg-senha','demo-servico'); await pg.press('#lg-senha','Enter')
        await pg.wait_for_timeout(2500)
        rotas = ['enfermeira-inicio','enfermeira-agenda','enfermeira-mensagens','enfermeira-mulheres','enfermeira-dia','enfermeira-indicadores','enfermeira-alertas','enfermeira-novo','regulacao-fila','especialista-consultas','especialista-atendimento','gestao-painel','gestao-movel','gestao-conteudos','gestao-protocolos','gestao-unidades','gestao-usuarios','gestao-acessos','rede-recebidos','rede-comunicacoes','rede-servicos','rede-participacao','rede-relatorio','enfermeira-teleconsultas']
        for r in rotas:
            await pg.evaluate("h=>{location.hash=h}", r); await pg.wait_for_timeout(300)
            await shot(pg,'eq-'+r,1100)
        # ficha
        await pg.evaluate("h=>{location.hash=h}", 'enfermeira-mulheres'); await pg.wait_for_timeout(900)
        f = pg.locator('text=Maria das Dores Silva').first
        if await f.count():
            await f.click(); await pg.wait_for_timeout(700)
            r = pg.locator('.modalwrap input[type=radio]').first
            if await r.count():
                await r.check(); await pg.locator('.modalwrap button', has_text='Abrir').first.click()
            await shot(pg,'eq-ficha',1500)
            await pg.mouse.wheel(0,700); await shot(pg,'eq-ficha2',600)
        await pg.keyboard.press('Escape')
        await pg.evaluate("h=>{location.hash=h}", 'enfermeira-inicio'); await pg.wait_for_timeout(600)
        c = pg.locator('[data-act="conta"]').first
        if await c.count(): await c.click(); await shot(pg,'eq-conta',1200)
        await pg.goto(B+'/cooperacao.html'); await shot(pg,'coop-painel',3000)
        for h,n in [('#/tabira-solidao/dados/onde','coop-dados'),('#/tabira-solidao/mapa','coop-mapa'),('#/tabira-solidao/sinais','coop-sinais'),('#/tabira-solidao/mulher/painel','coop-mulher'),('#/tabira-solidao/tempo','coop-tempo')]:
            await pg.goto(B+'/cooperacao.html'+h); await pg.wait_for_timeout(2500)
            await pg.evaluate('()=>{const a=document.querySelector("[data-act=aba]"); if(a) scrollTo(0,a.getBoundingClientRect().top+scrollY-70)}')
            await shot(pg,n,800)
        print('erros', erros[:5]); await b.close()
asyncio.run(main())
