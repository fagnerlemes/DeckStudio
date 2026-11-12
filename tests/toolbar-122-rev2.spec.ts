import { test, expect } from './fixtures';
test('organize menu order and flat editing controls with one finish action',async({page})=>{
 await page.setViewportSize({width:1920,height:1080});await page.goto('/',{waitUntil:'domcontentloaded'});
 await page.locator('.panel-tools summary').click();
 await expect(page.locator('.panel-tools button')).toHaveText(['Organizar','Widget','Botão']);
 await page.locator('.panel-tools-popover').screenshot({path:'test-results/toolbar122-rev2-menu.png'});
 await page.getByRole('button',{name:'Organizar',exact:true}).click();
 await expect(page.locator('.panel-tools')).toHaveCount(0);
 await expect(page.getByText('Ferramentas',{exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Concluir',exact:true})).toHaveCount(1);
 const toolbar=page.locator('.editing-toolbar');
 await expect(toolbar.locator('button')).toHaveText(['','','Ajustar espaços','Widget','Botão','Cancelar edição','Concluir']);
 await toolbar.screenshot({path:'test-results/toolbar122-rev2-edit.png'});
 for(const width of [1440,1024,760]){
 await page.setViewportSize({width,height:900});const r=(await toolbar.boundingBox())!;expect(r.x).toBeGreaterThanOrEqual(0);expect(r.x+r.width).toBeLessThanOrEqual(width);
 }
 await page.getByRole('button',{name:'Cancelar edição',exact:true}).click();await expect(page.locator('.panel-tools summary')).toBeVisible();
});



