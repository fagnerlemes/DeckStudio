// Only debug binaries with a verified isolated data directory may be used here.
import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
const root=process.cwd(), fixture=JSON.parse(await fs.readFile('test-results/patch-restart-fixture.json','utf8'));
const data=path.join(fixture.dir,'data'), report={passed:false,dir:fixture.dir,checks:[]};
await fs.mkdir(data,{recursive:true});
// Machine preference in the private fixture only; prevents onboarding obscuring
// the editor used to verify that pending edits block a patch.
await fs.writeFile(path.join(data,'quick-guide.json'),JSON.stringify({hideOnStartup:true}));
const env={...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(fixture.dir,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9484'};
const child=spawn(fixture.exe,[],{env,windowsHide:true});
let browser,page,isolated=false;
const hash=async p=>createHash('sha256').update(await fs.readFile(p)).digest('hex').toUpperCase();
const invoke=(command,args={})=>page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args),{command,args});
// NSIS requires /D= to be the final, unquoted command-line tail, including spaces.
const run=(exe,args)=>new Promise((resolve,reject)=>{const p=spawn(exe,args,{env,windowsHide:true,windowsVerbatimArguments:exe===fixture.patch});p.on('error',reject);p.on('exit',code=>resolve(code));});
async function connect(){
  for(let i=0;i<100;i++){
    try {browser=await chromium.connectOverCDP('http://127.0.0.1:9484',{timeout:500});page=browser.contexts()[0].pages().find(p=>p.url().includes('localhost'));if(page)break;}catch{}
    await new Promise(r=>setTimeout(r,250));
  }
  if(!page)throw Error('No isolated app');
  await expect(page.getByRole('button',{name:'Adicionar botão',exact:true}).first()).toBeVisible({timeout:15000});
  const loaded=await invoke('load_config');
  if(path.resolve(loaded.dataDir)!==data)throw Error('Refusing nonisolated app');
  isolated=true;
  return loaded;
}
try {
  const before=await connect();
  await page.getByRole('button',{name:'Adicionar botão',exact:true}).first().click();
  await new Promise(r=>setTimeout(r,250));
  expect(await run(fixture.helper,[fixture.exe])).toBe(20);
  expect(await run(fixture.patch,['/S',`/D=${path.dirname(fixture.exe)}`])).toBe(2);
  expect(child.exitCode).toBeNull();
  expect(await hash(fixture.exe)).toBe(fixture.baseHash);
  for (const name of fixture.cleanupBackupNames || []) {
    expect(await fs.readFile(path.join(path.dirname(fixture.exe),name),'utf8')).toBe('Old backup fixture');
  }
  await expect(page.getByRole('dialog',{name:'Adicionar botão'})).toBeVisible();
  report.checks.push('Pending dialog rejects helper and installer without closing app or changing binary.');
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  // Closing transitions retain an inert snapshot briefly. Wait for the UI to
  // finish instead of racing the update guard with the previous 250 ms delay.
  await expect(page.locator('.genie-layer')).toHaveCount(0, {timeout:5000});
  await expect.poll(() => run(fixture.helper,[fixture.exe,'--check']), {timeout:5000}).toBe(11);
  // Also exercise the tray case: no main window is visible when the patch starts.
  await invoke('close_panel',{behavior:'tray'});
  await new Promise(r=>setTimeout(r,250));
  const saved=await fs.readFile(path.join(data,'config.json'));
  const ready = await run(fixture.helper,[fixture.exe,'--check']);
  report.checks.push(`Readiness with app hidden: ${ready}`);
  expect(ready).toBe(11);
  const result = await run(fixture.patch,['/S',`/D=${path.dirname(fixture.exe)}`]);
  if(result!==0) {
    report.checks.push(await fs.readFile(path.join(path.dirname(fixture.exe),'patch-test.log'),'utf8'));
    report.checks.push(`Direct close after patch refusal: ${await run(fixture.helper,[fixture.exe])}`);
  }
  expect(result).toBe(0);
  expect(await hash(fixture.exe)).toBe(fixture.candidateHash);
  expect(await hash(path.join(path.dirname(fixture.exe),fixture.backupName || 'deck-studio.1.0.2-before-fix6.exe'))).toBe(fixture.baseHash);
  if(fixture.cleanupBackupNames) {
    for(const name of fixture.cleanupBackupNames) {
      await expect(fs.access(path.join(path.dirname(fixture.exe),name))).rejects.toThrow();
    }
    expect(await hash(path.join(path.dirname(fixture.exe),fixture.uninstallerBackupName))).toBe(fixture.uninstallerHash);
    expect(await fs.readFile(path.join(path.dirname(fixture.exe),'unrelated.exe'),'utf8')).toBe('Must remain');
    report.checks.push('Old backup cleanup happens only after success; current recovery pair and unrelated files are preserved.');
  }
  expect(child.exitCode).toBe(0);
  browser=null;page=null;const after=await connect();
  expect(after.config).toEqual(before.config);
  expect(await fs.readFile(path.join(data,'config.json'))).toEqual(saved);
  expect((await invoke('display_state')).visible).toBe(true);
  report.checks.push('Production NSIS flow closes hidden/tray app via Restart Manager, applies exact delta, preserves backup/data, and reopens updated debug app visibly.');
  await page.screenshot({path:path.join(fixture.dir,'reopened.png')});
  report.passed=true;
}catch(e){report.error=String(e.stack||e);if(page&&!page.isClosed()){report.pageUrl=page.url();report.pageText=await page.locator('body').innerText().catch(()=> 'unavailable');}process.exitCode=1;}
finally{
  if(isolated && page)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});
  if(child.exitCode===null)child.kill();
  await browser?.close().catch(()=>{});
  await fs.writeFile(path.join(fixture.dir,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
}
