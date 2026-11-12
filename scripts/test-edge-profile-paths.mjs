import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
const root=path.join(process.cwd(),'test-results',`edge-profile-${Date.now()}`);
const profile=path.join(root,'profile'),extension=path.join(root,'extension');
await fs.mkdir(extension,{recursive:true});
await fs.writeFile(path.join(extension,'manifest.json'),JSON.stringify({manifest_version:3,name:'Deck isolated profile check',version:'1.0',permissions:['storage'],background:{service_worker:'background.js'}}));
await fs.writeFile(path.join(extension,'background.js'),"chrome.runtime.onInstalled.addListener(()=>chrome.storage.local.set({marker:'deck-test-only'}));");
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end('<title>Isolated Deck test</title>Local profile persistence check');});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url=`http://127.0.0.1:${server.address().port}/`;
const executable='C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const report={root,rounds:[],passed:false};
let context;
try{
 for(const [label,exe] of [['normal',executable],['extended','\\\\?\\'+executable],['normal-again',executable]]){
  context=await chromium.launchPersistentContext(profile,{executablePath:exe,headless:true,ignoreDefaultArgs:['--disable-extensions'],args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`,'--disable-background-networking','--no-first-run'],timeout:30000});
  const page=context.pages()[0]||await context.newPage();await page.goto(url);
  if(label==='normal'){
   await context.addCookies([{name:'deck_isolated_marker',value:'not-a-real-session',url,expires:Date.now()/1000+86400,httpOnly:true,sameSite:'Lax'}]);
   await page.evaluate(()=>localStorage.setItem('deck_test_marker','preserve'));
  }
  const cookies=await context.cookies(url);const local=await page.evaluate(()=>localStorage.getItem('deck_test_marker'));
  let worker=context.serviceWorkers()[0];if(!worker)worker=await context.waitForEvent('serviceworker',{timeout:6000}).catch(()=>null);
  const ext=worker ? await worker.evaluate(()=>chrome.storage.local.get('marker')).catch(()=>null):null;
  report.rounds.push({label,cookiePreserved:cookies.some(c=>c.name==='deck_isolated_marker'&&c.value==='not-a-real-session'),localStorage:local,extensionMarker:ext?.marker||null});
  await context.close();context=null;
 }
 report.passed=report.rounds.every(r=>r.cookiePreserved&&r.localStorage==='preserve'&&r.extensionMarker==='deck-test-only');
}catch(e){report.error=String(e);process.exitCode=1;}
finally{await context?.close();await new Promise(r=>server.close(r));await fs.writeFile(path.join(root,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
