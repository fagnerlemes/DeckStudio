import { expect, type Page } from "@playwright/test";

// Wait for ResizeObserver, not just for the viewport (which may already fit at the old scale).
export async function settledCanvas(page: Page) {
  await expect
    .poll(() =>
      page.locator(".canvas-viewport").evaluate((view) => {
        const canvas = view.querySelector<HTMLElement>(".deck-canvas")!;
        const expected = Math.max(
          0.32,
          Math.min(
            view.clientWidth / canvas.offsetWidth,
            view.clientHeight / canvas.offsetHeight,
          ),
        );
        const actual = new DOMMatrixReadOnly(getComputedStyle(canvas).transform)
          .a;
        return Math.abs(actual - expected);
      }),
    )
    .toBeLessThan(0.0001);
}
