import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        await pg.goto('file:///workspace/index.html'); await pg.wait_for_timeout(2300)
        if await pg.locator('#modal:not(.hidden)').count(): await pg.click('[data-act="close-modal"]')
        await pg.evaluate("()=>{S.cash=2500; window.__G.refresh();}")
        # buy ingredients + bake so the oven glows and the rack has goods
        await pg.click('.tab[data-v="market"]'); await pg.wait_for_timeout(350)
        btns = pg.locator('[data-act="buy-retail"]'); n = await btns.count()
        for i in range(n): await btns.nth(i).click(); await pg.wait_for_timeout(45)
        await pg.evaluate("()=>{S.recipes.slice(0,5).forEach(r=>__G.queueCraft(r,3,false));}")
        await pg.wait_for_timeout(4000)
        await pg.click('.tab[data-v="counter"]'); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/workspace/shot_home.png')
        # calls modal
        await pg.click('[data-act="calls"]'); await pg.wait_for_timeout(450)
        await pg.screenshot(path='/workspace/shot_calls.png')
        await pg.click('[data-act="close-modal"]'); await pg.wait_for_timeout(300)
        # open the shop -> celebration
        await pg.click('.tab[data-v="growth"]'); await pg.wait_for_timeout(350)
        await pg.click('[data-act="open-shop"]'); await pg.wait_for_timeout(700)
        await pg.screenshot(path='/workspace/shot_open.png')
        await pg.click('[data-act="close-modal"]'); await pg.wait_for_timeout(500)
        await pg.wait_for_timeout(6000)
        await pg.screenshot(path='/workspace/shot_shopopen.png')
        await b.close()
asyncio.run(main())
