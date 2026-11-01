// Debug build only: private data/WebView storage and a localhost update feed.
import { chromium, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(), dir=path.join(root,'test-results',`native114-${Date.now()}`), data=path.join(dir,'data');
await fs.mkdir(data,{recursive:true});
await fs.writeFile(path.join(data,'quick-guide.json'),JSON.stringify({hideOnStartup:true}));
let requests=0, downloads=0;
const server=createServer((req,res)=>{
  if(req.url!=='/latest.json'){downloads++;res.writeHead(404);res.end();return;}
  requests++;
  res.writeHead(200,{'Content-Type':'application/json'});
  res.end(JSON.stringify({version:'9.0.0',notes:'Fixture local; não instalar.',platforms:{'windows-x86_64':{signature:'not-downloaded',url:`http://127.0.0.1:${server.address().port}/fixture.exe`}}}));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let child,browser,page,isolated=false;
const report={passed:false,dir,checks:[],errors:[]};
const invoke=(command,args={})=>page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args),{command,args});
try {
  child=spawn(path.join(root,'src-tauri/target/debug/deck-studio.exe'),[],{windowsHide:true,env:{...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,'webview'),DECK_STUDIO_TEST_UPDATE_URL:`http://127.0.0.1:${server.address().port}/latest.json`,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9497'}});
  for(let i=0;i<80;i++){
    try{browser=await chromium.connectOverCDP('http://127.0.0.1:9497',{timeout:500});break;}catch{await new Promise(resolve=>setTimeout(resolve,250));}
  }
  if(!browser)throw Error('Native debug app did not open');
  await expect.poll(()=>{page=browser.contexts()[0].pages().find(p=>p.url().includes('tauri.localhost'));return !!page;}).toBe(true);
  page.on('pageerror',e=>report.errors.push(e.message));
  await expect(page.locator('.deck-canvas')).toBeVisible({timeout:15000});
  const loaded=await invoke('load_config');
  if(path.resolve(loaded.dataDir)!==data)throw Error('Refusing nonisolated app');
  isolated=true;
  await expect(page.locator('.update-notice')).toBeVisible({timeout:15000});
  expect(requests).toBe(1);
  expect((await invoke('update_state')).currentVersion).toBe('1.1.4');
  await page.reload();
  await expect(page.locator('.update-notice')).toBeVisible();
  await page.waitForTimeout(3000);
  expect(requests).toBe(1);
  await page.locator('.update-notice').click();
  await expect(page.getByRole('button',{name:'Baixar atualização',exact:true})).toBeVisible();
  expect(downloads).toBe(0);
  report.checks.push('Real WebView/Rust updater checks the local feed on startup once, preserves the notice across reload and opens Updates without downloading.');
  await page.getByRole('button',{name:'Sobre o programa',exact:true}).click();
  await expect(page.getByText('Versão 1.1.4',{exact:true})).toBeVisible();
  expect(await page.getByRole('img',{name:'By Fagner Lemes',exact:true}).evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight];})).toEqual([405,98]);
  await expect(page.getByText('fagner.lemes@gmail.com',{exact:true})).toBeVisible();
  await page.screenshot({path:path.join(dir,'about.png')});
  report.checks.push('Native About renders the original transparent signature, current version and correct support address.');
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  const monitors=await invoke('list_monitors');
  const target=monitors.find(m=>!m.primary)||monitors[0];
  if(!target)throw Error('No monitor available');
  const picker=page.getByRole('combobox',{name:'Monitor de abertura do Deck'});
  await picker.click();
  await page.getByRole('option').filter({hasText:`${target.name} · ${target.width} × ${target.height}`}).click();
  await expect.poll(async()=>(await invoke('load_config')).config.monitor).toBe(target.id);
  const saved=(await invoke('load_config')).config;
  expect(saved.profiles).toEqual(loaded.config.profiles);
  await page.reload();
  await expect(picker).toHaveAttribute('data-value',target.id);
  await page.screenshot({path:path.join(dir,'monitor.png')});
  report.checks.push(`Real monitor preference applied and persisted (${monitors.length} monitors detected), profiles/layout preserved. Physical touch not tested.`);
  expect(report.errors).toEqual([]);
  expect(downloads).toBe(0);
  report.passed=true;
}catch(error){report.error=String(error.stack||error);process.exitCode=1;}
finally{
  if(isolated)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});
  await browser?.close().catch(()=>{});
  if(child?.exitCode===null)child.kill();
  server.close();
  await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
}
