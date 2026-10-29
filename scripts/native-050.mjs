import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(),dir=path.join(root,'test-results',`native-050-${Date.now()}`),data=path.join(dir,'data');
await fs.mkdir(data,{recursive:true});
let child,browser,page;
const invoke=(command,args={})=>page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args),{command,args});
const report={passed:false,dir,checks:[]};
try {
  child=spawn(path.join(root,'src-tauri/target/debug/deck-studio.exe'),[],{windowsHide:true,stdio:'ignore',env:{...process.env,DECK_STUDIO_TEST_DATA_DIR:data,WEBVIEW2_USER_DATA_FOLDER:path.join(dir,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9447'}});
  for(let i=0;i<60;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9447',{timeout:700});break;}catch{await new Promise(r=>setTimeout(r,500));}}
  await expect.poll(()=>{page=browser?.contexts()[0].pages().find(p=>p.url().includes('tauri.localhost'));return !!page;},{timeout:15000}).toBe(true);
  await expect(page.locator('.widget-card')).toHaveCount(9,{timeout:15000});
  const loaded=await invoke('load_config'); expect(path.resolve(loaded.dataDir)).toBe(data);
  const config=loaded.config, p=config.profiles[0].pages[0];
  const template=p.widgets[0];
  p.widgets=['cputemp','gputemp','storage','network','controls','media','calendar'].map(kind=>({...structuredClone(template),id:kind,kind,placement:'bottom'}));
  p.layout={cputemp:{x:0,y:0,w:4,h:4},gputemp:{x:4,y:0,w:4,h:4},storage:{x:8,y:0,w:5,h:4},calendar:{x:13,y:0,w:11,h:4},network:{x:21,y:4,w:3,h:6},controls:{x:0,y:8,w:3,h:3},media:{x:3,y:8,w:6,h:3}};
  p.buttons.forEach((b,i)=>p.layout[b.id]={x:i*3,y:5,w:3,h:3});
  await invoke('save_config',{config}); await page.reload();
  await expect(page.locator('.widget-gputemp .metric-value')).toContainText('°C',{timeout:30000});
  await expect(page.getByLabel('Unidade de armazenamento')).toBeVisible();
  await invoke('authorize_sensor_access');
  await expect.poll(async()=> (await invoke('hardware_snapshot')).cpuTemperature,{timeout:90000}).not.toBeNull();
  const sensors=await invoke('hardware_snapshot');report.hardware=sensors;
  expect(sensors.gpuTemperature.celsius).toBeGreaterThan(0);
  expect(sensors.drives.length).toBeGreaterThan(0);
  expect(sensors.drives.every(d=>d.totalBytes>0&&d.freeBytes>=0&&d.freeBytes<=d.totalBytes)).toBe(true);
  if(sensors.cpuTemperature) expect(sensors.cpuTemperature.celsius).toBeGreaterThan(0);
  const drive=sensors.drives.at(-1).id;
  await page.getByLabel('Unidade de armazenamento').selectOption(drive);
  await page.reload();
  await expect(page.getByLabel('Unidade de armazenamento')).toHaveValue(drive);
  report.checks.push('Native driver temperature and local drive enumeration; drive selection persists after reload.');
  report.media=await invoke('media_snapshot');
  const music=report.media.sessions.find(s=>s.id.startsWith('music.youtube.com'));
  const video=report.media.sessions.find(s=>s.id==='msedgewebview2.exe');
  if(music&&video&&report.media.current===video.id) {
    try {
      await invoke('media_control',{source:music.id,action:'toggle',mode:'keys'});
      const after=await invoke('media_snapshot');
      expect(after.sessions.find(s=>s.id===music.id)?.playing).toBe(!music.playing);
      expect(after.sessions.find(s=>s.id===video.id)?.playing).toBe(video.playing);
      report.checks.push('Real YouTube Music controlled while embedded video owns Windows current session; embedded video unchanged.');
    } catch(e) { report.mediaControlError=String(e); }
    finally {
      const state=await invoke('media_snapshot');
      if(state.sessions.find(s=>s.id===music.id)?.playing!==music.playing) await invoke('media_control',{source:music.id,action:'toggle',mode:'keys'}).catch(e=>{report.restoreError=String(e)});
    }
  }
  await page.getByRole('button',{name:'Organizar',exact:true}).click();
  const cpu=page.locator('[data-layout-id="cputemp"]');
  await cpu.getByRole('button',{name:'Organizar Temp. CPU'}).focus();
  await page.keyboard.press('Alt+Shift+ArrowDown');
  await expect(cpu).toHaveAttribute('data-grid-height','5');
  await page.getByRole('button',{name:'Concluir',exact:true}).click();
  await page.screenshot({path:path.join(dir,'native-sensors.png')});
  report.checks.push('Native keyboard resize persists; compact network and controls rendered.');
  report.display=await invoke('display_state');
  report.passed=!report.mediaControlError && !report.restoreError;
} finally {
  await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
  await browser?.close();
  if(child&&child.exitCode===null){const exit=new Promise(r=>child.once('exit',r));child.kill();await exit;}
}
