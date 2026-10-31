// Read-only integration check in an isolated Deck profile. Never installs the app.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
const root=process.cwd(),dir=path.join(root,"test-results",`native-fix5-${Date.now()}`),data=path.join(dir,"data");
await fs.mkdir(data,{recursive:true});
const report={passed:false,dir,checks:[]};let browser,page,isolated=false;
const child=spawn(path.join(root,"src-tauri/target/debug/deck-studio.exe"),[],{windowsHide:true,stdio:"ignore",env:{...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,"webview"),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:"--remote-debugging-port=9478"}});
const invoke=(command,args={})=>page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args),{command,args});
try{
  for(let i=0;i<65;i++){try{browser=await chromium.connectOverCDP("http://127.0.0.1:9478",{timeout:500});break;}catch{await new Promise(r=>setTimeout(r,250));}}
  if(!browser)throw Error("Isolated WebView2 did not start");
  await expect.poll(()=>{page=browser.contexts()[0].pages().find(p=>p.url().includes("localhost")&&!p.url().includes("browser-exit"));return !!page;},{timeout:15000}).toBe(true);
  await expect(page.getByRole("button",{name:"Adicionar widget",exact:true})).toBeVisible({timeout:15000});
  const loaded=await invoke("load_config");if(path.resolve(loaded.dataDir)!==data)throw Error("Refusing nonisolated storage");isolated=true;
  await page.getByRole("button",{name:"Adicionar widget",exact:true}).click();await page.getByRole("dialog").getByRole("button",{name:/Iluminação/}).click();
  const widget=page.getByRole("article",{name:"Iluminação",exact:true});
  const signal=await invoke("lighting_snapshot");await expect(widget.getByRole("combobox")).toHaveAttribute("data-value",signal.effectId,{timeout:12000});
  await widget.getByRole("combobox").click();await expect(widget.getByRole("listbox")).toBeVisible();
  const b=await widget.boundingBox(),p=await widget.getByRole("listbox").boundingBox();
  if(p.x<b.x||p.y<b.y||p.x+p.width>b.x+b.width||p.y+p.height>b.y+b.height)throw Error("Native menu escaped widget");
  await widget.screenshot({path:path.join(dir,"lighting-menu.png")});await widget.getByRole("combobox").press("Escape");
  const config=(await invoke("load_config")).config,profile=config.profiles.find(p=>p.id===config.activeProfileId),pg=profile.pages.find(p=>p.id===profile.activePageId);
  const light=pg.widgets.find(w=>w.kind==="lighting");pg.layout[light.id]={...pg.layout[light.id],w:3,h:3};await invoke("save_config",{config});await page.reload();
  await expect(widget.getByRole("slider")).toBeEnabled({timeout:12000});
  const compact=await widget.boundingBox(),power=await widget.locator(".lighting-power-icon").boundingBox(),slider=await widget.getByRole("slider").boundingBox();
  if(power.y<compact.y||slider.y+slider.height>compact.y+compact.height-3)throw Error("Native compact clipped");
  await widget.screenshot({path:path.join(dir,"lighting-compact.png")});
  const after=await invoke("lighting_snapshot");if(after.effectId!==signal.effectId||after.brightness!==signal.brightness||after.enabled!==signal.enabled)throw Error("Read-only test changed lighting");
  report.passed=true;report.checks.push("Native WebView2: local SignalRGB status, rounded effect menu contained in widget, Escape, native 3x3 bounds, persisted isolated layout. SignalRGB unchanged.");
}catch(e){report.error=String(e.stack||e);process.exitCode=1;}
finally{if(isolated)await invoke("close_panel",{behavior:"exit"}).catch(()=>child.kill());else child.kill();await browser?.close().catch(()=>{});await fs.writeFile(path.join(dir,"report.json"),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
