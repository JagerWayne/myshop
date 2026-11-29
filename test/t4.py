import asyncio, json
from playwright.async_api import async_playwright
async def main():
    errs=[]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':390,'height':844})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('C:'+m.text) if m.type=='error' else None)
        await pg.goto('file:///workspace/index.html'); await pg.wait_for_timeout(2200)
        if await pg.locator('#modal:not(.hidden)').count(): await pg.click('[data-act="close-modal"]')
        await pg.evaluate("()=>{S.cash=600;}")
        await pg.click('.tab[data-v="market"]'); await pg.wait_for_timeout(300)
        # buy 3kg each of everything
        btns = pg.locator('[data-act="buy-retail"]'); n = await btns.count()
        for i in range(n):
            await btns.nth(i).click(); await pg.wait_for_timeout(50)
        await pg.evaluate("()=>{S.recipes.forEach(r=>__G.queueCraft(r,4,false));}")
        await pg.evaluate("()=>{S.staff.cashier=2; S.settings.autoCashier=true;}")
        # accept a contract offer
        await pg.click('.tab[data-v="counter"]'); await pg.wait_for_timeout(400)
        off = pg.locator('[data-act="accept-offer"]')
        print('offers:', await off.count())
        if await off.count(): await off.first.click(); await pg.wait_for_timeout(300)
        print('contracts:', await pg.evaluate("()=>S.contracts.map(c=>({t:c.title,q:c.qty,tier:c.tier,tag:c.tag,pay:c.pay,due:c.due}))"))
        # run 3 days at 2x
        for d in range(3):
            await pg.evaluate("()=>{S.speed=2;}")
            await pg.wait_for_timeout(30000)
            if await pg.locator('#modal:not(.hidden)').count():
                print('SUMMARY:', (await pg.locator('#modalCard').inner_text()).replace('\n',' | ')[:300])
                await pg.click('[data-act="close-modal"]'); await pg.wait_for_timeout(400)
        st = await pg.evaluate("()=>({day:S.day,cash:Math.round(S.cash*100)/100,rep:+S.rep.toFixed(2),days:S.stats.days.map(d=>[d.day,Math.round(d.rev*100)/100,d.served,d.angry,d.sat]),offers:S.offers.length,contracts:S.contracts.length})")
        print('STATE', json.dumps(st))
        # deliver a contract if possible
        print('canDeliver:', await pg.evaluate("()=>S.contracts.map(c=>!!__G.canDeliver(c))"))
        # export/import round trip
        js = await pg.evaluate("()=>JSON.stringify(S)")
        await pg.evaluate("(j)=>{try{__G.state; window.__importTest=j;}catch(e){}}", js)
        await b.close()
    print('ERRORS:', errs[:8] if errs else 'none')
asyncio.run(main())
