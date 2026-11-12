// Isolated WebView2 diagnostic. Never moves the pointer or starts a game.
import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const smoke = process.argv.includes('--smoke');
if (!smoke && !process.argv.includes('--interactive')) throw Error('Use --smoke or --interactive');
const root = process.cwd();
const dir = path.join(root, 'test-results', `input-probe-${Date.now()}`);
const data = path.join(dir, 'data');
await fs.mkdir(data, { recursive: true });
const config = { schemaVersion:18, activeProfileId:'p', profiles:[{id:'p',name:'Teste de toque',icon:'layers',activePageId:'page',pages:[{id:'page',name:'Principal',buttons:[],widgets:[],layout:{}}]}], appearance:{tileSize:172,gap:16,background:'#385bff',glow:80,blur:12},monitor:null,fullscreen:false,lifecycle:{closeBehavior:'exit',autostart:false,startMinimized:true},dockShortcut:'',collapseAnimation:false };
await fs.writeFile(path.join(data,'config.json'),JSON.stringify(config));
await fs.writeFile(path.join(data,'quick-guide.json'),JSON.stringify({hideOnStartup:true}));
const env = {...process.env, DECK_STUDIO_TEST_DATA_DIR:data,DECK_STUDIO_INPUT_PROBE:'1',WEBVIEW2_USER_DATA_FOLDER:path.join(dir,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9497'};
const child = spawn(path.join(root,'src-tauri/target/debug/deck-studio.exe'),['--autostart'],{env,windowsHide:true,stdio:'ignore'});
let browser, page, isolated = false, done = false;
let writes = Promise.resolve();
const log = entry => { writes = writes.then(() => fs.appendFile(path.join(dir,'events.jsonl'),JSON.stringify({at:Date.now(),...entry})+'\n')); };
const invoke = (cmd,args={}) => page.evaluate(({cmd,args})=>window.__TAURI_INTERNALS__.invoke(cmd,args),{cmd,args});
process.on('SIGINT',()=>{ done=true; });
try {
  for(let i=0;i<100;i++) {
    try { browser=await chromium.connectOverCDP('http://127.0.0.1:9497',{timeout:500});page=browser.contexts()[0].pages().find(p=>/localhost|127.0.0.1/.test(p.url())&&!p.url().includes('return-tab'));if(page) break; await browser.close(); }
    catch {} await new Promise(r=>setTimeout(r,150));
  }
  if(!page) throw Error('Start Vite on localhost:1420 before running the diagnostic.');
  expect(path.resolve((await invoke('load_config')).dataDir)).toBe(data); isolated=true;
  const baseline = await invoke('input_probe_state', {checkPolicy:true});
  const modeButton = page.getByRole('button', {name:'Modo jogo', exact:true});
  await expect(modeButton).toHaveAttribute('aria-pressed','false');
  await invoke('input_probe_mode',{noActivate:true});
  await expect(modeButton).toHaveAttribute('aria-pressed','true');
  expect(await invoke('game_mode_state')).toBe(true);
  await expect.poll(async()=> (await invoke('input_probe_state')).noActivateStyle).toBe(true);
  const candidate = await invoke('input_probe_state', {checkPolicy:true});
  expect(candidate.mouseActivationResponse).toBe(3);
  expect(candidate.pointerActivationResponse).toBe(3);
  await invoke('input_probe_mode',{noActivate:false});
  await expect(modeButton).toHaveAttribute('aria-pressed','false');
  await expect.poll(async()=> (await invoke('input_probe_state')).noActivateStyle).toBe(false);
  const restored = await invoke('input_probe_state', {checkPolicy:true});
  expect(restored.mouseActivationResponse).toBe(baseline.mouseActivationResponse);
  await fs.writeFile(path.join(dir,'report.json'),JSON.stringify({passed:true,scope:'Native activation-policy wiring only; not a physical touch/game test',baseline,candidate,restored},null,2));
  if(!smoke) {
    await page.exposeFunction('recordInput',log);
    await page.exposeFunction('finishInputProbe',()=>{done=true;});
    await page.evaluate(()=>{
      const panel=document.createElement('div');
      panel.style.cssText='position:fixed;inset:12px 12px auto;z-index:2147483647;background:#11243b;color:white;padding:16px;border:1px solid #7198c0;border-radius:12px;font:14px Segoe UI';
      panel.innerHTML='<strong>Teste isolado de toque e mouse</strong><p>Posicione esta janela na tela portátil. Selecione um modo, volte ao jogo e toque na área de teste. Fechar encerra somente esta cópia.</p><button id="normal">Normal</button> <button id="candidate">Sem ativar (experimento)</button> <button id="finish">Concluir teste</button><p id="mode">Modo normal</p><button id="sample" style="width:180px;height:80px">Toque aqui: 0</button> <input aria-label="Slider de teste" type="range"><p>Estes controles não alteram o áudio nem os seus dados.</p>';
      document.body.append(panel); let count=0;
      panel.querySelector('#sample').onclick=()=>{panel.querySelector('#sample').textContent=`Toque aqui: ${++count}`;window.recordInput({kind:'control',count});};
      const mode=async value=>{await window.__TAURI_INTERNALS__.invoke('input_probe_mode',{noActivate:value});panel.querySelector('#mode').textContent=value?'Experimento sem ativação':'Modo normal';window.recordInput({kind:'mode',noActivate:value});};
      panel.querySelector('#normal').onclick=()=>mode(false);
      panel.querySelector('#candidate').onclick=()=>mode(true);
      panel.querySelector('#finish').onclick=()=>window.finishInputProbe();
      for(const type of ['pointerdown','pointerup','pointercancel','gotpointercapture','lostpointercapture']) document.addEventListener(type,e=>window.recordInput({kind:type,pointerType:e.pointerType,pointerId:e.pointerId,x:e.screenX,y:e.screenY}),true);
    });
    await invoke('restore_deck');
    console.log(`Teste aberto. Resultado: ${dir}`);
    const until=Date.now()+5*60*1000; let previous='';
    while(!done&&Date.now()<until&&child.exitCode===null) {
      const state=await invoke('input_probe_state'); const serialized=JSON.stringify(state);
      if(previous!==serialized) {log({kind:'windows',...state});previous=serialized;}
      await new Promise(r=>setTimeout(r,100));
    }
  }
  console.log(dir+' — activation policy check passed; physical test '+(smoke?'not run':'recorded for review'));
} finally {
  if(isolated) {await invoke('input_probe_mode',{noActivate:false}).catch(()=>{});await invoke('close_panel',{behavior:'exit'}).catch(()=>{});}
  await browser?.close(); if(child.exitCode===null) child.kill(); await writes;
}
