// Isolated WebView2/Tauri smoke check. Does not install or update the user's Deck.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(), dir = path.join(root,"test-results",`native-lighting-${Date.now()}`), data = path.join(dir,"data");
await fs.mkdir(data,{recursive:true});
const report = {passed:false,dir,checks:[]};
let browser, page, isolated = false, original;
const child = spawn(path.join(root,"src-tauri/target/debug/deck-studio.exe"),[],{windowsHide:true,stdio:"ignore",env:{...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,"webview"),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:"--remote-debugging-port=9477"}});
const invoke = (command,args={}) => page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args),{command,args});
try {
  for(let i=0;i<65;i++) {
    try { browser=await chromium.connectOverCDP("http://127.0.0.1:9477",{timeout:500}); break; }
    catch { await new Promise(r=>setTimeout(r,250)); }
  }
  if(!browser) throw Error("Isolated WebView2 did not start");
  await expect.poll(()=>{page=browser.contexts()[0].pages().find(p=>p.url().includes("localhost")&&!p.url().includes("browser-exit"));return !!page;},{timeout:15000}).toBe(true);
  await expect(page.getByRole("button",{name:"Adicionar widget",exact:true})).toBeVisible({timeout:15000});
  const loaded = await invoke("load_config");
  if(path.resolve(loaded.dataDir)!==data) throw Error("Refusing nonisolated storage");
  isolated=true;
  original=await invoke("lighting_snapshot");
  await page.getByRole("button",{name:"Adicionar widget",exact:true}).click();
  await page.getByRole("dialog").getByRole("button",{name:/Iluminação/}).click();
  const widget=page.getByRole("article",{name:"Iluminação",exact:true});
  await expect(widget.getByText("SignalRGB conectado")).toBeVisible({timeout:12000});
  await expect(widget.getByRole("combobox")).toHaveAttribute("data-value", original.effectId);
  const brightness=original.brightness===70?71:70;
  await invoke("lighting_control",{action:{kind:"brightness",value:brightness}});
  await expect(widget.getByRole("slider")).toHaveValue(String(brightness),{timeout:8000});
  await invoke("lighting_control",{action:{kind:"brightness",value:original.brightness}});
  await expect(widget.getByRole("slider")).toHaveValue(String(original.brightness),{timeout:8000});
  const config=(await invoke("load_config")).config;
  const active=config.profiles.find(p=>p.id===config.activeProfileId).pages.flatMap(p=>p.widgets);
  if(!active.some(w=>w.kind==="lighting")) throw Error("Native widget persistence failed");
  await widget.scrollIntoViewIfNeeded();
  await widget.screenshot({path:path.join(dir,"lighting-real.png")});
  report.checks.push("Real WebView2 + Tauri IPC, SignalRGB live state and effect list, brightness command and polling, original brightness restored, native config saved with lighting widget");
  report.passed=true;
} catch(e) {report.error=String(e.stack||e);process.exitCode=1;}
finally {
  if(isolated&&original) await invoke("lighting_control",{action:{kind:"brightness",value:original.brightness}}).catch(e=>{report.restoreError=String(e);process.exitCode=1;});
  if(isolated) await invoke("close_panel",{behavior:"exit"}).catch(()=>child.kill());
  else child.kill();
  await browser?.close().catch(()=>{});
  await fs.writeFile(path.join(dir,"report.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
}
