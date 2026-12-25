import {test, expect, chromium, webkit} from "@playwright/test";
import {mockLocalSession} from "./local-session";
for(const engine of [chromium,webkit]){
  test(engine.name()+" responsive routes", async()=>{
    test.setTimeout(240000);
    const browser=await engine.launch();
    try {
      for(const width of [320,390,430,1440]){
        const page=await browser.newPage({viewport:{width,height:850}});
        await mockLocalSession(page);
        for(const route of ["panel","isler","cari","yevmiye","teklif"]){
          await page.goto(process.env.BASE_URL+"/"+route);
          await expect(page.locator("main.app-workspace")).toBeVisible({timeout:30000});
          await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          if(route==="panel") await page.screenshot({path:process.env.TEMP+"/yev-road-"+process.env.VIEW_PHASE+"-"+engine.name()+"-"+width+".png",animations:"disabled"});
        }
        await page.close();
      }
    } finally {await browser.close();}
  });
}
