import asyncio, json
from playwright.async_api import async_playwright

async def main():
    errs, logs = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg.on('console', lambda m: (logs.append(f"{m.type}: {m.text}"), errs.append(m.text) if m.type=='error' else None))
        pg.on('pageerror', lambda e: errs.append('PAGEERROR: '+str(e)))
        await pg.goto('file:///workspace/index.html')
        await pg.wait_for_timeout(2500)
        if await pg.locator('#modal:not(.hidden)').count():
            await pg.click('[data-act="close-modal"]')
        await pg.wait_for_timeout(400)
        # give cash for testing
        await pg.evaluate("()=>{window.__G.state.cash=5000; window.__G.refresh();}")
        await pg.click('.tab[data-v="market"]'); await pg.wait_for_timeout(300)
        btns = pg.locator('[data-act="buy-retail"]')
        n = await btns.count()
        for i in range(n):
            await btns.nth(i).click()
            await pg.wait_for_timeout(90)
        await pg.wait_for_timeout(300)
        print('ing qty:', await pg.evaluate("()=>Object.keys(S.ing).map(k=>[k,S.ing[k].lots.reduce((a,l)=>a+l.qty,0)]).filter(x=>x[1]>0)"))
        await pg.click('.tab[data-v="kitchen"]'); await pg.wait_for_timeout(300)
        print('craft enabled count:', await pg.evaluate("()=>[...document.querySelectorAll('[data-act=craft]')].filter(b=>!b.disabled).length"))
        await pg.locator('[data-act="craft"]:not([disabled])').first.click()
        await pg.wait_for_timeout(400)
        print('queue:', await pg.evaluate("()=>window.__G.state.queue.length"))
        # recipe creator
        await pg.click('[data-act="new-recipe"]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act="rc-base"][data-v="sugar"]')
        await pg.click('[data-act="rc-flav"][data-v="yuzu"]')
        await pg.click('[data-act="rc-coat"][data-v="sourdust"]')
        await pg.wait_for_timeout(200)
        await pg.click('[data-act="rc-create"]'); await pg.wait_for_timeout(400)
        print('recipes:', await pg.evaluate("()=>window.__G.state.recipes.length"), await pg.evaluate("()=>window.__G.state.recipes[S.recipes.length-1].name"))
        # techniques
        await pg.click('[data-act="tech"]'); await pg.wait_for_timeout(300)
        await pg.locator('[data-act="toggle-tech"]:not(.pill)').first.click()
        await pg.wait_for_timeout(300)
        print('tech applied:', await pg.evaluate("()=>window.__G.state.recipes.map(r=>r.techniques.length)"))
        await pg.click('[data-act="close-modal"]'); await pg.wait_for_timeout(200)
        # open the retail shop (phase 2) before touching the counter
        await pg.evaluate("()=>{S.cash=1500; window.__G.refresh();}")
        await pg.click('.tab[data-v="growth"]'); await pg.wait_for_timeout(350)
        await pg.click('[data-act="open-shop"]'); await pg.wait_for_timeout(600)
        if await pg.locator('#modal:not(.hidden)').count(): await pg.click('[data-act="close-modal"]')
        await pg.wait_for_timeout(400)
        # growth: hire staff + advert (unlocked after the shop opens)
        await pg.click('.tab[data-v="growth"]'); await pg.wait_for_timeout(350)
        await pg.locator('[data-act="staff"][data-v="cashier"]').click(); await pg.wait_for_timeout(150)
        await pg.locator('[data-act="advert"][data-v="flyer"]').click(); await pg.wait_for_timeout(150)
        await pg.locator('[data-act="upgrade"][data-v="case"]').click(); await pg.wait_for_timeout(150)
        # counter: assign slot + price
        await pg.click('.tab[data-v="counter"]'); await pg.wait_for_timeout(250)
        await pg.locator('[data-act="slot"]').first.click(); await pg.wait_for_timeout(250)
        await pg.locator('[data-act="assign-slot"]').first.click(); await pg.wait_for_timeout(250)
        sl = pg.locator('input[data-act="price"]')
        if await sl.count():
            await sl.first.evaluate("e=>{e.value=1.6; e.dispatchEvent(new Event('input',{bubbles:true}))}")
        await pg.wait_for_timeout(300)
        print('price:', await pg.evaluate("()=>{const r=S.recipes.find(x=>S.caseSlots.includes(x.id)); return [r&&r.name, S.prices[r&&r.id]]}"))
        # run sim 8s at 2x
        await pg.click('[data-act="speed"][data-v="2"]')
        await pg.wait_for_timeout(8000)
        print('STATE', json.dumps(await pg.evaluate("()=>({cash:Math.round(S.cash*100)/100,day:S.day,clock:Math.round(S.clock),rep:+S.rep.toFixed(2),cust:S.customers.length,stock:Object.entries(S.stock).map(([k,v])=>[k,v.qty,v.fresh]),queue:S.queue.length,served:S.stats.served,rev:Math.round(S.stats.rev*100)/100})")))
        print('OVERFLOW', await pg.evaluate("()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})"))
        print('THREE?', await pg.evaluate("()=>!!document.getElementById('threeCanvas')"))
        await pg.screenshot(path='/workspace/shot_counter.png')
        await pg.click('.tab[data-v="kitchen"]'); await pg.wait_for_timeout(400); await pg.screenshot(path='/workspace/shot_kitchen.png')
        await pg.click('.tab[data-v="market"]'); await pg.wait_for_timeout(400); await pg.screenshot(path='/workspace/shot_market.png')
        await pg.click('.tab[data-v="ledger"]'); await pg.wait_for_timeout(400); await pg.screenshot(path='/workspace/shot_ledger.png')
        # reload persistence
        await pg.reload(); await pg.wait_for_timeout(2500)
        if await pg.locator('#modal:not(.hidden)').count(): await pg.click('[data-act="close-modal"]')
        await pg.wait_for_timeout(500)
        print('AFTER RELOAD', json.dumps(await pg.evaluate("()=>({cash:Math.round(S.cash*100)/100,day:S.day,recipes:S.recipes.length,stock:Object.keys(S.stock).length})")))
        await b.close()
    print('ERRORS:', json.dumps(errs[:12], indent=1) if errs else 'none')

asyncio.run(main())
