// Exercises the real helper and archived 1.2.0 bytes without launching the old app.
import fs from 'node:fs/promises';import path from 'node:path';import{createHash}from'node:crypto';import{spawn}from'node:child_process';
const root=process.cwd(),dir=path.join(root,'test-results','rollback121-rev2-'+Date.now()),data=path.join(dir,'data'),install=path.join(dir,'install');
await fs.mkdir(data,{recursive:true});await fs.mkdir(install,{recursive:true});
const digest=b=>createHash('sha256').update(b).digest('hex').toUpperCase();
const exe=await fs.readFile(path.join(root,'src-tauri/target/debug/deck-studio.exe')),old=await fs.readFile(path.join(root,'releases/1.2.1/deck-studio.exe'));
const current=digest(exe),recovery=path.join(data,'update-recovery',current);await fs.mkdir(recovery,{recursive:true});
const before=Buffer.from(JSON.stringify({schemaVersion:18,profiles:[],name:'before update'}));
await fs.writeFile(path.join(install,'deck-studio.exe'),exe);await fs.writeFile(path.join(install,'deck-studio.1.2.1-before-1.2.1-rev2.exe'),old);
await fs.copyFile(path.join(root,'releases/1.2.1/uninstall.exe'),path.join(install,'uninstall.exe'));
await fs.copyFile(path.join(root,'releases/1.2.1/uninstall.exe'),path.join(install,'uninstall.1.2.1-before-1.2.1-rev2.exe'));
await fs.writeFile(path.join(recovery,'rollback-runner.exe'),exe);await fs.writeFile(path.join(recovery,'config.before-update.json'),before);
await fs.writeFile(path.join(recovery,'checkpoint.json'),JSON.stringify({install,data,version:'1.2.1',current,previous:digest(old),config:digest(before)}));
await fs.writeFile(path.join(data,'config.json'),JSON.stringify({profiles:[],name:'recent work'}));
await fs.writeFile(path.join(data,'sync-local.json'),JSON.stringify({enabled:true,folder:'private test folder'}));
const parent=spawn('powershell.exe',['-NoProfile','-Command','Start-Sleep -Seconds 45'],{windowsHide:true,stdio:'ignore'});
const helper=spawn(path.join(recovery,'rollback-runner.exe'),['--rollback-helper',String(parent.pid)],{windowsHide:true,stdio:'ignore',env:{...process.env,DECK_STUDIO_TEST_ROLLBACK_NO_RESTART:'1',DECK_STUDIO_TEST_DATA_DIR:data}});
const done=new Promise(resolve=>helper.on('exit',resolve));let ready=false;
try{
 for(let i=0;i<100;i++){try{await fs.access(path.join(recovery,'runner.ready'));ready=true;break;}catch{}await new Promise(r=>setTimeout(r,100));}
 if(!ready)throw Error('Helper not ready');
 if(digest(await fs.readFile(path.join(install,'deck-studio.exe')))!==current)throw Error('Changed before parent exit');
 parent.kill();await Promise.race([done,new Promise((_,reject)=>setTimeout(()=>reject(Error('Helper timeout')),15000))]);
 if(digest(await fs.readFile(path.join(install,'deck-studio.exe')))!==digest(old))throw Error('Wrong restored executable');
 if(!before.equals(await fs.readFile(path.join(data,'config.json'))))throw Error('Wrong restored data');
 if(JSON.parse(await fs.readFile(path.join(data,'sync-local.json'))).enabled)throw Error('Sync not paused');
 const attempt=(await fs.readdir(recovery)).find(n=>n.startsWith('before-rollback-'));
 if((await fs.readdir(install)).some(n=>n.includes('before-1.2.1-rev2')))throw Error('Consumed backup blocks patch reapplication');
 if(digest(await fs.readFile(path.join(recovery,attempt,'restored-base.exe')))!==digest(old))throw Error('Consumed base not preserved');
 if(JSON.parse(await fs.readFile(path.join(recovery,attempt,'Painel-atual.deckstudio.json'))).config.name!=='recent work')throw Error('Current work missing');
 await fs.writeFile(path.join(dir,'report.json'),JSON.stringify({passed:true,readyBeforeParentExit:true,restoredVersion:'1.2.1',currentBackup:true,syncPaused:true,oldApplicationLaunched:false,dir},null,2));
 console.log(dir+' — rollback passed; old executable not launched');
}finally{parent.kill();if(helper.exitCode===null)helper.kill();}

