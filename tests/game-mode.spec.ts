import { test, expect } from "@playwright/test";
test("game mode preserves sliders and exits for typing or native restore", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any; w.isTauri = true; w.calls = []; w.mode = false;
    let next = 0; const callbacks: Record<number, Function> = {}; let handler = 0;
    w.emitMode = (value: boolean) => { w.mode = value; callbacks[handler]?.({event:"game-mode-changed",id:1,payload:value}); };
    w.__TAURI_EVENT_PLUGIN_INTERNALS__ = {unregisterListener:()=>{}};
    w.__TAURI_INTERNALS__ = {
      transformCallback: (callback: Function) => { callbacks[++next] = callback; return next; },
      unregisterCallback: (id: number) => { delete callbacks[id]; },
      invoke: async (command: string, args: any) => {
        w.calls.push(command);
        if(command === "plugin:event|listen") { handler = args.handler; return 1; }
        if(command === "game_mode_state") return w.mode;
        if(command === "set_game_mode") { w.emitMode(args.enabled); return args.enabled; }
        if(command === "leave_game_mode") w.emitMode(false);
      },
    };
  });
  await page.goto("/tests/fixtures/game-mode.html");
  const button = page.getByRole("button", {name:"Modo jogo",exact:true});
  await expect(button).toHaveAttribute("aria-pressed","false");
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed","true");
  await expect(button.locator("span")).toHaveText("Modo jogo");
  await page.getByRole("slider").fill("80");
  await expect(button).toHaveAttribute("aria-pressed","true");
  await page.getByRole("textbox").click();
  await expect(button).toHaveAttribute("aria-pressed","false");
  await page.getByRole("textbox").fill("teclado disponível");
  await button.click();
  await page.evaluate(()=>(window as any).emitMode(false));
  await expect(button).toHaveAttribute("aria-pressed","false");
  expect(await page.evaluate(()=>(window as any).calls.filter((c: string)=>c==="leave_game_mode").length)).toBe(1);
});
