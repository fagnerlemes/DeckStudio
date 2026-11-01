import {chromium, expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(), dir=path.join(root,'test-results',`native-fix110-2-${Date.now()}`), data=path.join(dir,'data'), files=path.join(dir,'Arquivos');
await fs.mkdir(data,{recursive:true});await fs.mkdir(path.join(files,'Subpasta'),{recursive:true});
await fs.writeFile(path.join(files,'Resumo.txt'),'Conteúdo preservado.');await fs.writeFile(path.join(files,'Subpasta','Projeto.txt'),'Teste.');
let child,browser,page,isolated=false;
const report={dir,passed:false,checks:[]};
const invoke=(cmd,args={})=>page.evaluate(({cmd,args})=>window.__TAURI_INTERNALS__.invoke(cmd,args),{cmd,args});
async function launch(args=[]){
  page=null;browser=null;isolated=false;
  child=spawn(path.join(root,'src-tauri/target/debug/deck-studio.exe'),args,{windowsHide:true,stdio:'ignore',env:{...process.env,DECK_STUDIO_TEST_DATA_DIR:data,DECK_STUDIO_TEST_BACKUP_PATH:path.join(dir,'panel-backup.json'),WEBVIEW2_USER_DATA_FOLDER:path.join(dir,'webview'),WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9495'}});
  for(let i=0;i<100;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9495',{timeout:400});page=browser.contexts()[0].pages().find(p=>p.url().includes('localhost')&&!p.url().includes('return-tab'));if(page)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  if(!page)throw Error('Isolated window missing');
  expect(path.resolve((await invoke('load_config')).dataDir)).toBe(data);isolated=true;
}
async function quit(){if(isolated)await invoke('close_panel',{behavior:'exit'}).catch(()=>{});await browser?.close().catch(()=>{});if(child?.exitCode===null)await new Promise(r=>child.once('exit',r));}
try{
  await launch();
  const guide=()=>page.getByRole('dialog',{name:'Guia rápido do Deck Studio',exact:true});
  await expect(guide().getByRole('heading',{name:'Bem-vindo ao Deck Studio.'})).toBeVisible();
  await guide().getByRole('checkbox').check();await expect(guide().getByRole('checkbox')).toBeChecked();
  expect((await invoke('quick_guide_state')).hideOnStartup).toBe(true);
  await guide().getByRole('button',{name:'Fechar guia'}).click();
  let config=(await invoke('load_config')).config;
  const widget=(id,kind,source=null)=>({id,kind,placement:'bottom',tasks:[],source,mediaMode:'native',browser:{homeUrl:'https://example.com',restoreLast:false,zoom:1,fill:false,controlsHidden:false}});
  const panel=config.profiles[0].pages[0];
  panel.buttons=[];panel.widgets=[widget('files','folders',files),widget('game','games'),widget('web','browser')];
  panel.layout={files:{x:0,y:0,w:6,h:6},game:{x:6,y:0,w:8,h:6},web:{x:0,y:6,w:9,h:6}};
  config.dockShortcut='';config.collapseAnimation=false;
  await invoke('save_config',{config});config=(await invoke('load_config')).config;await page.reload();
  const folders=page.getByRole('article',{name:'Pastas',exact:true});
  await expect(folders.getByRole('button',{name:'Subpasta',exact:true})).toBeVisible();
  await folders.getByRole('button',{name:'Subpasta',exact:true}).click();
  await expect(folders.getByRole('button',{name:'Projeto.txt',exact:true})).toBeVisible();
  await folders.getByRole('button',{name:'Voltar pasta'}).click();
  await expect(folders.getByRole('button',{name:'Resumo.txt',exact:true})).toBeVisible();
  await folders.getByRole('button',{name:'Subir um nível'}).click();
  await expect(folders.getByRole('button',{name:'Arquivos',exact:true})).toBeVisible();
  await folders.getByRole('button',{name:'Pasta inicial',exact:true}).click();
  await fs.writeFile(path.join(files,'Novo.txt'),'Novo conteúdo');
  await folders.getByRole('button',{name:'Atualizar pasta'}).click();
  await expect(folders.getByRole('button',{name:'Novo.txt',exact:true})).toBeVisible();
  await folders.getByRole('textbox',{name:'Filtrar arquivos desta pasta'}).fill('nenhum-arquivo');
  await expect(folders.getByText('Nenhum resultado nesta pasta.')).toBeVisible();
  await folders.getByRole('textbox',{name:'Filtrar arquivos desta pasta'}).fill('');
  expect(await fs.readFile(path.join(files,'Resumo.txt'),'utf8')).toBe('Conteúdo preservado.');
  await expect(invoke('folder_list',{widgetId:'missing',directory:files})).rejects.toBeTruthy();
  await expect(invoke('folder_list',{widgetId:'files',directory:path.join(files,'absent')})).rejects.toBeTruthy();
  await expect(invoke('folder_open',{widgetId:'files',target:path.join(files,'script.cmd')})).rejects.toBeTruthy();
  report.checks.push('Real directory listing, navigation, back, parent, home, refresh, filtering, missing paths and original file bytes.');
  await page.screenshot({path:path.join(dir,'widgets.png')});
  await page.getByRole('button',{name:'Opções de Jogos',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Jogos · Monitoramento'}).getByRole('button',{name:'Iniciar monitoramento'})).toBeEnabled();
  await page.keyboard.press('Escape');
  // Native child browser must remain below the guide.
  await expect.poll(()=>invoke('browser_native_visibility'),{timeout:20000}).toBe(true);
  await page.getByRole('button',{name:'Configurações',exact:true}).click();
  await page.getByRole('button',{name:'Guia rápido',exact:true}).click();
  await expect(guide().getByRole('checkbox')).toBeChecked();
  await expect.poll(()=>invoke('browser_native_visibility')).toBe(false);
  await page.screenshot({path:path.join(dir,'guide.png')});
  await page.keyboard.press('Escape');await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  await invoke('export_backup');const backup=await invoke('read_backup');
  expect(backup.config.schemaVersion).toBe(14);expect(backup.config.profiles).toEqual(config.profiles);
  await invoke('restore_backup',{backup});expect((await invoke('quick_guide_state')).hideOnStartup).toBe(true);
  report.checks.push('Native preference persists; Settings reopens guide above native mini browser; schema 14 export/import preserves panel and guide preference.');
  config.lifecycle.startMinimized=true;
  await invoke('save_config',{config});await invoke('set_quick_guide',{hide:false});
  await quit();await launch(['--autostart']);
  expect(await invoke('panel_visible')).toBe(false);
  await new Promise(r=>setTimeout(r,1800));
  expect(await invoke('panel_visible')).toBe(false);await expect(guide()).toHaveCount(0);
  await invoke('restore_deck');await expect(guide()).toBeVisible();
  await guide().getByRole('button',{name:'Fechar guia'}).click();
  const before=await invoke('display_state');
  await invoke('collapse_deck',{animate:false});await invoke('restore_deck');
  await expect.poll(()=>invoke('panel_visible')).toBe(true);
  await expect(guide()).toHaveCount(0);
  expect((await invoke('display_state')).size).toEqual(before.size);
  report.checks.push('Silent startup stays hidden; first visible opening shows guide; collapse/restore does not reopen it or change geometry.');
  report.passed=true;
}catch(e){report.error=String(e.stack||e);process.exitCode=1;if(page)await page.screenshot({path:path.join(dir,'failure.png')}).catch(()=>{});}
finally{await quit();await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
