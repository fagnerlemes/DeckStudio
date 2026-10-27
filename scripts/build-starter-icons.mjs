// Offline conversion of the pinned Simple Icons subset to portable PNG images.
import fs from "node:fs/promises";
import { chromium } from "@playwright/test";
const root = new URL("../src/assets/starter/", import.meta.url);
const data = JSON.parse(
  await fs.readFile(new URL("simple-icons.json", root), "utf8"),
);
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  const images = {};
  for (const [name, icon] of Object.entries(data.icons)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="-2 -2 28 28">${icon.body.replaceAll("currentColor", "#f4f7ff")}</svg>`;
    images[name] = await page.evaluate(async (svg) => {
      const image = new Image();
      image.src = `data:image/svg+xml;base64,${btoa(svg)}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      canvas.getContext("2d").drawImage(image, 0, 0);
      return canvas.toDataURL("image/png");
    }, svg);
  }
  await fs.writeFile(
    new URL("images.json", root),
    JSON.stringify(images, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
