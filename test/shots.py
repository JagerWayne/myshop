import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        await pg.goto('file:///workspace/index.html'); await pg.wait_for_timeout(2200)
        if await pg.locator('#modal:not(.hidden)').count(): await pg.click('[data-act="close-modal"]')
        await pg.evaluate("()=>{S.cash=900;}")
        await pg.click('.tab[data-v="market"]'); await pg.wait_for_timeout(300)
        btns = pg.locator('[data-act="buy-retail"]'); n = await btns.count()
        for i in range(n): await btns.nth(i).click(); await pg.wait_for_timeout(40)
        await pg.evaluate("()=>{S.recipes.slice(0,8).forEach(r=>__G.queueCraft(r,6,false)); S.staff.cashier=1; S.settings.autoCashier=true;}")
        await pg.wait_for_timeout(7000)
        await pg.evaluate("()=>{const ws=S.recipes.filter(r=>S.stock[r.id]&&S.stock[r.id].qty>0);for(let i=0;i<6&&i<ws.length;i++)S.caseSlots[i]=ws[i].id; window.__G.refresh();}")
        await pg.evaluate("()=>{S.speed=1;}")
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/workspace/shot_shop.png')
        for t,f in [('counter','shot_counter.png'),('kitchen','shot_kitchen.png'),('market','shot_market.png'),('growth','shot_growth.png'),('ledger','shot_ledger.png')]:
            await pg.click(f'.tab[data-v="{t}"]'); await pg.wait_for_timeout(500); await pg.screenshot(path=f'/workspace/{f}')
        # recipe creator modal
        await pg.click('.tab[data-v="kitchen"]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act="new-recipe"]'); await pg.wait_for_timeout(400)
        await pg.click('[data-act="rc-base"][data-v="cocoa"]')
        await pg.click('[data-act="rc-flav"][data-v="matcha"]')
        await pg.click('[data-act="rc-coat"][data-v="goldleaf"]')
        await pg.wait_for_timeout(400); await pg.screenshot(path='/workspace/shot_creator.png')
        await b.close()
asyncio.run(main())
