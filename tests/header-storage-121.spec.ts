import { test, expect } from './fixtures';

test('compact header keeps search geometry, moves board up and preserves saved layout', async ({page}) => {
 await page.setViewportSize({width:1920,height:1080});
 await page.goto('/');
 await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem('deck-studio-preview')!);c.sidebarCollapsed=true;c.profiles[0].pages[0].gridRows=15;localStorage.setItem('deck-studio-preview',JSON.stringify(c));});
 await page.reload();
 const header=page.locator('.topbar'), board=page.locator('.canvas-viewport');
 await expect(header).toBeVisible();
 expect((await header.boundingBox())!.height).toBeLessThanOrEqual(76);
 expect((await board.boundingBox())!.y).toBeLessThan(110);
 const input=page.getByRole('textbox',{name:'Buscar botões'});
 const before=await page.locator(".panel-search").boundingBox(), boardBefore=await board.boundingBox();
 await input.focus();await input.fill('inexistente');
 expect((await page.locator(".panel-search").boundingBox())!.width).toBeCloseTo(before!.width,0);
 expect((await board.boundingBox())!.y).toBe(boardBefore!.y);
 await page.keyboard.press('Escape');
 const layout=await page.evaluate(()=>localStorage.getItem('deck-studio-preview'));
 await page.locator('.panel-tools summary').click();
 await page.getByRole('button',{name:'Organizar',exact:true}).click();
 await expect(page.locator('.deck-canvas')).toHaveClass(/is-editing/);
 await expect(page.locator('.edit-session-actions')).toBeVisible();
 await page.locator('.edit-session-actions').getByRole('button',{name:'Cancelar edição'}).click();
 expect(await page.evaluate(()=>localStorage.getItem('deck-studio-preview'))).toBe(layout);
 await page.screenshot({path:'test-results/header-121-desktop.png'});
 for (const width of [1440,800,480]) {
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('.panel-tools summary').click();
  await expect(page.getByRole('button',{name:'Adicionar widget',exact:true})).toBeVisible();
  const pop=await page.locator('.panel-tools-popover').boundingBox();
  expect(pop!.x).toBeGreaterThanOrEqual(0);expect(pop!.x+pop!.width).toBeLessThanOrEqual(width);
  await page.keyboard.press('Escape');
 }
});

test('storage lists three drives in medium widget and rotates compact pages every ten seconds', async ({page})=>{
 await page.clock.install();
 await page.goto('/tests/fixtures/fix3.html');
 const units=page.locator('.storage-unit');
 await page.locator('#storage').evaluate(e=>{e.style.width='250px';e.style.height='360px';});
 await expect(units).toHaveCount(3);
 for(const unit of await units.all()) expect(await unit.evaluate(e=>e.scrollHeight<=e.clientHeight+1)).toBe(true);
 await page.screenshot({path:'test-results/storage-121-three.png'});
 await page.locator('#storage').evaluate(e=>e.style.height='160px');
 await expect(units).toHaveCount(1);await expect(units).toContainText('D:\\');
 await page.clock.fastForward(10000);await expect(units).toContainText('C:\\');
 await page.clock.fastForward(10000);await expect(units).toContainText('E:\\');
 await page.getByRole('button',{name:'Pausar alternância de unidades'}).click();
 await page.mouse.move(1000,800);await page.getByRole('button',{name:'Retomar alternância de unidades'}).blur();
 await page.clock.fastForward(20000);await expect(units).toContainText('E:\\');
 await page.getByRole('button',{name:'Próximas unidades'}).click();await expect(units).toContainText('D:\\');
 await page.getByRole('checkbox',{name:/Automático/}).check();await expect(units).toContainText('C:\\');
 await expect(page.locator('.storage-pager')).toHaveCount(0);
});


