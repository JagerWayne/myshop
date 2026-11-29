import asyncio, json
from playwright.async_api import async_playwright
from helpers import dismiss_menu, serve

async def main():
    base, stop = serve()
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR: ' + str(e)))
        pg.on('console', lambda m: errs.append('CONSOLE: ' + m.text) if m.type == 'error' else None)
        await pg.goto(base + '/index.html')
        await pg.wait_for_timeout(2500)
        await dismiss_menu(pg)
        await pg.wait_for_timeout(400)
        print('1) BOOT STATE:', json.dumps(await pg.evaluate("""()=>({
            phase:S.phase, shopOpen:S.shopOpen, cash:Math.round(S.cash*100)/100,
            walkIns:S.customers.length, calls:S.phoneOrders.length,
            sceneIsHome: !document.getElementById('fallbackCanvas') ? 'three' : '2d',
            hudPhase: document.getElementById('chipPhase').textContent.trim(),
            custSprite: __G.scene().filter(i=>i.w===46).length,
            jarSprite: __G.scene().filter(i=>i.w>50&&i.w<80&&i.h>70).length
        })""")))
        # advance time -> only phone calls, never walk-ins
        await pg.click('[data-act="speed"][data-v="2"]')
        await pg.wait_for_timeout(12000)
        st = await pg.evaluate("()=>({walkIns:S.customers.length, calls:S.phoneOrders.length, day:S.day, clock:Math.round(S.clock), cash:Math.round(S.cash*100)/100})")
        print('2) AFTER 12s @2x:', json.dumps(st))
        await pg.screenshot(path='/workspace/shot_home.png')
        # open the shop
        await pg.evaluate("()=>{S.cash=2000; window.__G.refresh();}")
        await pg.click('.tab[data-v="growth"]'); await pg.wait_for_timeout(400)
        await pg.click('[data-act="open-shop"]'); await pg.wait_for_timeout(600)
        print('3) AFTER OPEN:', json.dumps(await pg.evaluate("""()=>({
            phase:S.phase, shopOpen:S.shopOpen, cash:Math.round(S.cash*100)/100,
            lease:S.leasePaid, hudPhase:document.getElementById('chipPhase').textContent.trim(),
            modal: document.getElementById('modal').classList.contains('hidden')?'closed':'open'
        })""")))
        await pg.screenshot(path='/workspace/shot_open.png')
        await pg.click('[data-act="close-modal"]'); await pg.wait_for_timeout(400)
        await pg.wait_for_timeout(9000)
        print('4) WALK-INS AFTER OPEN:', json.dumps(await pg.evaluate("()=>({walkIns:S.customers.length, served:S.stats.served, rev:Math.round(S.stats.rev*100)/100})")))
        await pg.screenshot(path='/workspace/shot_shopopen.png')
        # relayout check
        print('5) OVERFLOW:', await pg.evaluate("()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})"))
        await b.close()
        stop()
    print('ERRORS:', errs[:8] if errs else 'none')

asyncio.run(main())
