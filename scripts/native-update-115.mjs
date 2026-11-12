// Previous 1.1.4 updater: same version is ignored, 1.1.5 is offered and verified.
// Uses the signed final installer only as downloaded bytes; never installs it.
import {chromium,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root=process.cwd(),dir=path.join(root,'test-results',`update115-${Date.now()}`),data=path.join(dir,'data');
await fs.mkdir(data,{recursive:true});await fs.writeFile(path.join(data,'quick-guide.json'),JSON.stringify({hideOnStartup:true}));
const bytes=await fs.readFile('output/1.1.5/DeckStudio-1.1.5-x64-setup.exe');
const signature=(await fs.readFile('output/1.1.5/DeckStudio-1.1.5-x64-setup.exe.sig','utf8')).trim();
let version='1.1.4',tampered=false;
const server=createServer((req,res)=>{
 res.setHeader('Connection','close');
 if(req.url==='/setup.exe'){const payload=Buffer.from(bytes);if(tampered)payload[payload.length-1]^=1;res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':payload.length});return res.end(payload);}
 res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({version,notes:'Validação local da versão 1.1.5.',platforms:{'windows-x86_64':{signature,url:`http://127.0.0.1:${server.address().port}/setup.exe`}}}));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const env={...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,'webview'),DECK_STUDIO_TEST_UPDATE_URL:`http://127.0.0.1:${server.address().port}/latest.json`,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9498'};
const child=spawn(path.join(root,'test-results/updater-base114/deck-studio.exe'),[],{env,windowsHide:true,stdio:'ignore'});
let browser,page,isolated=false;const report={passed:false,dir,checks:[],installerSha256:createHash('sha256').update(bytes).digest('hex')};
const invoke=(command,args={})=>page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args),{command,args});
try{
 for(let i=0;i<100;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9498',{timeout:500});page=browser.contexts()[0].pages().find(p=>p.url().includes('localhost')&&!p.url().includes('return-tab'));if(page)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 if(!page)throw Error('No isolated updater');await expect(page.locator('.deck-canvas')).toBeVisible({timeout:20000});
 expect(path.resolve((await invoke('load_config')).dataDir)).toBe(data);isolated=true;
 const same=await invoke('check_update');expect(same.currentVersion).toBe('1.1.4');expect(same.phase).toBe('current');
 version='1.1.5';const available=await invoke('check_update');expect(available.phase).toBe('available');expect(available.version).toBe('1.1.5');
 const ready=await invoke('download_update');expect(ready.phase).toBe('ready');expect(ready.downloadedBytes).toBe(bytes.length);
 report.checks.push('1.1.4 ignores same version and offers 1.1.5; actual final installer download and signature verified.');
 tampered=true;await invoke('check_update');await expect(invoke('download_update')).rejects.toThrow(/assinatura/);expect((await invoke('update_state')).phase).toBe('error');
 report.checks.push('Modified final installer is rejected; no installation command called.');report.passed=true;
}catch(e){report.error=String(e.stack||e);process.exitCode=1;}
finally{if(isolated&&page)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});else if(child.exitCode===null)child.kill();await browser?.close().catch(()=>{});server.close();await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
