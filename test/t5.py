import asyncio, json
from playwright.async_api import async_playwright
async def main():
    errs=[]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width':390,'height':844}, accept_downloads=True)
        pg = await ctx.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('C:'+m.text) if m.type=='error' else None)
        await pg.goto('file:///workspace/index.html'); await pg.wait_for_timeout(2200)
        if await pg.locator('#modal:not(.hidden)').count(): await pg.click('[data-act="close-modal"]')
        # export download
        await pg.click('.tab[data-v="ledger"]'); await pg.wait_for_timeout(400)
        async with pg.expect_download() as dl:
            await pg.click('[data-act="export"]')
        d = await dl.value
        path = '/workspace/export_test.json'
        await d.save_as(path)
        print('downloaded:', d.suggested_filename)
        # reset + import
        await pg.click('[data-act="reset"]')
        pg.on('dialog', lambda dlg: dlg.accept())
        await pg.wait_for_timeout(600)
        print('after reset:', await pg.evaluate("()=>({cash:S.cash,recipes:S.recipes.length,day:S.day})"))
        # import file via input
        await pg.set_input_files('input[type=file]', path) if await pg.locator('input[type=file]').count() else None
        print('import available:', await pg.locator('input[type=file]').count())
        # verify localStorage save/load
        await pg.evaluate("()=>{S.cash=777; window.__G.saveGame();}")
        await pg.reload(); await pg.wait_for_timeout(2200)
        if await pg.locator('#modal:not(.hidden)').count(): await pg.click('[data-act="close-modal"]')
        print('after reload cash:', await pg.evaluate("()=>S.cash"))
        # speed toggle + pause
        await pg.click('[data-act="speed"][data-v="0"]'); await pg.wait_for_timeout(300)
        c1 = await pg.evaluate("()=>S.clock"); await pg.wait_for_timeout(1200); c2 = await pg.evaluate("()=>S.clock")
        print('paused clock delta:', round(c2-c1,3))
        await pg.click('[data-act="speed"][data-v="2"]'); await pg.wait_for_timeout(1200)
        c3 = await pg.evaluate("()=>S.clock")
        print('2x clock delta:', round(c3-c2,1))
        await b.close()
    print('ERRORS:', errs[:6] if errs else 'none')
asyncio.run(main())
