import asyncio, json
from playwright.async_api import async_playwright
from helpers import dismiss_menu, serve
async def main():
    base, stop = serve()
    errs=[]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR: '+str(e)))
        pg.on('console', lambda m: errs.append('CONSOLE: '+m.text) if m.type=='error' else None)
        await pg.goto(base + '/index.html'); await pg.wait_for_timeout(2300)
        await dismiss_menu(pg)
        probe = """()=>{const l=__G.scene(); return {
            items:l.length,
            hasCounter: l.some(i=>i.canvas===__G.view.counterCanvas()),
            hasCustomer: l.some(i=>i.canvas.width===46&&i.canvas.height===62),
            hasHomeBackdrop: l.some(i=>i.canvas===__G.view.homeCanvas()),
            jars: l.filter(i=>i.canvas.width>40&&i.canvas.height>60&&i.canvas!==__G.view.counterCanvas()&&i.canvas!==__G.view.homeCanvas()).length
        };}"""
        print('1) BOOT HOME:', json.dumps(await pg.evaluate("()=>({phase:S.phase,shopOpen:S.shopOpen,walkIns:S.customers.length,calls:S.phoneOrders.length,cash:Math.round(S.cash)})")))
        print('   scene:', json.dumps(await pg.evaluate(probe)))
        # full day in home mode
        await pg.click('[data-act="speed"][data-v="2"]')
        await pg.wait_for_timeout(38000)
        print('2) AFTER A FULL DAY IN HOME:', json.dumps(await pg.evaluate("()=>({day:S.day,walkIns:S.customers.length,calls:S.phoneOrders.length,rent:S.stats.rent,cash:Math.round(S.cash)})")))
        print('   scene:', json.dumps(await pg.evaluate(probe)))
        await pg.screenshot(path='/workspace/shot_home.png')
        # open the shop
        await pg.evaluate("()=>{S.cash=1200; window.__G.refresh();}")
        if await pg.locator('#modal:not(.hidden)').count():
            await pg.click('[data-act="close-modal"]'); await pg.wait_for_timeout(400)
        await pg.click('.tab[data-v="growth"]'); await pg.wait_for_timeout(350)
        await pg.click('[data-act="open-shop"]'); await pg.wait_for_timeout(700)
        print('3) AFTER OPEN:', json.dumps(await pg.evaluate("()=>({phase:S.phase,shopOpen:S.shopOpen,cash:Math.round(S.cash),modal:document.getElementById('modal').classList.contains('hidden')?'closed':'celebration'})")))
        print('   scene:', json.dumps(await pg.evaluate(probe)))
        await pg.click('[data-act="close-modal"]'); await pg.wait_for_timeout(400)
        await pg.wait_for_timeout(8000)
        print('4) WALK-INS NOW:', json.dumps(await pg.evaluate("()=>({walkIns:S.customers.length})")))
        await pg.screenshot(path='/workspace/shot_shopopen.png')
        await b.close()
        stop()
    print('ERRORS:', errs[:8] if errs else 'none')
asyncio.run(main())
