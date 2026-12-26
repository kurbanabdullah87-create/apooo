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
          await expect(page.locator("main.app-workspace"), {message: `${width}px /${route}`}).toBeVisible({timeout:30000});
          await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          if(route==="panel") await page.screenshot({path:process.env.TEMP+"/yev-road-"+process.env.VIEW_PHASE+"-"+engine.name()+"-"+width+".png",animations:"disabled"});
        }
        await page.close();
      }
    } finally {await browser.close();}
  });
}
test("narrow expense form keeps its save action reachable", async ({page}) => {
  await page.setViewportSize({width:320,height:400});
  await mockLocalSession(page);
  await page.goto((process.env.BASE_URL || "http://127.0.0.1:4173")+"/panel");
  await page.getByRole("button",{name:"Gider ekle"}).first().click();
  await expect(page.getByRole("spinbutton",{name:"Tutar (TL)"})).toBeVisible();
  await expect(page.getByLabel("Tarih",{exact:true})).toBeVisible();
  const save=page.getByRole("button",{name:"Kaydet"});
  await expect(save).toBeVisible();
  await save.scrollIntoViewIfNeeded();
  const box=await save.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y+box!.height).toBeLessThanOrEqual(400);
});
test("other core screens fit a 320px viewport", async ({page}) => {
  await page.setViewportSize({width:320,height:640});
  await mockLocalSession(page);
  for(const route of ["banka","randevu","ayarlar","rapor","stok"]){
    await page.goto((process.env.BASE_URL || "http://127.0.0.1:4173")+"/"+route);
    await expect(page.locator("main.app-workspace")).toBeVisible({timeout:30000});
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
});
test("new job form keeps save reachable on a short phone", async ({page}) => {
  await page.setViewportSize({width:320,height:320});
  await mockLocalSession(page);
  await page.goto((process.env.BASE_URL || "http://127.0.0.1:4173")+"/isler?action=new");
  const save=page.getByRole("button",{name:"Kaydet"}).last();
  await expect(save).toBeVisible({timeout:30000});
  await save.scrollIntoViewIfNeeded();
  const box=await save.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y+box!.height).toBeLessThanOrEqual(320);
});
test("shared typography uses the available Turkish font", async ({page}) => {
  await mockLocalSession(page);
  await page.goto((process.env.BASE_URL || "http://127.0.0.1:4173")+"/panel");
  await expect(page.locator("main.app-workspace")).toBeVisible();
  expect(await page.locator("body").evaluate(node=>getComputedStyle(node).fontFamily)).toContain("IBM Plex Sans");
});
test("payment form exposes named fields on a short phone", async ({page}) => {
  await page.setViewportSize({width:320,height:400});
  await mockLocalSession(page);
  await page.goto((process.env.BASE_URL || "http://127.0.0.1:4173")+"/panel");
  await page.getByRole("button",{name:"Tahsilat al"}).first().click();
  await expect(page.getByRole("textbox",{name:"Alınan tutar"})).toBeVisible();
  await expect(page.getByLabel("Tarih",{exact:true})).toBeVisible();
  await page.getByText("Daha fazla alan").click();
  const transfer=page.getByRole("group",{name:"Ödeme şekli"}).getByRole("button",{name:"Havale"});
  await transfer.click();
  await expect(transfer).toHaveAttribute("aria-pressed","true");
  const save=page.getByRole("button",{name:"Kaydet"}).last();
  await expect(save).toBeVisible();
});
