import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium,expect} from '@playwright/test';
const here=path.dirname(fileURLToPath(import.meta.url));
const assets=path.join(here,'assets');
await fs.mkdir(assets,{recursive:true});
// Preserve the supplied screenshots byte for byte. Compose them in the guide
// using ordinary image elements; do not regenerate their UI or edit originals.
for(const name of ['painel','aparencia','fundo','criar-botao','vidro-botao','widgets'])
  await fs.copyFile(path.join(here,'../../presentation-1.0.2/inputs',name+'.png'),path.join(assets,name+'.png'));
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
  const context=await browser.newContext({viewport:{width:1540,height:960},deviceScaleFactor:2});
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:1420/');
  await expect(page.locator('.deck-canvas')).toBeVisible();
  await page.getByRole('button',{name:'Opções do perfil',exact:true}).click();
  const nav=await page.getByRole('navigation',{name:'Perfis',exact:true}).boundingBox();
  const menu=await page.getByRole('menu').boundingBox();
  const x=Math.min(nav.x,menu.x)-10,y=Math.min(nav.y,menu.y)-12;
  await page.screenshot({path:path.join(assets,'perfis-menu.png'),clip:{x,y,width:Math.max(nav.x+nav.width,menu.x+menu.width)+10-x,height:Math.max(nav.y+nav.height,menu.y+menu.height)+12-y}});
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Recolher painel lateral',exact:true}).click();
  const rail=page.getByRole('navigation',{name:'Acesso rápido aos perfis'});
  await expect(rail).toBeVisible();
  await rail.screenshot({path:path.join(assets,'barra-perfis.png')});
  await rail.getByRole('button',{name:'Abrir painel lateral'}).click();
  await page.getByRole('button',{name:'Fixar painel lateral',exact:true}).click();
  await page.getByRole('button',{name:'Organizar',exact:true}).click();
  await page.locator('.canvas-viewport').screenshot({path:path.join(assets,'organizar.png')});
  await page.screenshot({path:path.join(assets,'painel-organizar.png')});
  await fs.writeFile(path.join(here,'capture-report.json'),JSON.stringify({capturedAt:new Date().toISOString(),isolatedBrowser:true,realInstallationModified:false,originalImagesPreserved:true},null,2));
} finally { await browser.close(); }
console.log('Guide sources prepared:',assets);
