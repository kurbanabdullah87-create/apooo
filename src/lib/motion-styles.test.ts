import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
function sources(dir:string):string[] {
  return readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
    const path=join(dir,e.name);
    if(["security","integrations"].includes(e.name)||/\.gen\.|\.types\.|\.server\.|^types\.ts$|^supabase\.ts$/.test(e.name)) return [];
    return e.isDirectory()?sources(path):/\.(css|tsx?|jsx?)$/.test(e.name)&&!e.name.includes(".test.")?[path]:[];
  });
}
describe("hareket stilleri",()=>{
  it("yasaklı geçiş ve maske desenleri içermez",()=>{
    const forbidden=["@view"+"-transition","startView"+"Transition","animation"+"-timeline","mask"+"-image",".app-workspace :is("+"[class*="];
    const found=sources("src").flatMap(path=>{
      const text=readFileSync(path,"utf8");
      return forbidden.filter(pattern=>text.includes(pattern)).map(pattern=>path+": "+pattern);
    });
    expect(found).toEqual([]);
  });
  it("ortak sayfa ve arka plan hareketi yalnız transform ve opacity kullanır",()=>{
    const css=readFileSync("src/styles.css","utf8");
    for(const name of ["page-enter","ambient-drift"]) {
      const match=css.match(new RegExp("@keyframes\\s+"+name+"\\s*\\{((?:[^{}]*\\{[^{}]*\\})+)\\s*\\}"));
      expect(match, name).toBeTruthy();
      const props=[...(match?.[1]??"").matchAll(/(?:^|[;{])\s*([\w-]+)\s*:/g)].map(m=>m[1]);
      expect(props.length).toBeGreaterThan(0);
      expect(props.every(p=>p==="transform"||p==="opacity")).toBe(true);
    }
  });
});
