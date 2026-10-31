import { selectValue } from "./select-helper";
import { test, expect } from "./fixtures";
import { readFile } from "node:fs/promises";
import type { Page, Locator } from "@playwright/test";

const collections = {
  logos: {
    name: "SVG Logos",
    author: { name: "Gil Barbara" },
    license: { title: "CC0" },
  },
  "skill-icons": { name: "Skill Icons", license: { title: "MIT" } },
  mdi: { name: "Material Design Icons", license: { title: "Apache 2.0" } },
};
async function openSearch(page: Page, name = "WhatsApp Web") {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Adicionar botão", exact: true })
    .first()
    .click();
  await selectValue(page.getByLabel("Tipo de ação"), "url");
  await page.getByLabel("Endereço do site").fill("https://web.whatsapp.com/");
  await page.getByLabel("Nome do botão").fill(name);
  await page
    .getByRole("button", { name: "Buscar ícones", exact: true })
    .click();
}
async function images(page: Page) {
  await page.route("https://api.iconify.design/**/*.svg?*", async (route) => {
    const url = new URL(route.request().url());
    const files: Record<string, string> = {
      "/logos/whatsapp-icon.svg": "whatsapp-icon.svg",
      "/logos/instagram-icon.svg": "instagram-icon.svg",
      "/skill-icons/instagram.svg": "instagram-color.svg",
    };
    const file = files[url.pathname];
    if (file) {
      expect(url.searchParams.has("color")).toBe(false);
      await route.fulfill({
        contentType: "image/svg+xml",
        body: await readFile(`tests/fixtures/icons/${file}`, "utf8"),
      });
    } else
      await route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><path fill="#eef5ff" d="M10 10h108v108H10z"/></svg>',
      });
  });
}
async function palette(image: Locator) {
  return image.evaluate((el: HTMLImageElement) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(el, 0, 0, 128, 128);
    const a = ctx.getImageData(0, 0, 128, 128).data;
    let green = 0,
      colored = 0,
      transparent = 0;
    const hues = new Set<string>();
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] === 0) transparent++;
      if (a[i + 3] < 200) continue;
      const [r, g, b] = a.slice(i, i + 3);
      if (g > r + 30 && g > b + 30) green++;
      if (Math.max(r, g, b) - Math.min(r, g, b) > 45) {
        colored++;
        hues.add([r, g, b].map((v) => Math.round(v / 32)).join(","));
      }
    }
    return {
      green,
      colored,
      transparent,
      hues: hues.size,
      width: el.naturalWidth,
      height: el.naturalHeight,
    };
  });
}
test("WhatsApp Web finds a colored logo and persists the original PNG offline", async ({
  page,
}) => {
  await images(page);
  await page.route("https://api.iconify.design/search?*", async (route) => {
    const u = new URL(route.request().url());
    expect(u.searchParams.get("query")).toBe("whatsapp");
    expect(u.searchParams.get("prefixes")).toContain("logos");
    await route.fulfill({
      json: {
        icons: [
          "mdi:whatsapp",
          "logos:whatsapp-monochrome-icon",
          "logos:whatsapp-icon",
        ],
        collections,
      },
    });
  });
  await openSearch(page);
  await expect(
    page.getByRole("button", { name: "Logos coloridos", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  const result = page.getByRole("button", {
    name: "Usar ícone logos:whatsapp-icon",
    exact: true,
  });
  await expect(result).toBeEnabled();
  await expect(page.locator(".online-icon")).toHaveCount(1);
  const pixels = await palette(result.locator("img"));
  expect(pixels.green).toBeGreaterThan(2000);
  expect(pixels.transparent).toBeGreaterThan(500);
  expect(pixels.width).toBe(128);
  const png = await result.locator("img").getAttribute("src");
  await result.click();
  await page.getByRole("button", { name: "Salvar botão", exact: true }).click();
  const config = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("deck-studio-preview")!),
  );
  expect(config.profiles[0].pages[0].buttons[0].image).toBe(png);
  expect(config.profiles[0].pages[0].buttons[0].iconSource).toContain(
    "SVG Logos",
  );
  await page.unrouteAll();
  await page.route("https://api.iconify.design/**", (route) => route.abort());
  await page.reload();
  await expect(page.locator(".deck-tile img")).toHaveAttribute("src", png!);
  expect((await palette(page.locator(".deck-tile img"))).green).toBe(
    pixels.green,
  );
});
test("Instagram prioritizes its colored gradient; all icons and empty/error states remain available", async ({
  page,
}) => {
  await images(page);
  await page.route("https://api.iconify.design/search?*", async (route) => {
    const u = new URL(route.request().url());
    if (u.searchParams.get("query") === "falha") return route.abort();
    await route.fulfill({
      json: {
        icons:
          u.searchParams.get("query") === "ausente"
            ? []
            : u.searchParams.has("prefixes")
              ? ["logos:instagram-icon", "skill-icons:instagram"]
              : ["mdi:instagram"],
        collections,
      },
    });
  });
  await openSearch(page, "Instagram");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  const first = page.locator(".online-icon").first();
  await expect(first).toHaveAttribute(
    "aria-label",
    "Usar ícone skill-icons:instagram",
  );
  await expect(first).toBeEnabled();
  const pixels = await palette(first.locator("img"));
  expect(pixels.colored).toBeGreaterThan(5000);
  expect(pixels.hues).toBeGreaterThan(20);
  await page
    .getByRole("button", { name: "Todos os ícones", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Usar ícone mdi:instagram", exact: true }),
  ).toBeEnabled();
  await page.getByLabel("Buscar ícones online").fill("ausente");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(
    page.getByText("Nenhum ícone encontrado. Tente outro termo."),
  ).toBeVisible();
  await expect(page.locator(".online-icon")).toHaveCount(0);
  await page.getByLabel("Buscar ícones online").fill("falha");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("conexão");
});
test("a slow old query cannot replace the selected filter; unsafe SVG stays disabled", async ({
  page,
}) => {
  let release!: () => void;
  const deferred = new Promise<void>((r) => (release = r));
  let requested!: () => void;
  const started = new Promise<void>((r) => (requested = r));
  await page.route("https://api.iconify.design/search?*", async (route) => {
    const colored = new URL(route.request().url()).searchParams.has("prefixes");
    if (colored) {
      requested();
      await deferred;
    }
    await route
      .fulfill({
        json: {
          icons: colored ? ["logos:whatsapp-icon"] : ["mdi:unsafe"],
          collections,
        },
      })
      .catch(() => {});
  });
  await page.route("https://api.iconify.design/**/*.svg?*", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    }),
  );
  await openSearch(page);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await started;
  await page
    .getByRole("button", { name: "Todos os ícones", exact: true })
    .click();
  const unsafe = page.getByRole("button", {
    name: "Usar ícone mdi:unsafe",
    exact: true,
  });
  await expect(unsafe).toBeVisible();
  release();
  await expect(unsafe).toBeDisabled();
  await expect(unsafe).toContainText("—");
  await expect(page.locator(".online-icon")).toHaveCount(1);
  await page.getByLabel("Buscar ícones online").fill("");
  await page
    .getByRole("button", { name: "Logos coloridos", exact: true })
    .click();
  await expect(page.locator(".online-icon")).toHaveCount(0);
});
