import asyncio, json, sys
from playwright.async_api import async_playwright
from helpers import dismiss_menu, serve

async def main():
    base, stop = serve()
    errs, logs = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg.on('console', lambda m: (logs.append(f"{m.type}: {m.text}"), errs.append(m.text) if m.type=='error' else None))
        pg.on('pageerror', lambda e: errs.append('PAGEERROR: '+str(e)))
        await pg.goto(base + '/index.html')
        await pg.wait_for_timeout(2500)
        # dismiss welcome
        await dismiss_menu(pg)
        await pg.wait_for_timeout(500)
        # tab sweep
        for t in ['counter','kitchen','market','growth','ledger']:
            await pg.click(f'.tab[data-v="{t}"]')
            await pg.wait_for_timeout(350)
        # market buy first — crafting needs the ingredients in the pantry
        await pg.evaluate("()=>{window.__G.state.cash=5000; window.__G.refresh();}")
        await pg.click('.tab[data-v="market"]')
        await pg.wait_for_timeout(250)
        buys = pg.locator('[data-act="buy-retail"]')
        nbuy = await buys.count()
        for i in range(nbuy):
            await buys.nth(i).click()
            await pg.wait_for_timeout(60)
        print('ingredients bought:', nbuy)
        # kitchen: craft first recipe
        await pg.click('.tab[data-v="kitchen"]')
        await pg.wait_for_timeout(300)
        craft = pg.locator('[data-act="craft"]:not([disabled])')
        n = await craft.count()
        print('craft buttons:', n)
        if n: await craft.nth(0).click()
        await pg.wait_for_timeout(400)
        # recipe creator
        await pg.click('[data-act="new-recipe"]')
        await pg.wait_for_timeout(300)
        await pg.click('[data-act="rc-base"][data-v="sugar"]')
        await pg.click('[data-act="rc-flav"][data-v="yuzu"]')
        await pg.click('[data-act="rc-coat"][data-v="sourdust"]')
        await pg.wait_for_timeout(200)
        await pg.click('[data-act="rc-create"]')
        await pg.wait_for_timeout(400)
        # open the shop (staff, adverts and display slots are shop-phase features)
        await pg.evaluate("()=>{window.__G.state.cash=1200; window.__G.refresh();}")
        await pg.click('.tab[data-v="growth"]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act="open-shop"]'); await pg.wait_for_timeout(700)
        if await pg.locator('#modal:not(.hidden)').count(): await pg.click('[data-act="close-modal"]')
        await pg.wait_for_timeout(400)
        print('PHASE', await pg.evaluate("()=>[S.phase,S.shopOpen]"))
        # growth: hire staff + advert
        await pg.click('.tab[data-v="growth"]')
        await pg.wait_for_timeout(250)
        await pg.locator('[data-act="staff"][data-v="cashier"]').click()
        await pg.wait_for_timeout(200)
        await pg.locator('[data-act="advert"][data-v="flyer"]').click()
        await pg.wait_for_timeout(200)
        # counter: assign slot
        await pg.click('.tab[data-v="counter"]')
        await pg.wait_for_timeout(250)
        await pg.locator('[data-act="slot"]').first.click()
        await pg.wait_for_timeout(250)
        await pg.locator('[data-act="assign-slot"]').first.click()
        await pg.wait_for_timeout(250)
        # price slider
        sl = pg.locator('input[data-act="price"]')
        print('sliders:', await sl.count())
        if await sl.count():
            await sl.first.evaluate("e=>{e.value=1.6; e.dispatchEvent(new Event('input',{bubbles:true}))}")
        await pg.wait_for_timeout(300)
        # run sim
        await pg.click('[data-act="speed"][data-v="2"]')
        await pg.wait_for_timeout(6000)
        st = await pg.evaluate("()=>({cash:S.cash,day:S.day,clock:Math.round(S.clock),rep:+S.rep.toFixed(2),cust:S.customers.length,stock:Object.keys(S.stock).length,queue:S.queue.length,recipes:S.recipes.length})")
        print('STATE', json.dumps(st))
        # overflow check
        ov = await pg.evaluate("()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,bodyW:document.body.scrollWidth})")
        print('OVERFLOW', ov)
        await pg.screenshot(path='/workspace/shot_counter.png')
        await pg.click('.tab[data-v="kitchen"]'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/workspace/shot_kitchen.png')
        await pg.click('.tab[data-v="market"]'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/workspace/shot_market.png')
        await b.close()
        stop()
    print('CONSOLE ERRORS:', json.dumps(errs[:15], indent=1) if errs else 'none')
    print('LOGS:', json.dumps(logs[:10], indent=1))

asyncio.run(main())
