import { test, expect } from "./fixtures";
test.setTimeout(60000);
test("compact drag preview, undo, reopen and manual restore preserve independent slots", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!),
      p = c.profiles[0].pages[0];
    p.buttons = ["a", "b", "c", "d"].map((id) => ({
      id,
      name: id,
      kind: "url",
      target: "https://example.org",
      icon: "globe",
      color: "#5599ff",
      image: null,
    }));
    p.layout = {
      a: { x: 0, y: 0, w: 3, h: 3 },
      b: { x: 4.5, y: 0, w: 1.5, h: 1.5 },
      c: { x: 3, y: 1.5, w: 1.5, h: 1.5 },
      d: { x: 4.5, y: 1.5, w: 1.5, h: 1.5 },
    };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  const original = await page.locator('[data-layout-id="a"]').boundingBox(),
    canvas = await page.locator(".deck-canvas").boundingBox();
  const cell = canvas!.width / 24;
  await page.mouse.move(
    original!.x + original!.width / 2,
    original!.y + original!.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(canvas!.x + 3.75 * cell, canvas!.y + 0.75 * cell, {
    steps: 8,
  });
  await expect(page.locator(".drop-preview")).toContainText("1.5 × 1.5");
  await page.mouse.up();
  await expect(page.locator('[data-layout-id="a"]')).toHaveAttribute(
    "data-compact",
    "true",
  );
  await page.keyboard.press("Control+z");
  await expect(page.locator('[data-layout-id="a"]')).not.toHaveAttribute(
    "data-compact",
    "true",
  );
  await page.keyboard.press("Control+Shift+z");
  await expect(page.locator('[data-layout-id="a"]')).toHaveAttribute(
    "data-compact",
    "true",
  );
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page.reload();
  await expect(page.locator('[data-layout-id="a"]')).toHaveAttribute(
    "data-compact",
    "true",
  );
  const saved = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
        .pages[0].layout,
  );
  expect(saved.b).toEqual({ x: 4.5, y: 0, w: 1.5, h: 1.5 });
  await page
    .locator('[data-layout-id="a"] .deck-tile')
    .click({ button: "right" });
  await page
    .getByRole("menuitem", { name: "Tamanho normal", exact: true })
    .click();
  await expect(
    page.getByText("Não há espaço para o tamanho normal aqui.", {
      exact: false,
    }),
  ).toBeVisible();
});
for (const scale of [1, 1.5, 2, 2.5, 3])
  test(`4K logical viewport at ${scale * 100}% preserves rectangles and compact hit area`, async ({
    page,
  }) => {
    await page.setViewportSize({
      width: Math.round(3840 / scale),
      height: Math.round(2160 / scale),
    });
    await page.goto("/");
    await page.evaluate(() => {
      const c = JSON.parse(localStorage.getItem("deck-studio-preview")!),
        p = c.profiles[0].pages[0];
      p.gridRows = 15;
      p.buttons = [
        {
          id: "a",
          name: "Photoshop",
          kind: "url",
          target: "https://example.org",
          icon: "image",
          color: "#5599ff",
          image: null,
        },
      ];
      p.layout = { a: { x: 1.5, y: 12, w: 1.5, h: 1.5 } };
      localStorage.setItem("deck-studio-preview", JSON.stringify(c));
    });
    await page.reload();
    const tile = page.locator('[data-layout-id="a"]');
    await expect(tile).toBeInViewport();
    expect((await tile.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    const before = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
          .pages[0].layout,
    );
    await page.getByRole('button', { name: 'Recolher painel lateral', exact: true }).click();
    await expect(tile).toBeInViewport();
    expect((await tile.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    await page.getByRole('button', { name: 'Abrir painel lateral', exact: true }).click();
    await page.setViewportSize({
      width: Math.round(3200 / scale),
      height: Math.round(2160 / scale),
    });
    const after = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
          .pages[0].layout,
    );
    expect(after).toEqual(before);
  });

test('touch drag preserves a compact shortcut and its neighbors', async ({page}) => {
  await page.goto('/');
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('deck-studio-preview')!), p = c.profiles[0].pages[0];
    p.buttons = [{id:'touch',name:'Teste',kind:'url',target:'https://example.org',icon:'globe',color:'#5599ff',image:null}];
    p.layout = {touch:{x:0,y:0,w:1.5,h:1.5}};
    localStorage.setItem('deck-studio-preview',JSON.stringify(c));
  });
  await page.reload();
  await page.getByRole('button',{name:'Organizar',exact:true}).click();
  const tile = page.locator('[data-layout-id="touch"]'), box=(await tile.boundingBox())!;
  const cdp=await page.context().newCDPSession(page);
  const start={x:box.x+box.width/2,y:box.y+box.height/2,id:1};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...start,x:start.x+box.width*2}]});
  await expect(page.locator('.drop-preview')).toContainText('1.5 × 1.5');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.getByRole('button',{name:'Concluir',exact:true}).click();
  await page.reload();
  const rect=await page.evaluate(()=>JSON.parse(localStorage.getItem('deck-studio-preview')!).profiles[0].pages[0].layout.touch);
  expect(rect.w).toBe(1.5);expect(rect.h).toBe(1.5);expect(rect.x).toBeGreaterThan(0);
});
