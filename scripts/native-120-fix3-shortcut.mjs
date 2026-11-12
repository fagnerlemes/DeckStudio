// Native integration with private data, temporary test-key registration, no production startup entry or UAC changes.
import {chromium,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(),dir=path.join(root,'test-results',`native120-fix3-shortcut-${Date.now()}`),data=path.join(dir,'data'),install=path.join(dir,'install');
await fs.mkdir(data,{recursive:true});await fs.mkdir(install,{recursive:true});
const exe=path.join(install,'deck-studio.exe'),host=path.join(install,'DeckShortcut.exe'),feed=path.join(dir,'GameAutoFixture.exe');
await fs.copyFile(path.join(root,'src-tauri/target/debug/deck-studio.exe'),exe);
await fs.copyFile(path.join(root,'src-tauri/keyboard/DeckShortcut.exe'),host);
const seed=JSON.parse(await fs.readFile(path.join(root,'test-results/native120-1793993344924/data/config.json'),'utf8'));
seed.dockShortcut='Ctrl+Alt+F11';seed.collapseAnimation=true;seed.lifecycle.motion={level:"full",speed:100,tabSize:100,tabPosition:50,tabOpacity:95,durationMs:450,animateRestore:true,overlays:true};seed.lifecycle.autostart=false;
await fs.writeFile(path.join(data,'config.json'),JSON.stringify(seed));
await fs.writeFile(path.join(data,'quick-guide.json'),JSON.stringify({hideOnStartup:true}));
const env={...process.env,DECK_STUDIO_TEST_DATA_DIR:data,DECK_STUDIO_TEST_SHORTCUT_ROOT:dir,DECK_STUDIO_TEST_AUTO_GAMES:'1',DECK_STUDIO_TEST_GAME_HELPER:feed,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9497'};
const run=(file,args=[],extra={})=>new Promise((resolve,reject)=>{const child=spawn(file,args,{env,windowsHide:true,...extra});let output='';child.stdout?.on('data',b=>output+=b);child.stderr?.on('data',b=>output+=b);child.on('error',reject);child.on('exit',code=>resolve({code,output}));});
const control=async(...args)=>{if(args[0]==='--test-trigger')await new Promise(r=>setTimeout(r,400));return run(host,[...args,'--test-root',dir]);};
const report={dir,passed:false,checks:[]};let browser,page,isolated=false;
const invoke=(cmd,args={})=>page.evaluate(({cmd,args})=>window.__TAURI_INTERNALS__.invoke(cmd,args),{cmd,args});
async function connect(){browser=null;page=null;for(let i=0;i<100;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9497',{timeout:500});page=browser.contexts()[0].pages().find(p=>p.url().includes('localhost')&&!p.url().includes('return-tab'));if(page)break;}catch{}await new Promise(r=>setTimeout(r,150));}if(!page)throw Error('Isolated app did not open');await expect(page.locator('.deck-canvas')).toBeVisible({timeout:20000});expect(path.resolve((await invoke('load_config')).dataDir)).toBe(data);isolated=true;}
async function visible(value){await expect.poll(async()=>(await invoke('display_state')).visible).toBe(value);}
async function exit(){await invoke('close_panel',{behavior:'exit'}).catch(e=>{if(!String(e).includes('closed'))throw e;});await expect.poll(()=>page.isClosed()).toBe(true);page=null;await new Promise(r=>setTimeout(r,350));}
try {
 expect((await control('--set',seed.dockShortcut)).code).toBe(0);
 expect((await control('--status')).code).toBe(0);
 expect((await control('--test-trigger')).code).toBe(0);
 await connect();await visible(true);
 report.checks.push('Host starts the previously closed Deck with private data.');
 const outputs=await invoke('audio_outputs');report.mixer=[];for(const output of outputs){const rows=await invoke('audio_mixer',{deviceId:output.id});report.mixer.push({device:output.name,apps:rows.map(r=>({name:r.name,hasIcon:!!r.icon}))});for(const row of rows){if(row.icon)expect(row.icon).toMatch(/^data:image\/png;base64,/);}}
 report.checks.push('Native mixer reads endpoints and valid application icons without changing audio.');
 const monitors=await invoke('list_monitors'); report.monitorProbes=[]; for(const monitor of monitors){await invoke('set_display',{monitor:monitor.id,fullscreen:false});await invoke('restore_deck');await new Promise(r=>setTimeout(r,700));const probe=await invoke('docking_diagnostics');report.monitorProbes.push({name:monitor.name,...probe});if(!probe.covered)break;} const geometry=await invoke('display_state'); report.before=await invoke('docking_diagnostics'); report.shortcut=await invoke('shortcut_status');
 expect((await control('--test-trigger')).code).toBe(0);await new Promise(r=>setTimeout(r,1200));report.after=await invoke('docking_diagnostics');expect(report.after.snapshot).toBe(false);await visible(false);
 expect((await control('--test-trigger')).code).toBe(0);await visible(true);
 expect((await invoke('display_state')).size).toEqual(geometry.size);expect((await invoke('display_state')).position).toEqual(geometry.position);
 report.checks.push('The same activation hides and restores the existing instance without layout/size changes.');
 await invoke('shortcut_capture',{active:true});await control('--test-trigger');await new Promise(r=>setTimeout(r,500));await visible(true);await invoke('shortcut_capture',{active:false});
 const blocker=path.join(dir,'blocker'),blockerHost=path.join(blocker,'DeckShortcut.exe');await fs.mkdir(blocker,{recursive:true});await fs.copyFile(host,blockerHost);
 expect((await run(blockerHost,['--set','Ctrl+Alt+F10','--test-root',blocker])).code).toBe(0);
 try {
  const conflict=(await invoke('load_config')).config;conflict.dockShortcut='Ctrl+Alt+F10';
  await expect(invoke('save_config',{config:conflict})).rejects.toThrow(/ocupado|reservado/);
  expect((await invoke('load_config')).config.dockShortcut).toBe('Ctrl+Alt+F11');
  expect(await fs.readFile(path.join(data,'keyboard-launch.txt'),'utf8')).toBe('Ctrl+Alt+F11');
  expect((await control('--status')).code).toBe(0);
 } finally {await run(blockerHost,['--uninstall','--test-root',blocker]);}
 report.checks.push('Occupied shortcut is rejected; previous key, saved preference and listener remain intact.');
 await control('--stop'); expect(await invoke('shortcut_status')).toMatch(/auxiliar/);
 const repair=(await invoke('load_config')).config;
 await invoke('save_config',{config:repair});
 expect((await control('--status')).code).not.toBe(0);
 report.checks.push('Ordinary panel saves succeed without retrying a failed unchanged shortcut.');
 await invoke('save_config',{config:repair,repairShortcut:true});
 expect((await control('--status')).code).toBe(0);
 report.checks.push('Missing helper is reported and explicit Settings Apply repairs the unchanged shortcut.');
 const changed=(await invoke('load_config')).config;changed.dockShortcut='Ctrl+Alt+F10';await invoke('save_config',{config:changed});
 expect(await fs.readFile(path.join(data,'keyboard-launch.txt'),'utf8')).toBe('Ctrl+Alt+F10');
 await exit();expect((await control('--stop')).code).toBe(0);await new Promise(r=>setTimeout(r,300));
 spawn(host,['--listen','--test-root',dir],{env,windowsHide:true,stdio:'ignore'});
 await expect.poll(async()=>(await control('--status')).code).toBe(0);
 await control('--test-trigger');await connect();await visible(true);
 expect((await invoke('load_config')).config.dockShortcut).toBe('Ctrl+Alt+F10');
 report.checks.push('Listener cold start reloads the chosen shortcut and opens the closed Deck.');
 const disabled=(await invoke('load_config')).config;disabled.dockShortcut='';await invoke('save_config',{config:disabled});
 await expect.poll(async()=>(await control('--status')).code).toBe(5);
 expect(await fs.readFile(path.join(data,'keyboard-launch.txt'),'utf8')).toBe('');
 report.checks.push('Disabling the shortcut stops its listener; no production startup entry is touched by this fixture.');
 await page.screenshot({path:path.join(dir,'validated.png')});report.passed=true;
}catch(e){report.error=String(e.stack||e);process.exitCode=1;}
finally{if(isolated&&page&&!page.isClosed())await invoke('close_panel',{behavior:'exit'}).catch(()=>{});await control('--uninstall').catch(()=>{});await browser?.close().catch(()=>{});await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}







