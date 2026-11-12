import {chromium,expect} from '@playwright/test';
import fs from 'node:fs/promises';import path from 'node:path';import {spawn,execFileSync} from 'node:child_process';
if (!process.argv.includes('--interactive')) throw Error('Este teste usa o ponteiro real. Combine uma janela de teste com o usuario e execute com --interactive.');
const root=process.cwd(),dir=path.join(root,'test-results','native118-'+Date.now()),data=path.join(dir,'data'),files=path.join(dir,'files'),receiverFile=path.join(dir,'received.txt');
await fs.mkdir(data,{recursive:true});await fs.mkdir(files,{recursive:true});await fs.mkdir(path.join(files,'Child'));await fs.writeFile(path.join(files,'example.txt'),'unchanged file');
const widget=(id,kind)=>({id,kind,placement:'bottom',tasks:[],source:kind==='folders'?files:null});
const seed={schemaVersion:17,activeProfileId:'p',profiles:[{id:'p',name:'Test',icon:'layers',activePageId:'page',pages:[{id:'page',name:'Principal',buttons:[],widgets:[widget('files','folders'),widget('ram','ram'),widget('cpu','cpu'),widget('storage','storage')],layout:{files:{x:0,y:0,w:12,h:8},ram:{x:12,y:0,w:4,h:4},cpu:{x:16,y:0,w:4,h:4},storage:{x:12,y:4,w:4,h:4}}}]}],appearance:{tileSize:172,gap:16,background:'#385bff',glow:80,blur:32},monitor:null,fullscreen:false,lifecycle:{closeBehavior:'exit',autostart:false,startMinimized:false},dockShortcut:'',collapseAnimation:false};
await fs.writeFile(path.join(data,'config.json'),JSON.stringify(seed));await fs.writeFile(path.join(data,'quick-guide.json'),' {"hideOnStartup":true}');
const helper=path.join(dir,'FileFixture.exe');execFileSync(path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),['/nologo','/target:exe','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll','/out:'+helper,path.join(root,'scripts/files-native-fixture.cs')],{windowsHide:true});
const env={...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9498'};
const exe=path.join(root,'src-tauri/target/debug/deck-studio.exe');
const app=spawn(exe,[],{env,windowsHide:true});app.stderr.on("data",b=>console.log(String(b)));let receiver,browser,page;
const run=(args)=>new Promise((resolve,reject)=>{const c=spawn(helper,args.map(String),{windowsHide:true,timeout:6000});let out='';c.stdout.on('data',b=>out+=b);c.on('error',reject);c.on('exit',code=>code!==0?reject(Error('Helper '+args+' '+code+' '+out)):resolve(out));});
const report={passed:false,checks:[],dir};
const bounded=(promise,label,ms=10000)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Timeout: '+label)),ms);})]).finally(()=>clearTimeout(timer));};
const invoke=(cmd,args={})=>bounded(page.evaluate(({cmd,args})=>window.__TAURI_INTERNALS__.invoke(cmd,args),{cmd,args}),cmd);
const step=(message)=>console.log(new Date().toISOString(),message);
try{
 step('Starting private app '+app.pid);
 for(let n=0;n<100;n++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9498',{timeout:500});page=browser.contexts()[0].pages().find(p=>!p.url().includes('return-tab'));if(page)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 if(!page)throw Error('Test app did not start');step('Connected '+page.url());await bounded(expect(page.locator('.deck-canvas')).toBeVisible({timeout:20000}),'canvas',22000);step('Canvas visible');expect(path.resolve((await invoke('load_config')).dataDir)).toBe(data);step('Private data confirmed');
 await bounded(expect(page.getByRole('button',{name:'example.txt',exact:true})).toBeEnabled(),'file loaded');step('File loaded');await page.evaluate(()=>{window.testEvents=[];['pointerdown','pointermove','pointerup'].forEach(t=>document.addEventListener(t,e=>{if(t!=='pointermove'||e.buttons)window.testEvents.push([t,e.clientX,e.clientY,e.buttons,e.target.className]);},true));window.testCalls=[];const original=window.__TAURI_INTERNALS__.invoke;window.__TAURI_INTERNALS__.invoke=(c,a)=>{window.testCalls.push(c);return original(c,a);};});
 const drives=await invoke('folder_computer',{widgetId:'files'});expect(drives.entries.length).toBeGreaterThan(0);
 const listing=await invoke('folder_list',{widgetId:'files',directory:files});expect(listing.entries.map(e=>e.name)).toEqual(['Child','example.txt']);report.checks.push('Native drives and folder listing, exact original config backup');
 expect(await fs.readFile(path.join(data,'config.v17.backup.json'),'utf8')).toBe(JSON.stringify(seed));
 receiver=spawn(helper,['receive',receiverFile],{windowsHide:false});receiver.stderr.on('data',b=>console.log(String(b)));await expect.poll(async()=>{try{return (await fs.stat(receiverFile+'.hwnd')).size;}catch{return 0;}},{timeout:12000}).toBeGreaterThan(0);await run(['focus-hwnd',(await fs.readFile(receiverFile+'.hwnd','utf8')).trim()]);expect(Number((await run(['foreground'])).trim())).toBe(receiver.pid);step('Receiver focused');
 const receiverRect=(await run(['rect-hwnd',(await fs.readFile(receiverFile+'.hwnd','utf8')).trim()])).trim().split(',').map(Number);console.log({receiverRect});
 const file=page.getByRole('button',{name:'example.txt',exact:true});await file.scrollIntoViewIfNeeded();
 const box=await file.boundingBox(),ratio=await page.evaluate(()=>devicePixelRatio),origin=(await run(['origin',app.pid])).trim().split(',').map(Number);
 console.log({box,ratio,origin});await page.screenshot({path:path.join(dir,'before-drag.png')});
 console.log(await run(['drag',Math.round(origin[0]+(box.x+30)*ratio),Math.round(origin[1]+(box.y+box.height/2)*ratio),Math.round((receiverRect[0]+receiverRect[2])/2),Math.round((receiverRect[1]+receiverRect[3])/2)]));
 await expect.poll(async()=>{try{return await fs.readFile(receiverFile,'utf8');}catch{return '';}},{timeout:7000}).toContain(path.join(files,'example.txt'));
 expect(await fs.readFile(path.join(files,'example.txt'),'utf8')).toBe('unchanged file');report.checks.push('Real OLE drag from WebView to separate WinForms process exports file without moving source');
 step('Native folders passed');await expect.poll(async()=>(await invoke('metrics_snapshot')).sampledAt).toBeGreaterThan(0);
 await expect.poll(async()=>(await invoke('hardware_snapshot')).sampledAt,{timeout:20000}).toBeGreaterThan(0);
 step('Collapsing');await invoke('collapse_deck',{animate:false});await new Promise(r=>setTimeout(r,1200));
 const beforeM=await invoke('metrics_snapshot'),beforeH=await invoke('hardware_snapshot');await new Promise(r=>setTimeout(r,6000));
 expect(await invoke('metrics_snapshot')).toEqual(beforeM);expect(await invoke('hardware_snapshot')).toEqual(beforeH);await invoke('restore_deck');report.checks.push('Hidden collectors preserve readings while paused and restore without clearing');
 step('Cache passed');await run(['focus-hwnd',(await fs.readFile(receiverFile+'.hwnd','utf8')).trim()]);
 spawn(exe,['--toggle-from-shortcut'],{env,windowsHide:true});await new Promise(r=>setTimeout(r,700));expect((await invoke('docking_diagnostics')).docked).toBe(false);
 const focused=await page.evaluate(()=>document.hasFocus());expect(focused).toBe(true);
 spawn(exe,['--toggle-from-shortcut'],{env,windowsHide:true});await expect.poll(async()=>(await invoke('docking_diagnostics')).docked).toBe(true);
 spawn(exe,['--toggle-from-shortcut'],{env,windowsHide:true});await expect.poll(async()=>(await invoke('docking_diagnostics')).docked).toBe(false);report.checks.push('Shortcut raises background Deck, docks foreground Deck and restores docked Deck');
 await page.screenshot({path:path.join(dir,'native.png')});report.passed=true;
} catch(e){report.error=String(e);report.state=await bounded(page.evaluate(()=>({text:document.body.innerText,calls:window.testCalls,events:window.testEvents})),'error state',2000).catch(()=>null);throw e;}
finally{await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(receiver)receiver.kill();if(page)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});app.kill();if(browser)await bounded(browser.close(),'disconnect',2000).catch(()=>{});}
