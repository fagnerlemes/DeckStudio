import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.isTauri = true;
    w.calls = [];
    w.__TAURI_INTERNALS__ = {
      invoke: async (command: string) => {
        w.calls.push(command);
        if (command === "rollback_status")
          return {
            available: true,
            version: "1.1.9",
            reason: "",
            recoveryFolder: "C:\\Deck\\update-recovery",
          };
        if (command === "update_state")
          return {
            phase: "current",
            currentVersion: "1.2.0",
            notes: "",
            error: "",
            canInstall: true,
          };
        if (command === "rollback_update" && !w.saved)
          throw Error("Unsaved panel");
      },
    };
  });
  await page.goto("/tests/fixtures/rollback.html");
});
test("recovery requires explicit confirmation; Escape restores focus", async ({
  page,
}) => {
  const trigger = page.getByRole("button", {
    name: "Reverter última atualização",
  });
  await trigger.click();
  await expect(page.getByRole("dialog")).toContainText(
    "A sincronização será pausada",
  );
  await page.getByRole("dialog").screenshot({ path: "test-results/rollback-120.png" });
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  expect(
    await page.evaluate(() =>
      (window as any).calls.includes("rollback_update"),
    ),
  ).toBe(false);
  await trigger.click();
  await page.getByRole("button", { name: "Guardar cópia e reverter" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as any).calls.filter((c: string) => c === "rollback_update")
            .length,
      ),
    )
    .toBe(1);
});
