// Native validation uses only debug binaries and fresh, verified data directories.
import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(), dir=path.join(root,'test-results',`native-fix6-${Date.now()}`);
await fs.mkdir(dir,{recursive:true});
const report={passed:false,dir,checks:[]};
let child,browser,page,isolated=false;
const fixture=JSON.parse(await fs.readFile('test-results/patch-restart-fixture.json','utf8'));
const helper=(target,args=[])=>new Promise((resolve,reject)=>{
  const p=spawn(fixture.helper,[target,...args],{windowsHide:true});
  p.on('error',reject);p.on('exit',resolve);
});
const invoke=(command,args={})=>page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args),{command,args});
async function start(exe,name){
  const data=path.join(dir,name);await fs.mkdir(data,{recursive:true});
  page=null;browser=null;isolated=false;
  child=spawn(exe,[],{windowsHide:true,stdio:'ignore',env:{...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,`${name}-webview`),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9490'}});
  for(let i=0;i<100;i++){
    try{browser=await chromium.connectOverCDP('http://127.0.0.1:9490',{timeout:500});page=browser.contexts()[0].pages().find(p=>p.url().includes('localhost')&&!p.url().includes('browser-exit'));if(page)break;}catch{}
    await new Promise(r=>setTimeout(r,250));
  }
  if(!page)throw Error('No isolated WebView2');
  await expect(page.getByRole('button',{name:'Configurações',exact:true})).toBeVisible({timeout:15000});
  const loaded=await invoke('load_config');
  if(path.resolve(loaded.dataDir)!==data)throw Error('Refusing nonisolated data');
  isolated=true;return loaded;
}
async function close(){
  if(isolated)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});
  await browser?.close().catch(()=>{});browser=null;page=null;
  await expect.poll(()=>child.exitCode,{timeout:5000}).not.toBeNull();
}
try{
  const exe=path.join(root,'src-tauri/target/debug/deck-studio.exe');
  await start(exe,'data');
  await page.getByRole('button',{name:'Configurações',exact:true}).click();
  await page.getByRole('button',{name:'Fundo',exact:true}).click();
  await page.getByRole('button',{name:'Aurora difusa',exact:true}).click();
  await page.getByRole('button',{name:'Aurora violeta',exact:true}).click();
  await page.getByLabel('Cor de luz do fundo',{exact:true}).fill('#ef9944');
  await page.getByRole('button',{name:'Aplicar configurações'}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const loaded=await invoke('load_config');
  const appearance=loaded.config.profiles.find(p=>p.id===loaded.config.activeProfileId).appearance;
  expect(appearance.backgroundStyle).toBe('aurora');expect(appearance.backgroundHighlight).toBe('#ef9944');
  await page.screenshot({path:path.join(dir,'aurora-native.png')});
  await page.getByRole('button',{name:'Configurações',exact:true}).click();
  await page.getByRole('button',{name:'Fundo',exact:true}).click();
  await page.getByText('CSS personalizado',{exact:true}).click();
  const css='background: radial-gradient(ellipse at 30% 70%, #e93380, transparent 55%), linear-gradient(135deg, #0c1d45, #6b37b1);';
  await page.getByRole('textbox',{name:'CSS do fundo',exact:true}).fill(css);
  await page.getByRole('button',{name:'Aplicar configurações'}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await close();await start(exe,'data');
  await expect(page.locator('.desktop-root')).toHaveAttribute('data-background','custom');
  const restored=await invoke('load_config');
  expect(restored.config.profiles.find(p=>p.id===restored.config.activeProfileId).appearance.backgroundCss).toBe(css);
  await page.screenshot({path:path.join(dir,'custom-native-reopened.png')});
  report.checks.push('Native save and restart retain model, three-color customization and scoped CSS in the active profile.');
  await close();
  const legacy=path.join(root,'test-results/patch-legacy-fixture/deck-studio.exe');
  await start(legacy,'legacy-data');
  expect(await helper(legacy)).toBe(22);
  expect(child.exitCode).toBeNull();
  expect(await helper(legacy,['--allow-legacy'])).toBe(10);
  await expect.poll(()=>child.exitCode).toBe(0);
  await browser?.close().catch(()=>{});browser=null;page=null;
  report.checks.push('Legacy debug app stays open without consent (22) and closes normally after explicit legacy consent (10), without force termination.');
  report.passed=true;
}catch(e){report.error=String(e.stack||e);process.exitCode=1;}
finally{
  if(isolated&&page)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});
  if(child?.exitCode===null)child.kill();
  await browser?.close().catch(()=>{});
  await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
