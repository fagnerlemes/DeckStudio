import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const root=process.cwd(), directory=path.join(root,"test-results",`native-icons-${Date.now()}`), data=path.join(directory,"data");
await fs.mkdir(data,{recursive:true});
const report={passed:false,version:"1.1.0-alpha.3.1",directory,checks:[]};
let child,browser,page;
const invoke=(command,args={})=>page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args),{command,args});
const click=name=>page.getByRole("button",{name,exact:true}).evaluate(el=>el.click());
async function search(name) {
  await page.getByRole("button",{name:"Adicionar botão",exact:true}).first().evaluate(el=>el.click());
  await page.getByLabel("Tipo de ação").selectOption("url");
  await page.getByLabel("Endereço do site").fill("https://web.whatsapp.com/");
  await page.getByLabel("Nome do botão").fill(name);
  await click("Buscar ícones"); await click("Buscar");
}
async function screenshot(name) {
  const panel=page.locator(".icon-search-panel"); await panel.scrollIntoViewIfNeeded();
  const box=await panel.boundingBox(); const cdp=await browser.contexts()[0].newCDPSession(page);
  const png=await cdp.send("Page.captureScreenshot",{format:"png",clip:{...box,scale:1}});
  await fs.writeFile(path.join(directory,name),Buffer.from(png.data,"base64")); await cdp.detach();
}
try {
  child=spawn(path.join(root,"src-tauri/target/debug/deck-studio.exe"),[],{
    windowsHide:true,stdio:"ignore",env:{...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(directory,"webview"),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:"--remote-debugging-port=9454"},
  });
  for(let n=0;n<70;n++) {try {browser=await chromium.connectOverCDP("http://127.0.0.1:9454",{timeout:700});break;}catch{await new Promise(r=>setTimeout(r,300));}}
  if(!browser)throw Error("Native preview unavailable");
  await expect.poll(()=>{page=browser.contexts()[0].pages().find(p=>p.url().includes("tauri.localhost"));return !!page;}).toBe(true);
  page.setDefaultTimeout(15000);
  await expect(page.locator(".deck-tile")).toHaveCount(6,{timeout:20000});
  const initial=await invoke("load_config");
  expect(path.resolve(initial.dataDir)).toBe(data);
  const originalIds=new Set(initial.config.profiles[0].pages[0].buttons.map(button=>button.id));
  const requests=[];
  page.on("request",request=>{if(request.url().startsWith("https://api.iconify.design/"))requests.push(request.url());});
  await search("WhatsApp Web");
  const logo=page.getByRole("button",{name:"Usar ícone logos:whatsapp-icon",exact:true});await expect(logo).toBeEnabled({timeout:25000});
  const pixels=await logo.locator("img").evaluate(img=>{
    const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d");x.drawImage(img,0,0,128,128);const d=x.getImageData(0,0,128,128).data;let green=0;
    for(let i=0;i<d.length;i+=4)if(d[i+3]>200&&d[i+1]>d[i]+30&&d[i+1]>d[i+2]+30)green++;return green;
  });expect(pixels).toBeGreaterThan(2000);
  await screenshot("whatsapp-search.png");
  await logo.evaluate(el=>el.click()); await click("Salvar botão");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const config=(await invoke("load_config")).config;
  const saved=config.profiles[0].pages[0].buttons.find(b=>!originalIds.has(b.id));
  expect(saved.name).toBe("WhatsApp Web");
  expect(saved.image).toMatch(/^data:image\/png;base64,/);expect(saved.iconSource).toContain("logos:whatsapp-icon");
  expect(requests.some(url=>new URL(url).searchParams.get("query")==="whatsapp")).toBe(true);
  expect(requests.find(url=>url.includes("/logos/whatsapp-icon.svg"))).not.toContain("color=");
  report.checks.push("Live Iconify search normalizes WhatsApp Web, retrieves original color SVG, rasterizes green/transparent PNG, and saves through native validation.");
  await invoke("save_config",{config});
  const backup=JSON.parse(await fs.readFile(path.join(data,"config.backup.json"),"utf8"));
  expect(backup.profiles[0].pages[0].buttons.find(b=>b.id===saved.id).image).toBe(saved.image);
  await search("Instagram");
  const instagram=page.getByRole("button",{name:"Usar ícone skill-icons:instagram",exact:true});await expect(instagram).toBeEnabled({timeout:25000});
  await expect(page.locator(".online-icon").first()).toHaveAttribute("aria-label","Usar ícone skill-icons:instagram");
  await screenshot("instagram-search.png"); await click("Cancelar");
  await page.route("https://api.iconify.design/**",route=>route.abort());
  await page.reload();
  await expect(page.getByRole("button",{name:"WhatsApp Web",exact:true}).last().locator("img")).toHaveAttribute("src",saved.image);
  report.checks.push("Native backup includes the PNG and source; reload with the icon service blocked still renders the saved logo. Live Instagram results prioritize the gradient variant.");
  report.greenPixels=pixels;report.requests=requests;report.passed=true;
} catch(error) {report.error=String(error);throw error;}
finally {
  await fs.writeFile(path.join(directory,"report.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify({...report,requests:report.requests?.length},null,2));
  await browser?.close();if(child&&child.exitCode===null)child.kill();
}
