// Diagnostic only: isolated data, no physical pointer input, no system DPI changes.
import { chromium } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(), dir=path.join(root,'test-results','return-tab-dpi-'+Date.now());
await fs.mkdir(dir,{recursive:true});
const report={dir,monitors:[],cases:[],reproduced:false};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function run(monitor,tag){
 const data=path.join(dir,tag,'data');await fs.mkdir(data,{recursive:true});
 const config={schemaVersion:18,activeProfileId:'p',profiles:[{id:'p',name:'Test',icon:'layers',activePageId:'page',pages:[{id:'page',name:'Principal',buttons:[],widgets:[],layout:{}}]}],appearance:{tileSize:172,gap:16,background:'#385bff',glow:80,blur:32},monitor,fullscreen:false,lifecycle:{closeBehavior:'exit',autostart:false,startMinimized:true},dockShortcut:'',collapseAnimation:false};
 await fs.writeFile(path.join(data,'config.json'),JSON.stringify(config));
 await fs.writeFile(path.join(data,'quick-guide.json'),JSON.stringify({hideOnStartup:true}));
 const env={...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,tag,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9496'};
 const exe=path.join(root,'src-tauri/target/debug/deck-studio.exe');
 const child=spawn(exe,['--autostart'],{env,windowsHide:true,stdio:'ignore'});let browser,page,isolated=false;
 const invoke=(cmd,args={})=>page.evaluate(({cmd,args})=>window.__TAURI_INTERNALS__.invoke(cmd,args),{cmd,args});
 try{
  for(let i=0;i<80;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9496',{timeout:400});page=browser.contexts()[0].pages().find(p=>!p.url().includes('return-tab'));if(page)break;}catch{}await delay(200);}
  if(!page)throw Error('No private test page');
  await page.waitForFunction(()=>!!window.__TAURI_INTERNALS__,null,{timeout:15000});
  if(path.resolve((await invoke('load_config')).dataDir)!==data)throw Error('Isolation check failed');isolated=true;
  const monitors=await invoke('list_monitors');if(!report.monitors.length)report.monitors=monitors;
  const selected=monitors.find(m=>m.id===monitor)||monitors.find(m=>m.primary);
  await invoke('set_display',{monitor:selected.id,fullscreen:false});
  await delay(500);
  const mainBefore=await invoke('display_state');
  const probe=(...args)=>JSON.parse(execFileSync(path.join(root,'test-results/return-tab-probe.exe'),[String(child.pid),...args.map(String)],{encoding:'utf8',windowsHide:true,timeout:6000}));
  for(let cycle=1;cycle<=(selected.scale>1?4:2);cycle++){
   let experiment=null;
   if(cycle>=3){
    probe(0,600);await delay(250);
    experiment={resetToPrimary:probe()};
    if(cycle===4){probe(mainBefore.position.x+50,mainBefore.position.y+50);await delay(250);experiment.prepositionedOnTarget=probe();}
   }
   await invoke('collapse_deck',{animate:false});
   let tab;for(let i=0;i<50;i++){tab=browser.contexts()[0].pages().find(p=>p.url().includes('#return-tab'));if(tab)break;await delay(100);}
   if(!tab)throw Error('No return tab');
   await tab.getByRole('button',{name:'Restaurar Deck Studio'}).waitFor({state:'attached'});await delay(500);
   const dimensions=await tab.evaluate(()=>({innerWidth,innerHeight,outerWidth,outerHeight,devicePixelRatio,screenX,screenY,button:(()=>{const r=document.querySelector('.return-tab').getBoundingClientRect();return {w:r.width,h:r.height};})(),zoom:getComputedStyle(document.documentElement).zoom}));
   const pass=Math.abs(dimensions.innerWidth-38)<=1&&Math.abs(dimensions.innerHeight-112)<=1;
   report.cases.push({tag,monitor:selected,cycle,dimensions,native:probe(),experiment,expectedCss:{w:38,h:112},pass});
   report.reproduced ||= !pass;
   await tab.screenshot({path:path.join(dir,`${tag}-${cycle}.png`)});
   await invoke('restore_deck');await delay(300);
   const after=await invoke('display_state');
   if(JSON.stringify(after.size)!==JSON.stringify(mainBefore.size)||JSON.stringify(after.position)!==JSON.stringify(mainBefore.position))throw Error('Test main geometry changed');
  }
 } finally {
  if(isolated)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});
  await browser?.close().catch(()=>{});
  if(child.exitCode===null)child.kill();await delay(400);
 }
}
try{await run(null,'primary');for(const [i,m] of report.monitors.filter(m=>!m.primary).entries())await run(m.id,'secondary-'+i);}
catch(e){report.error=String(e.stack||e);process.exitCode=2;}
finally{await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(report.reproduced&&!report.error)process.exitCode=1;}
