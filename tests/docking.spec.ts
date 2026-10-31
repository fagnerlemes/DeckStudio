import { test, expect } from "@playwright/test";
import { selectValue } from "./select-helper";

test('animation preference saves and cancels from the overlaid sidebar',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Recolher painel lateral',exact:true}).click();
  await page.getByRole('button',{name:'Abrir painel lateral',exact:true}).click();
  await page.getByRole('button',{name:'Configurações',exact:true}).click();
  await page.getByRole('button',{name:'Tela e inicialização',exact:true}).click();
  await page.getByLabel('Animar ao recolher e restaurar o Deck',{exact:true}).uncheck();
  await page.getByRole('button',{name:'Aplicar configurações',exact:true}).click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('deck-studio-preview')!).collapseAnimation)).toBe(false);
  await page.getByRole('button',{name:'Configurações',exact:true}).click();
  await page.getByRole('button',{name:'Tela e inicialização',exact:true}).click();
  await page.getByLabel('Animar ao recolher e restaurar o Deck',{exact:true}).check();
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('deck-studio-preview')!).collapseAnimation)).toBe(false);
});

test("the released sidebar area accepts a thirteenth shortcut and survives reload and overlay", async ({page}) => {
  await page.goto('/');await expect(page.locator('.deck-canvas')).toBeVisible();
  await page.evaluate(async()=>{
    const path='/src/model.ts';const {newWidget}=await import(path);
    const c=JSON.parse(localStorage.getItem('deck-studio-preview')!);
    const pg=c.profiles[0].pages[0], base=pg.buttons[0];
    pg.buttons=Array.from({length:12},(_,i)=>({...base,id:`button-${i}`,name:`Atalho ${i}`}));
    pg.widgets=[{...newWidget('spacer'),id:'reserved-a'},{...newWidget('spacer'),id:'reserved-b'}];
    pg.layout=Object.fromEntries(pg.buttons.map((b:any,i:number)=>[b.id,{x:(i%8)*3,y:Math.floor(i/8)*3,w:3,h:3}]));
    pg.layout['reserved-a']={x:12,y:3,w:12,h:3};pg.layout['reserved-b']={x:0,y:6,w:24,h:7};
    localStorage.setItem('deck-studio-preview',JSON.stringify(c));
  });await page.reload();
  await page.getByRole('button',{name:'Recolher painel lateral',exact:true}).click();
  await page.locator('.add-tile').first().click();
  await selectValue(page.getByLabel('Tipo de ação'),'url');
  await page.getByLabel('Endereço do site',{exact:true}).fill('https://example.com');
  await page.getByLabel('Nome do botão',{exact:true}).fill('Área liberada');
  await page.getByRole('button',{name:'Salvar botão',exact:true}).click();
  await expect(page.getByRole('button',{name:'Área liberada',exact:true})).toBeVisible();
  const saved=await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem('deck-studio-preview')!);const pg=c.profiles[0].pages[0];return {count:pg.buttons.length,rect:pg.layout[pg.buttons.find((b:any)=>b.name==='Área liberada').id],layout:pg.layout};});
  expect(saved.count).toBe(13);expect(saved.rect.x).toBeGreaterThanOrEqual(24);
  await page.reload();
  await expect(page.getByRole('button',{name:'Área liberada',exact:true})).toBeVisible();
  const before=await page.getByRole('button',{name:'Área liberada',exact:true}).boundingBox();
  await page.getByRole('button',{name:'Abrir painel lateral',exact:true}).click();
  expect(await page.getByRole('button',{name:'Área liberada',exact:true,includeHidden:true}).boundingBox()).toEqual(before);
  await page.screenshot({path:'test-results/sidebar-extra-shortcut.png'});
});
test("sidebar frees grid area; opening is an overlay; mouse, touch and reload preserve items", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-canvas")).toBeVisible();
  const before = await page.locator(".canvas-viewport").boundingBox();
  const original = await page.evaluate(
    () => JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles,
  );
  await page
    .getByRole("button", { name: "Recolher painel lateral", exact: true })
    .click();
  await expect(page.locator(".sidebar")).toBeHidden();
  const after = await page.locator(".canvas-viewport").boundingBox();
  expect(after!.width - before!.width).toBeGreaterThan(150);
  expect(
    await page
      .locator(".deck-canvas")
      .evaluate((el) => getComputedStyle(el).width),
  ).toBe("1800px");
  await page
    .getByRole("button", { name: "Abrir painel lateral", exact: true })
    .click();
  await expect(page.locator(".sidebar-overlay")).toBeVisible();
  expect(await page.locator(".canvas-viewport").boundingBox()).toEqual(after);
  await page.keyboard.press("Escape");
  await expect(page.locator(".sidebar")).toBeHidden();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles,
    ),
  ).toEqual(original);
  await page.reload();
  await expect(page.locator(".sidebar")).toBeHidden();
  await page.screenshot({ path: "test-results/sidebar-collapsed.png" });
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 1280, height: 720 },
  });
  const touch = await context.newPage();
  await touch.goto("/");
  await touch
    .getByRole("button", { name: "Recolher painel lateral", exact: true })
    .tap();
  await touch
    .getByRole("button", { name: "Abrir painel lateral", exact: true })
    .tap();
  await expect(touch.locator(".sidebar-overlay")).toBeVisible();
  await touch
    .locator(".sidebar-overlay")
    .getByRole("button", { name: "Recolher painel lateral", exact: true })
    .tap();
  await expect(touch.locator(".sidebar")).toBeHidden();
  await context.close();
});

test("reserve blocks a shortcut, keeps its position during fit, supports multiple copies and persists", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-canvas")).toBeVisible();
  await page.evaluate(async () => {
    const path = "/src/model.ts";
    const { newWidget } = await import(path);
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const pg = c.profiles[0].pages[0];
    pg.widgets = [{ ...newWidget("spacer"), id: "reserved" }];
    pg.buttons = pg.buttons.slice(0, 1);
    pg.layout = {
      reserved: { x: 3, y: 0, w: 3, h: 3 },
      [pg.buttons[0].id]: { x: 0, y: 0, w: 3, h: 3 },
    };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  const tile = page.locator(".shortcut-item .deck-tile");
  await tile.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Alt+ArrowRight");
  expect(
    await page
      .locator(".shortcut-item")
      .evaluate((el) => (el as HTMLElement).style.left),
  ).toBe("6px");
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page.getByRole("button", { name: /Espaço reservado Uma área/ }).click();
  await expect(page.locator(".widget-spacer")).toHaveCount(2);
  await page.reload();
  await expect(page.locator(".widget-spacer")).toHaveCount(2);
  expect(
    await page.evaluate(async () => {
      const p = "/src/layout.ts";
      const { fitLayout } = await import(p);
      const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
      return fitLayout(c.profiles[0].pages[0]).reserved;
    }),
  ).toEqual({ x: 3, y: 0, w: 3, h: 3 });
});
