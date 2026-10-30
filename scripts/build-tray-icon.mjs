// Derive the small Windows tray mark from the original vector geometry.
// Installation/window icons keep app-icon.svg unchanged.
import fs from "node:fs/promises";
import { chromium } from "@playwright/test";
const original = await fs.readFile(
  new URL("../app-icon.svg", import.meta.url),
  "utf8",
);
const svg = original
  .replace(
    'width="512" height="512" viewBox="0 0 512 512"',
    'width="32" height="32" viewBox="88 84 336 332"',
  )
  .replace(/<rect[^>]+\/>/, "")
  .replaceAll("#7166df", "#4ca4ff")
  .replaceAll("#498dff", "#71d8ff")
  .replaceAll("#94ddff", "#e1f8ff");
const folder = new URL("../src-tauri/icons/", import.meta.url);
await fs.writeFile(new URL("tray.svg", folder), svg);
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  const result = await page.evaluate(async (svg) => {
    const img = new Image();
    img.src = "data:image/svg+xml;base64," + btoa(svg);
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const context = canvas.getContext("2d");
    context.drawImage(img, 0, 0, 32, 32);
    return {
      png: canvas.toDataURL("image/png").split(",")[1],
      rgba: Array.from(context.getImageData(0, 0, 32, 32).data),
    };
  }, svg);
  await fs.writeFile(
    new URL("tray.png", folder),
    Buffer.from(result.png, "base64"),
  );
  await fs.writeFile(new URL("tray.rgba", folder), Buffer.from(result.rgba));
} finally {
  await browser.close();
}
