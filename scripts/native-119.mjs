import {chromium} from '@playwright/test';
import {spawn,execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(), dir=path.join(root,'test-results','native119-'+Date.now()),data=path.join(dir,'data');
await fs.mkdir(data,{recursive:true});
const config={schemaVersion:18,activeProfileId:'p',profiles:[{id:'p',name:'Test',icon:'layers',activePageId:'page',pages:[{id:'page',name:'Principal',buttons:[],widgets:[],layout:{}}]}],appearance:{tileSize:172,gap:16,background:'#385bff',glow:80,blur:32},monitor:null,fullscreen:false,lifecycle:{closeBehavior:'exit',autostart:false,startMinimized:true},dockShortcut:'',collapseAnimation:false};
await fs.writeFile(path.join(data,'config.json'),JSON.stringify(config));await fs.writeFile(path.join(data,'quick-guide.json'),JSON.stringify({hideOnStartup:true}));
const child=spawn(path.join(root,'src-tauri/target/debug/deck-studio.exe'),['--autostart'],{env:{...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9497'},windowsHide:true,stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));let browser,page,fixture;const report={dir,cases:[]};
const folder=path.join(dir,'folder');await fs.mkdir(folder);
const folderFixture=(mode)=>execFileSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(root,'scripts/folder-indicator-fixture.ps1'),mode,folder],{windowsHide:true,encoding:'utf8'});
const invoke=(cmd,args={})=>page.evaluate(({cmd,args})=>window.__TAURI_INTERNALS__.invoke(cmd,args),{cmd,args});
function check(name,value){report.cases.push({name,pass:!!value});if(!value)throw Error(name);}
try {
 for(let i=0;i<100;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9497',{timeout:500});page=browser.contexts()[0].pages()[0];if(page)break;}catch{}await delay(200);}
 if(!page)throw Error('no test page');await page.waitForFunction(()=>!!window.__TAURI_INTERNALS__);
 check('data isolated',path.resolve((await invoke('load_config')).dataDir)===data);
 const monitors=await invoke('list_monitors');const target=monitors.find(m=>m.primary);
 if(!target)throw Error('Need two monitors');
 await invoke('set_display',{monitor:target.id,fullscreen:false});await invoke('restore_deck');await delay(500);
 const before=await invoke('display_state');
 // Keep only the private test window above existing blackout overlays; never alter those apps.
 execFileSync(path.join(root,'test-results/coverage-fixture.exe'),['--raise-test',String(child.pid)],{windowsHide:true});
 report.testWindowTopmost=true;
 const show=async(x,y)=>{fixture=spawn(path.join(root,'test-results/coverage-fixture.exe'),[String(x),String(y)],{windowsHide:true,stdio:'ignore'});await delay(700);};
 await show(-1800,100);
 report.beforeOtherMonitorCheck={before,diagnostics:await invoke('docking_diagnostics')};
 check('other monitor does not cover Deck',!(await invoke('docking_diagnostics')).covered);
 check('shortcut collapses while another monitor is active',(await invoke('docking_diagnostics',{toggleForTest:true})).docked);
 check('second shortcut restores',!(await invoke('docking_diagnostics',{toggleForTest:true})).docked);
 fixture.kill();await delay(300);
 await show(before.position.x+60,before.position.y+60);
 report.raiseFixture=execFileSync(path.join(root,'test-results/coverage-fixture.exe'),['--raise-test',String(fixture.pid)],{windowsHide:true,encoding:'utf8'});
 report.fixture={pid:fixture.pid,exitCode:fixture.exitCode,probe:execFileSync(path.join(root,'test-results/coverage-fixture.exe'),['--inspect-test',String(fixture.pid)],{windowsHide:true,encoding:'utf8'}),diagnostics:await invoke('docking_diagnostics')};
 if(!report.fixture.diagnostics.covered) {
  execFileSync(path.join(root,'test-results/coverage-fixture.exe'),['--lower-test',String(child.pid)],{windowsHide:true});
  await delay(300);report.existingCover=await invoke('docking_diagnostics');
 }
 check('overlapping window detected',(await invoke('docking_diagnostics')).covered);
 check('covered Deck raised instead of hidden',!(await invoke('docking_diagnostics',{toggleForTest:true})).docked);
 const after=await invoke('display_state');check('geometry remains on original monitor',JSON.stringify(before.position)===JSON.stringify(after.position)&&JSON.stringify(before.size)===JSON.stringify(after.size));
 fixture.kill();fixture=null;
 await invoke('plugin:window|toggle_maximize');await delay(400);
 check('restoring icon matches maximized state',await page.getByRole('button',{name:'Restaurar janela',exact:true}).isVisible());
 await invoke('plugin:window|toggle_maximize');await delay(300);
 check('normal window icon restored',await page.getByRole('button',{name:'Maximizar janela',exact:true}).isVisible());
 const loaded=await invoke('load_config');const c=loaded.config??loaded;
 c.lifecycle.hideTaskbar=true;await invoke('save_config',{config:c});
 check('taskbar preference persisted',(await invoke('load_config')).config.lifecycle.hideTaskbar===true);
 check('taskbar-hidden Deck remains visible',(await invoke('display_state')).visible);
 await invoke('docking_diagnostics',{toggleForTest:true});await invoke('docking_diagnostics',{toggleForTest:true});
 check('taskbar-hidden Deck can restore',(await invoke('display_state')).visible);
 c.profiles[0].pages[0].buttons=[{id:'folder-test',name:'Pasta QA',kind:'folder',target:folder,icon:'folder',color:'#5599ff',image:null}];
 c.profiles[0].pages[0].layout={'folder-test':{x:0,y:0,w:3,h:3}};
 await invoke('save_config',{config:c});
 folderFixture('open');await delay(300);
 check('folder shortcut detects Explorer window',(await invoke('applications_snapshot')).some(s=>s.buttonId==='folder-test'&&s.state==='running'));
 folderFixture('close');await delay(500);
 check('folder indicator clears after closing',(await invoke('applications_snapshot')).some(s=>s.buttonId==='folder-test'&&s.state==='closed'));
} catch(error){report.error=String(error.stack||error);process.exitCode=1;}
finally {
 fixture?.kill();if(page)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});await browser?.close().catch(()=>{});if(child.exitCode===null)child.kill();
 try{folderFixture('close');}catch{}
 await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
