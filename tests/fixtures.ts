import { test as base, expect } from "@playwright/test";

// Existing behavior scenarios explicitly start from an empty, already-saved panel.
// First-install coverage uses the unmodified Playwright fixture in starter.spec.ts.
export const test = base.extend<{ savedEmptyPanel: void }>({
  savedEmptyPanel: [
    async ({ page }, use) => {
      const config = {
        schemaVersion: 6,
        activeProfileId: "design",
        profiles: [
          ["design", "Design", "palette"],
          ["code", "Programação", "code"],
          ["games", "Games", "gamepad"],
        ].map(([id, name, icon]) => ({
          id,
          name,
          icon,
          activePageId: id + "-page",
          pages: [
            {
              id: id + "-page",
              name: "Principal",
              buttons: [],
              widgets: [],
              layout: {},
            },
          ],
        })),
        appearance: {
          tileSize: 172,
          gap: 16,
          background: "#385bff",
          glow: 80,
          blur: 32,
        },
        monitor: null,
        fullscreen: false,
        lifecycle: {
          closeBehavior: "ask",
          autostart: false,
          startMinimized: false,
        },
      };
      await page.addInitScript((config) => {
        if (!localStorage.getItem("deck-studio-preview"))
          localStorage.setItem("deck-studio-preview", JSON.stringify(config));
      }, config);
      await use();
    },
    { auto: true },
  ],
});
export { expect };
