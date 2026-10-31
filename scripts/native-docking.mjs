import {chromium,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import path from 'node:path';
const root=process.cwd(),dir=path.join(root,'test-results',`native-docking-${Date.now()}`),data=path.join(dir,'data');
await fs.mkdir(data,{recursive:true});
const report={dir,passed:false,checks:[]};let child,browser,page,isolated=false;
const invoke=(cmd,args={})=>page.evaluate(({cmd,args})=>window.__TAURI_INTERNALS__.invoke(cmd,args),{cmd,args});
try{
 child=spawn(path.join(root,'src-tauri/target/debug/deck-studio.exe'),[],{windowsHide:true,stdio:'ignore',env:{...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9490'}});
 for(let i=0;i<100;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9490',{timeout:500});page=browser.contexts()[0].pages().find(p=>p.url().includes('localhost')&&!p.url().includes('return-tab'));if(page)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 if(!page)throw Error('No test window');
 await expect(page.locator('.deck-canvas')).toBeVisible({timeout:15000});
 const loaded=await invoke('load_config');if(path.resolve(loaded.dataDir)!==data)throw Error('Not isolated');isolated=true;
 const before=await invoke('display_state');const original=(await invoke('load_config')).config;
 await page.screenshot({path:path.join(dir,'before.png')});
 for(const animate of [false,true,false,true]){
  await invoke('collapse_deck',{animate});
  expect((await invoke('display_state')).visible).toBe(false);
  const diagnostics=await invoke('docking_diagnostics');
  expect(diagnostics.docked).toBe(true);
  if(animate)expect(diagnostics.snapshot).toBe(true);
  await expect.poll(()=>browser.contexts()[0].pages().some(p=>p.url().includes('#return-tab'))).toBe(true);
  const tab=browser.contexts()[0].pages().find(p=>p.url().includes('#return-tab'));
  if(!tab)throw Error('No return tab webview');
  await expect(tab.getByRole('button',{name:'Restaurar Deck Studio'})).toBeVisible();
  await tab.screenshot({path:path.join(dir,`tab-${animate}.png`)});
  const denied=await tab.evaluate(async()=>{try{await window.__TAURI_INTERNALS__.invoke('load_config');return false;}catch{return true;}});expect(denied).toBe(true);
  if(animate) {
    const cdp=await browser.contexts()[0].newCDPSession(tab);
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:19,y:56}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.detach();
  } else await tab.getByRole('button',{name:'Restaurar Deck Studio'}).click();
  await expect.poll(async()=>(await invoke('display_state')).visible).toBe(true);
  const after=await invoke('display_state');expect(after.position).toEqual(before.position);expect(after.size).toEqual(before.size);
  expect((await invoke('load_config')).config).toEqual(original);
  report.checks.push(`Return tab cycle animate=${animate}: hidden desktop, restored geometry and configuration unchanged; tab IPC restricted.`);
 }
 await page.screenshot({path:path.join(dir,'restored.png')});
 const pending=invoke('collapse_deck',{animate:true});
 await new Promise(r=>setTimeout(r,70));await invoke('restore_deck');await pending;
 await expect.poll(async()=>(await invoke('display_state')).visible).toBe(true);
 report.checks.push('A restore click during the transition is honored instead of being discarded.');
 await invoke('set_display',{monitor:null,fullscreen:true});
 const full=await invoke('display_state');expect(full.fullscreen).toBe(true);
 await invoke('collapse_deck',{animate:true});await invoke('restore_deck');
 expect(await invoke('display_state')).toEqual(full);
 await invoke('set_display',{monitor:null,fullscreen:false});
 report.checks.push('Fullscreen restores without altering fullscreen state or dimensions; native return tab tested with CDP touch events.');
 await page.getByRole('button',{name:'Recolher painel lateral',exact:true}).click();
 await page.getByRole('button',{name:'Abrir painel lateral',exact:true}).click();
 await expect(page.locator('.sidebar-overlay')).toBeVisible();
 await expect.poll(()=>invoke('browser_native_visibility')).toBe(false);
 await page.screenshot({path:path.join(dir,'sidebar-overlay.png')});
 await page.keyboard.press('Escape');
 await expect.poll(()=>invoke('browser_native_visibility')).toBe(true);
 await page.getByRole('button',{name:'Adicionar widget',exact:true}).click();
 await page.getByRole('button',{name:/Espaço reservado Uma área/}).click();
 await expect(page.locator('.widget-spacer')).toHaveCount(1);
 const reserved=(await invoke('load_config')).config.profiles[0].pages[0].widgets.find(w=>w.kind==='spacer');
 expect(reserved).toBeTruthy();
 report.checks.push('Reserved-space widget added through the native UI and saved by the Rust model.');
 report.passed=true;
}catch(e){report.error=String(e.stack||e);process.exitCode=1;}
finally{if(isolated)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});await browser?.close().catch(()=>{});if(isolated&&child?.exitCode===null)child.kill();await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
