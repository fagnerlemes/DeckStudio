// Native integration with private data, temporary test-key registration, no production startup entry or UAC changes.
import {chromium,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(),dir=path.join(root,'test-results',`native115-${Date.now()}`),data=path.join(dir,'data'),install=path.join(dir,'install');
await fs.mkdir(data,{recursive:true});await fs.mkdir(install,{recursive:true});
const exe=path.join(install,'deck-studio.exe'),host=path.join(install,'DeckShortcut.exe'),feed=path.join(dir,'GameAutoFixture.exe');
await fs.copyFile(path.join(root,'src-tauri/target/debug/deck-studio.exe'),exe);
await fs.copyFile(path.join(root,'releases/1.1.5/DeckShortcut.exe'),host);
const seed=JSON.parse(await fs.readFile(path.join(root,'test-results/patch114-fix3-restart-1793667586686/data/config.json'),'utf8'));
seed.dockShortcut='Ctrl+Alt+F11';seed.collapseAnimation=false;seed.lifecycle.autostart=false;
const pageSeed=seed.profiles[0].pages[0];
pageSeed.widgets.push({...pageSeed.widgets[0],id:'auto-games-test',kind:'games',source:null});
pageSeed.layout['auto-games-test']={x:0,y:22,w:4,h:5};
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
 const compiler=path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
 expect((await run(compiler,['/nologo','/target:winexe',`/out:${feed}`,path.join(root,'scripts/game-auto-fixture.cs')])).code).toBe(0);
 expect((await control('--set',seed.dockShortcut)).code).toBe(0);
 expect((await control('--status')).code).toBe(0);
 expect((await control('--test-trigger')).code).toBe(0);
 await connect();await visible(true);
 report.checks.push('Host starts the previously closed Deck with private data.');
 const geometry=await invoke('display_state');
 expect((await control('--test-trigger')).code).toBe(0);await visible(false);
 expect((await control('--test-trigger')).code).toBe(0);await visible(true);
 expect((await invoke('display_state')).size).toEqual(geometry.size);
 report.checks.push('The same activation hides and restores the existing instance without layout/size changes.');
 await invoke('shortcut_capture',{active:true});await control('--test-trigger');await new Promise(r=>setTimeout(r,500));await visible(true);await invoke('shortcut_capture',{active:false});
 await expect.poll(async()=>(await invoke('games_snapshot')).phase).toBe('running');
 expect((await invoke('games_snapshot')).automatic).toBe(true);
 await expect.poll(async()=>(await invoke('games_snapshot')).readings.length).toBeGreaterThan(0);
 await invoke('games_stop');await expect.poll(async()=>(await invoke('games_snapshot')).phase).toBe('stopped');
 const config=(await invoke('load_config')).config;await invoke('save_config',{config});
 await new Promise(r=>setTimeout(r,350));expect((await invoke('games_snapshot')).phase).toBe('stopped');
 report.checks.push('Game capture starts automatically once; explicit stop survives unrelated saves.');
 await invoke('games_set_automatic',{enabled:false});
 await exit();await control('--test-trigger');await connect();
 expect((await invoke('games_snapshot')).automatic).toBe(false);expect((await invoke('games_snapshot')).phase).toBe('stopped');
 await invoke('games_set_automatic',{enabled:true});await expect.poll(async()=>(await invoke('games_snapshot')).phase).toBe('running');
 report.checks.push('Automatic game preference survives a full exit and relaunch; re-enabling resumes capture.');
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
