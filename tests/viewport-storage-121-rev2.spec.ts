import { test, expect } from './fixtures';
test('footer accepts a widget, preserves its size and survives save and reload', async({page})=>{
 await page.setViewportSize({width:1600,height:1200});await page.goto('/',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem('deck-studio-preview')!);c.sidebarCollapsed=true;const p=c.profiles[0].pages[0];p.gridRows=15;p.widgets=[{id:'space',kind:'spacer',placement:'bottom'}];p.buttons=[];p.layout={space:{x:0,y:0,w:2,h:2}};localStorage.setItem('deck-studio-preview',JSON.stringify(c));});await page.reload();
 await page.locator('.panel-tools summary').click();await page.getByRole('button',{name:'Organizar',exact:true}).click();
 const canvas=page.locator('.deck-canvas'),item=page.locator('[data-layout-id="space"]');
 await expect.poll(()=>canvas.getAttribute('data-grid-rows')).not.toBe('15');
 const scale=await canvas.evaluate(e=>parseFloat(e.style.getPropertyValue('--canvas-scale'))),b=(await item.boundingBox())!,c=(await canvas.boundingBox())!;
 await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(c.x+60*scale,c.y+17*60*scale,{steps:12});await page.mouse.up();
 await page.locator('.edit-session-actions').getByRole('button',{name:'Concluir',exact:true}).click();
 await expect(page.locator('.deck-canvas')).not.toHaveClass(/is-editing/);
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('deck-studio-preview')!).profiles[0].pages[0].layout.space);
 const saved=await read();expect(saved.y).toBeGreaterThanOrEqual(15);expect(saved.w).toBe(2);expect(saved.h).toBe(2);
 await page.reload();expect(await read()).toEqual(saved);expect(await canvas.evaluate(e=>parseFloat(e.style.getPropertyValue('--canvas-scale')))).toBeCloseTo(scale,4);
 await page.screenshot({path:'test-results/footer-121-rev2.png'});
});

test('storage uses one/two/three units, rotates and opens the exact displayed drive',async({page})=>{
 await page.addInitScript(()=>{(window as any).isTauri=true;(window as any).opened=[];(window as any).__TAURI_INTERNALS__={invoke:async(command:string,args:any)=>{if(command==='open_storage_drive'){(window as any).opened.push(args.drive);return;}throw Error(command);}};});
 await page.clock.install();await page.goto('/tests/fixtures/fix3.html');
 const units=page.locator('.storage-unit');await expect(units).toHaveCount(1);
 await page.clock.fastForward(10000);await expect(units).toContainText('C:\\');await page.getByRole('button',{name:'Abrir unidade C:\\',exact:true}).click();
 expect(await page.evaluate(()=>(window as any).opened)).toEqual(['C:\\']);
 await page.locator('#storage').evaluate(e=>e.style.height='260px');await expect(units).toHaveCount(2);
 await page.getByRole('button',{name:'Abrir unidade D:\\',exact:true}).click();expect(await page.evaluate(()=>(window as any).opened)).toEqual(['C:\\','D:\\']);
 await page.locator('#storage').evaluate(e=>e.style.height='360px');await expect(units).toHaveCount(3);
 for(const unit of await units.all())expect(await unit.evaluate(e=>e.scrollHeight<=e.clientHeight+1)).toBe(true);
});


test('real storage widget uses one drive at 3x3 and two at 4x4',async({page})=>{
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem('deck-studio-preview')!);const p=c.profiles[0].pages[0];p.widgets=[{id:'storage',kind:'storage',placement:'bottom',drives:['C:\\','D:\\','E:\\']}];p.layout={storage:{x:0,y:0,w:4,h:4}};localStorage.setItem('deck-studio-preview',JSON.stringify(c));});await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('.storage-unit')).toHaveCount(2);
 await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem('deck-studio-preview')!);c.profiles[0].pages[0].layout.storage={x:0,y:0,w:3,h:3};localStorage.setItem('deck-studio-preview',JSON.stringify(c));});await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('.storage-unit')).toHaveCount(1);
});

test('adding a widget in measured footer space can be saved without a false placement warning',async({page})=>{
 await page.setViewportSize({width:1600,height:1200});await page.goto('/',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem('deck-studio-preview')!);c.sidebarCollapsed=true;const p=c.profiles[0].pages[0];p.gridRows=15;p.buttons=[];p.widgets=[{id:'space',kind:'spacer',placement:'bottom'}];p.layout={space:{x:0,y:0,w:30,h:15}};localStorage.setItem('deck-studio-preview',JSON.stringify(c));});await page.reload({waitUntil:'domcontentloaded'});
 await expect.poll(()=>page.locator('.deck-canvas').getAttribute('data-grid-rows')).not.toBe('15');
 await page.locator('.panel-tools summary').click();await page.getByRole('button',{name:'Adicionar widget',exact:true}).click();
 await page.getByRole('button',{name:/Tarefas.*Uma lista/}).click();
 await expect(page.locator('dialog[open]')).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('deck-studio-preview')!).profiles[0].pages[0].widgets.some((w:any)=>w.kind==='tasks'))).toBe(true);
 const rect=await page.evaluate(()=>{const p=JSON.parse(localStorage.getItem('deck-studio-preview')!).profiles[0].pages[0];return p.layout[p.widgets.find((w:any)=>w.kind==='tasks').id];});expect(rect.y).toBeGreaterThanOrEqual(15);
 await page.reload({waitUntil:'domcontentloaded'});await expect(page.locator('.widget-tasks')).toBeVisible();
});
