import asyncio, json
from playwright.async_api import async_playwright
async def main():
    errs=[]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('C:'+m.text) if m.type=='error' else None)
        await pg.goto('file:///workspace/index.html'); await pg.wait_for_timeout(2300)
        await pg.click('[data-act="close-modal"]'); await pg.wait_for_timeout(400)
        print('HUD widths:', await pg.evaluate("""()=>{const r=[...document.querySelectorAll('.hudrow')].map(x=>({w:Math.round(x.getBoundingClientRect().width),sw:x.scrollWidth,items:[...x.children].filter(c=>c.offsetParent).map(c=>Math.round(c.getBoundingClientRect().width))}));return r;}"""))
        # --- migration guard: SHOP without shopOpen must reset to HOME ---
        await pg.evaluate("""()=>{__G.saveGame(); const bad=JSON.parse(localStorage.getItem('sweet_tycoon_save_v1')); bad.phase='SHOP'; bad.shopOpen=false; bad.cash=999; localStorage.setItem('sweet_tycoon_save_v1',JSON.stringify(bad));}""")
        await pg.reload(); await pg.wait_for_timeout(2300)
        await pg.click('[data-act="close-modal"]'); await pg.wait_for_timeout(300)
        print('MIGRATION (invalid SHOP):', json.dumps(await pg.evaluate("()=>({phase:S.phase,shopOpen:S.shopOpen,cash:Math.round(S.cash*100)/100,walkIns:S.customers.length})")))
        # --- migration guard: legacy save (no phase) keeps shop progress ---
        await pg.evaluate("""()=>{__G.saveGame(); const legacy=JSON.parse(localStorage.getItem('sweet_tycoon_save_v1')); delete legacy.phase; delete legacy.shopOpen; legacy.stock=legacy.stock||{}; legacy.adverts=[]; legacy.customers=[]; localStorage.setItem('sweet_tycoon_save_v1',JSON.stringify(legacy));}""")
        await pg.reload(); await pg.wait_for_timeout(2300)
        await pg.click('[data-act="close-modal"]'); await pg.wait_for_timeout(300)
        print('MIGRATION (legacy, no stock):', json.dumps(await pg.evaluate("()=>({phase:S.phase,shopOpen:S.shopOpen,cash:Math.round(S.cash*100)/100})")))
        # --- deliver a phone order end to end ---
        await pg.evaluate("()=>{S.cash=2500; window.__G.refresh();}")
        await pg.click('.tab[data-v="market"]'); await pg.wait_for_timeout(400)
        btns = pg.locator('[data-act="buy-retail"]'); n = await btns.count()
        for i in range(n):
            await btns.nth(i).click(); await pg.wait_for_timeout(60)
        await pg.click('.tab[data-v="counter"]'); await pg.wait_for_timeout(400)
        print('CALLS:', await pg.evaluate("()=>S.phoneOrders.map(o=>[o.title,o.qty,o.tier,o.tag,o.pay,o.due])"))
        # bake what the call wants
        await pg.evaluate("""()=>{const o=S.phoneOrders[0]; if(!o) return; const r=S.recipes.find(x=>x.tags.includes(o.tag)&&x.tier>=o.tier); if(r){__G.queueCraft(r,Math.max(o.qty,3),false);} else {const q=S.recipes.find(x=>x.tags.includes(o.tag)); if(q){q.tier=o.tier; refreshRecipe(q); __G.queueCraft(q,Math.max(o.qty,3),false);}} }""")
        await pg.wait_for_timeout(16000)
        await pg.click('.tab[data-v="counter"]'); await pg.wait_for_timeout(400)
        print('DELIVER BTN enabled:', await pg.evaluate("()=>[...document.querySelectorAll('[data-act=deliver-phone]')].map(b=>b.disabled)"))
        before = await pg.evaluate("()=>S.cash")
        await pg.locator('[data-act="deliver-phone"]:not([disabled])').first.click()
        await pg.wait_for_timeout(500)
        print('DELIVER:', json.dumps(await pg.evaluate("()=>({cash:Math.round(S.cash*100)/100,calls:S.phoneOrders.length,done:S.stats.callsDone})")), 'cashBefore', before)
        await pg.screenshot(path='/workspace/shot_home2.png')
        await b.close()
    print('ERRORS:', errs[:6] if errs else 'none')
asyncio.run(main())
