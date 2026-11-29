import asyncio, json
from playwright.async_api import async_playwright

async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR: '+str(e)))
        pg.on('console', lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await pg.goto('file:///workspace/index.html')
        await pg.wait_for_timeout(2500)
        if await pg.locator('#modal:not(.hidden)').count(): await pg.click('[data-act="close-modal"]')
        await pg.evaluate("()=>{S.cash=3000; S.satAvg=60; window.__G.refresh();}")
        # buy 3kg of key ingredients
        await pg.click('.tab[data-v="market"]'); await pg.wait_for_timeout(300)
        for i,k in enumerate(["sugar","cocoa","butter","gelatin","almond","honey","strawberry","matcha","seasalt","hazelnut","espresso","chili","lavender","yuzu","mint","goldleaf","sourdust","darkglaze","sprinkles","powder"]):
            idx = await pg.evaluate("k=>Object.keys(ING).indexOf(k)", k)
            for _ in range(2):
                await pg.locator('[data-act="buy-retail"]').nth(idx).click(); await pg.wait_for_timeout(60)
        await pg.wait_for_timeout(300)
        # craft many recipes
        await pg.click('.tab[data-v="kitchen"]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act="batch"][data-v="3"]'); await pg.wait_for_timeout(200)
        await pg.evaluate("""()=>{const ok=S.recipes.filter(r=>__G.haveIngredients(r,3)).slice(0,10);ok.forEach(r=>__G.queueCraft(r,3,false));}""")
        await pg.wait_for_timeout(500)
        print('lots:', await pg.evaluate("()=>Object.entries(S.ing).map(([k,v])=>v.lots.reduce((a,l)=>a+l.qty,0)).filter(x=>x>0)"))
        print('have:', await pg.evaluate("()=>S.recipes.filter(r=>__G.haveIngredients(r,3)).length"), 'cash', await pg.evaluate("()=>Math.round(S.cash*100)/100"))
        print('queue:', await pg.evaluate("()=>S.queue.length"))
        # wait for crafts to finish, then display stocked recipes
        await pg.wait_for_timeout(6000)
        await pg.evaluate("""()=>{const withStock=S.recipes.filter(r=>S.stock[r.id]&&S.stock[r.id].qty>0);for(let i=0;i<4&&i<withStock.length;i++)S.caseSlots[i]=withStock[i].id;window.__G.refresh();}""")
        await pg.wait_for_timeout(300)
        # hire cashier + set fair prices
        # Phase 2: open the retail shop (the only trigger for walk-in customers)
        await pg.evaluate("()=>{S.staff.cashier=1; S.settings.autoCashier=true; for(const r of S.recipes) S.prices[r.id]=1.0; window.__G.refresh();}")
        await pg.click('.tab[data-v="growth"]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act="open-shop"]'); await pg.wait_for_timeout(600)
        print('phase after open:', await pg.evaluate("()=>[S.phase,S.shopOpen]"))
        if await pg.locator('#modal:not(.hidden)').count(): await pg.click('[data-act="close-modal"]')
        await pg.wait_for_timeout(400)
        await pg.click('[data-act="speed"][data-v="2"]')
        await pg.wait_for_timeout(20000)
        print('MID', json.dumps(await pg.evaluate("()=>({clock:Math.round(S.clock),rep:+S.rep.toFixed(2),satAvg:Math.round(S.satAvg),served:S.stats.served,angry:S.stats.angry,rev:Math.round(S.stats.rev*100)/100,cust:S.customers.length,stock:Object.entries(S.stock).map(([k,v])=>v.qty)})")))
        await pg.screenshot(path='/workspace/shot_shop.png')
        # run to end of day
        for _ in range(6):
            await pg.wait_for_timeout(8000)
            done = await pg.evaluate("()=>S.day")
            if done > 1: break
        print('END', json.dumps(await pg.evaluate("()=>({day:S.day,rep:+S.rep.toFixed(2),cash:Math.round(S.cash*100)/100,rev:Math.round(S.stats.rev*100)/100,days:S.stats.days})")))
        if await pg.locator('#modal:not(.hidden)').count():
            print('MODAL TEXT:', (await pg.locator('#modalCard').inner_text())[:400].replace('\n',' | '))
            await pg.screenshot(path='/workspace/shot_summary.png')
            await pg.click('[data-act="close-modal"]')
        await pg.wait_for_timeout(500)
        await pg.click('.tab[data-v="ledger"]'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/workspace/shot_ledger.png')
        await pg.click('.tab[data-v="counter"]'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/workspace/shot_counter.png')
        # small viewport check
        await pg.set_viewport_size({'width':375,'height':667}); await pg.wait_for_timeout(600)
        print('OVERFLOW 375:', await pg.evaluate("()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,bw:document.body.scrollWidth})"))
        await pg.screenshot(path='/workspace/shot_375.png')
        await b.close()
    print('ERRORS:', errs[:10] if errs else 'none')

asyncio.run(main())
