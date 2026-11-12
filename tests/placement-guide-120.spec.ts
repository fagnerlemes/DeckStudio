import { test, expect } from './fixtures';

test('placement guide follows edit mode, ignores occupied cells and highlights a compact drop', async ({page}) => {
 await page.goto('/');
 await page.evaluate(()=>{
  const c=JSON.parse(localStorage.getItem('deck-studio-preview')!), p=c.profiles[0].pages[0];
  p.buttons=['a','b','c'].map(id=>({id,name:id,kind:'url',target:'https://example.org',icon:'globe',color:'#55aaff',image:null}));
  p.layout={a:{x:0,y:0,w:3,h:3},b:{x:4.5,y:0,w:1.5,h:1.5},c:{x:3,y:1.5,w:3,h:3}};p.locked=['c'];
  localStorage.setItem('deck-studio-preview',JSON.stringify(c));
 });await page.reload();await expect(page.locator('.placement-guide')).toHaveCount(0);
 await page.getByRole('button',{name:'Organizar',exact:true}).click();await expect(page.locator('.placement-guide')).toHaveCount(1);
 const canvas=(await page.locator('.deck-canvas').boundingBox())!, a=(await page.locator('[data-layout-id="a"]').boundingBox())!;
 const cell=canvas.width/+(await page.locator('.deck-canvas').getAttribute('data-grid-columns'))!;
 await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();
 await page.mouse.move(canvas.x+3.75*cell,canvas.y+.75*cell,{steps:6});
 await expect(page.locator('.placement-guide')).toHaveAttribute('data-active','true');
 await expect(page.locator('.guide-fitting')).not.toHaveAttribute('d','');
 await expect(page.locator('.drop-preview')).toContainText('1.5 × 1.5');
 await page.screenshot({path:'test-results/placement-guide-120.png'});
 await page.mouse.up();await page.getByRole('button',{name:'Concluir',exact:true}).click();
 await expect(page.locator('.placement-guide')).toHaveCount(0);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('deck-studio-preview')!).profiles[0].pages[0]);
 expect(saved.layout.c).toEqual({x:3,y:1.5,w:3,h:3});expect(saved.locked).toContain('c');
});
