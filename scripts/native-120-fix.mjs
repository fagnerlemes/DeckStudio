// Read-only mixer and private-window docking QA. No physical pointer or user's configuration.
import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(),dir=path.join(root,'test-results','native120-fix-'+Date.now()),data=path.join(dir,'data');
await fs.mkdir(data,{recursive:true});
const config={schemaVersion:18,activeProfileId:'p',profiles:[{id:'p',name:'Teste isolado',icon:'layers',activePageId:'page',pages:[{id:'page',name:'Principal',buttons:[],widgets:[],layout:{}}]}],appearance:{tileSize:172,gap:16,background:'#385bff',glow:80,blur:12,shader:{preset:'iridescent',code:'',speed:30,scale:100,quality:1}},monitor:null,fullscreen:false,lifecycle:{closeBehavior:'exit',autostart:false,startMinimized:true,motion:{level:'full',speed:100,durationMs:450,animateRestore:true,overlays:true,tabSize:130,tabPosition:80,tabOpacity:70}},dockShortcut:'',collapseAnimation:true};
await fs.writeFile(path.join(data,'config.json'),JSON.stringify(config));await fs.writeFile(path.join(data,'quick-guide.json'),JSON.stringify({hideOnStartup:true}));
const child=spawn(path.join(root,'src-tauri/target/debug/deck-studio.exe'),['--autostart'],{env:{...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9498'},windowsHide:true,stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));let browser,page,isolated=false;const report={dir,cases:[],timings:[]};
const invoke=(cmd,args={})=>page.evaluate(({cmd,args})=>window.__TAURI_INTERNALS__.invoke(cmd,args),{cmd,args});
function check(name,value){report.cases.push({name,pass:!!value});if(!value)throw Error(name);}
try{
 for(let i=0;i<100;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9498',{timeout:500});page=browser.contexts()[0].pages()[0];if(page)break;}catch{}await delay(200);}
 if(!page)throw Error('No private test page');await page.waitForURL(/localhost/);await page.waitForFunction(()=>!!window.__TAURI_INTERNALS__);await page.getByRole('button',{name:'Adicionar widget',exact:true}).waitFor({state:'attached'});
 check('private data isolated',path.resolve((await invoke('load_config')).dataDir)===data);isolated=true;
 const outputs=await invoke('audio_outputs');report.audio={endpoints:outputs.length,sessions:[]};
 for(const output of outputs){const rows=await invoke('audio_mixer',{deviceId:output.id});check('valid mixer rows '+output.name,rows.every(r=>r.sessions.length&&r.volume>=0&&r.volume<=1));report.audio.sessions.push({device:output.name,apps:rows.length});}
 const monitors=await invoke('list_monitors');report.monitors=monitors;
 for(const monitor of monitors.filter(m=>m.primary||m.scale>1)){
  await invoke('set_display',{monitor:monitor.id,fullscreen:true});await invoke('restore_deck');await delay(300);
  const before=await invoke('display_state');
  check('native shader loaded',await page.locator('.shader-background').isVisible());
  await invoke('docking_diagnostics',{nearForTest:false});const begin=Date.now();await invoke('collapse_deck',{animate:true});report.timings.push({monitor:monitor.name,collapseMs:Date.now()-begin,snapshot:(await invoke('docking_diagnostics')).snapshot});
  let tab;for(let i=0;i<40;i++){tab=browser.contexts()[0].pages().find(p=>p.url().includes('#return-tab'));if(tab)break;await delay(100);}
  if(!tab)throw Error('No return tab');await tab.getByRole('button',{name:'Restaurar Deck Studio'}).waitFor({state:'attached'});await delay(250);
  const geometry=await tab.evaluate(()=>({w:innerWidth,h:innerHeight,opacity:getComputedStyle(document.querySelector('.return-tab')).opacity}));
  check('custom return-tab dimensions '+monitor.name,Math.abs(geometry.w-10.4)<2&&Math.abs(geometry.h-145.6)<2);
  check('first-load opacity '+monitor.name,Math.abs(+geometry.opacity-.7)<.01);
  await invoke('docking_diagnostics',{nearForTest:true});await delay(600);check('dwell not immediate '+monitor.name,await tab.evaluate(()=>innerWidth<20));await delay(600);check('dwell reveals '+monitor.name,await tab.evaluate(()=>innerWidth>40));await invoke('docking_diagnostics',{nearForTest:false});await delay(1100);check('exit grace period '+monitor.name,await tab.evaluate(()=>innerWidth>40));await delay(1400);report.retreat=await tab.evaluate(()=>({w:innerWidth,h:innerHeight,outer:outerWidth}));check('retreat after grace '+monitor.name,report.retreat.w<20);
  const pref=await tab.evaluate(()=>window.__TAURI_INTERNALS__.invoke('docking_preferences'));check('return-tab read-only preferences',pref.tabPosition===80);
  await tab.screenshot({path:path.join(dir,'tab-'+monitor.name.replaceAll(/[^a-z0-9]/gi,'')+'.png')});
  const start=Date.now();await invoke('docking_diagnostics',{toggleForTest:true});report.timings.push({monitor:monitor.name,shortcutRestoreMs:Date.now()-start});
  const after=await invoke('display_state');check('monitor and geometry preserved '+monitor.name,JSON.stringify(before.position)===JSON.stringify(after.position)&&JSON.stringify(before.size)===JSON.stringify(after.size)&&after.visible);
 }
 const restoreConfig=(await invoke('load_config')).config;
 restoreConfig.lifecycle.motion.animateRestore=false;
 await invoke('save_config',{config:restoreConfig});
 await invoke('collapse_deck',{animate:true});
 const noRestoreStart=Date.now();await invoke('docking_diagnostics',{toggleForTest:true});
 report.timings.push({restoreDisabledMs:Date.now()-noRestoreStart});
 check('restore disabled returns visible',(await invoke('display_state')).visible);
 const cfg=(await invoke('load_config')).config;cfg.lifecycle.motion={level:'off',speed:200,tabSize:150,tabPosition:0,tabOpacity:100};await invoke('save_config',{config:cfg});
 await invoke('collapse_deck',{animate:true});check('motion off avoids snapshot',!(await invoke('docking_diagnostics')).snapshot);await invoke('restore_deck');
 check('motion persisted',(await invoke('load_config')).config.lifecycle.motion.tabSize===150);
}catch(e){report.error=String(e.stack||e);process.exitCode=1;}
finally{if(isolated)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});await browser?.close().catch(()=>{});if(child.exitCode===null)child.kill();await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
