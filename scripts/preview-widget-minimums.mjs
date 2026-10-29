// Component-only visual fixture. Values are simulated; native evidence is separate.
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
const dir='test-results/widget-minimums-050';
await fs.mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge'});
try {
  const page=await browser.newPage({viewport:{width:1600,height:1080}});
  page.on('pageerror',e=>console.error(e.message));
  await page.goto('http://127.0.0.1:1420');
  await page.locator('.deck-canvas').waitFor();
  await page.evaluate(async()=>{
    const React=(await import('/node_modules/.vite/deps/react.js')).default;
    const {createRoot}=(await import('/node_modules/.vite/deps/react-dom_client.js')).default;
    const {WidgetCard}=await import('/src/components/Widgets.tsx');
    document.getElementById('root').style.display='none';
    const host=document.createElement('div'); document.body.append(host);
    const state={metrics:{cpu:34,gpu:43,ram:51,downloadBps:3478209,uploadBps:128239},hardware:{sampledAt:Date.now(),driverInstalled:true,cpuTemperature:{celsius:48,sensor:'CPU Package',source:'Leitor integrado · Libre Hardware Monitor'},gpuTemperature:{celsius:38,sensor:'NVIDIA GeForce RTX 4070 Ti',source:'Driver NVIDIA · NVML'},drives:[{id:'C:\\',name:'Sistema',totalBytes:2047232438272,freeBytes:728723243827}]},errors:{},media:{sessions:[]}};
    state.radios=[]; state.refresh=()=>{};
    const specs=[['storage',4,4],['cputemp',3,4],['gputemp',3,4],['cpu',3,3],['network',3,4],['controls',3,3],['media',3,5],['tasks',3,4],['calendar',6,7]];
    createRoot(host).render(React.createElement('div',{className:'deck-canvas',style:{display:'flex',flexWrap:'wrap',gap:20,padding:30,width:1540,height:'auto',transform:'none',position:'relative'}}, specs.map(([kind,w,h])=>React.createElement('div',{className:'widget-item',key:kind,style:{position:'relative',width:w*60-12,height:h*60-12,flex:'none'}},React.createElement(WidgetCard,{widget:{id:kind,kind,placement:'bottom',tasks:[],source:null,mediaMode:'native'},state,organizing:false,busy:false,resize:()=>{},change:async()=>true})))));
  });
  await page.locator('.widget-storage .storage-value').waitFor();
  await page.screenshot({path:dir+'/minimums.png'});
  const bounds=await page.locator('.widget-card:visible').evaluateAll(cards=>cards.map(c=>({kind:c.className,width:c.clientWidth,height:c.clientHeight,scrollWidth:c.scrollWidth,scrollHeight:c.scrollHeight,overflow:[...c.querySelectorAll('h2, .storage-value, .storage-details, .sensor-note, .sensor-detail, .quick-controls, .volume-label')].filter(e=>{const r=e.getBoundingClientRect(),p=c.getBoundingClientRect();return r.right>p.right+1||r.bottom>p.bottom+1;}).map(e=>e.className||e.tagName)})));
  await fs.writeFile(dir+'/report.json',JSON.stringify({fixture:'simulated values; component layout only',bounds},null,2));
  console.log(JSON.stringify(bounds));
  if(bounds.some(c=>c.scrollWidth>c.width+1||c.scrollHeight>c.height+1||c.overflow.length))throw new Error('Minimum widget size clips content');
} finally { await browser.close(); }
