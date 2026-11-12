// Real native import/save/reopen with private data. Never launches the imported app.
import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(), dir=path.join(root,'test-results',`native-app-shortcut-fix4-${Date.now()}`), data=path.join(dir,'data');
await fs.mkdir(data,{recursive:true});
const source=process.env.DECK_TEST_APP_LINK;
if(!source)throw Error('Set DECK_TEST_APP_LINK to a read-only shortcut fixture');
const bytes=await fs.readFile(source);
const config={schemaVersion:18,activeProfileId:'p',profiles:[{id:'p',name:'Teste isolado',icon:'layers',activePageId:'page',pages:[{id:'page',name:'Principal',buttons:[],widgets:[],layout:{}}]}],appearance:{tileSize:172,gap:16,background:'#385bff',glow:80,blur:12},monitor:null,fullscreen:false,lifecycle:{closeBehavior:'exit',autostart:false,startMinimized:true},dockShortcut:'',collapseAnimation:false};
await fs.writeFile(path.join(data,'config.json'),JSON.stringify(config));
await fs.writeFile(path.join(data,'quick-guide.json'),JSON.stringify({hideOnStartup:true}));
const env={...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9496'};
let child,browser,page,isolated=false;
const invoke=(cmd,args={})=>page.evaluate(({cmd,args})=>window.__TAURI_INTERNALS__.invoke(cmd,args),{cmd,args});
async function start(){
 child=spawn(path.join(root,'src-tauri/target/debug/deck-studio.exe'),['--autostart'],{env,windowsHide:true,stdio:'ignore'});
 for(let i=0;i<100;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9496',{timeout:500});page=browser.contexts()[0].pages().find(p=>p.url().includes('localhost')&&!p.url().includes('return-tab'));if(page)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 if(!page)throw Error('No isolated native page');
 await page.waitForFunction(()=>!!window.__TAURI_INTERNALS__);
 const loaded=await invoke('load_config');
 expect(path.resolve(loaded.dataDir)).toBe(data);isolated=true;return loaded.config;
}
async function stop(){if(isolated)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});await browser?.close();if(child?.exitCode===null)child.kill();page=null;browser=null;isolated=false;await new Promise(r=>setTimeout(r,500));}
try{
 let loaded=await start();
 const imported=await invoke('import_targets',{paths:[source]});
 expect(imported[0].error).toBeNull();
 const button={...imported[0].button,id:'registered-app-test'};
 expect(button.target).toMatch(/^shell:AppsFolder\\OpenAI\./);
 expect(button.image).toMatch(/^data:image\/png;base64,/);
 loaded.profiles[0].pages[0].buttons=[button];
 await invoke('save_config',{config:loaded});
 expect(await invoke('check_targets',{pageId:'page'})).toEqual({});
 await stop();
 loaded=await start();
 expect(loaded.profiles[0].pages[0].buttons[0].target).toBe(button.target);
 expect(loaded.profiles[0].pages[0].buttons[0].image).toBe(button.image);
 expect(await invoke('check_targets',{pageId:'page'})).toEqual({});
 expect((await fs.readFile(source)).equals(bytes)).toBe(true);
 await fs.writeFile(path.join(dir,'report.json'),JSON.stringify({passed:true,dir,target:button.target,importedIcon:true,persistedAfterRestart:true,sourceUnchanged:true,importedApplicationLaunched:false},null,2));
 console.log(dir+' — native import/save/reopen passed');
}finally{await stop();}
