import type { CSSProperties } from "react";
import type { Config } from "./model";
import { themes } from "./themes";

export const backgroundModels = [
  { id: "classic", name: "Luzes clássicas" },
  { id: "aurora", name: "Aurora difusa" },
  { id: "flow", name: "Ondas suaves" },
  { id: "halo", name: "Encontro de luzes" },
] as const;
export type BackgroundModel = (typeof backgroundModels)[number]["id"];

export function backgroundColors(a: Config["appearance"]) {
  const palette = themes.find((t) => t.color === a.background) || themes[0];
  return {
    primary: a.background || palette.color,
    secondary: a.backgroundSecondary || palette.secondary,
    highlight: a.backgroundHighlight || palette.highlight,
  };
}
export function backgroundVariables(a: Config["appearance"]): CSSProperties {
  const colors = backgroundColors(a);
  return {
    "--art-primary": colors.primary,
    "--art-secondary": colors.secondary,
    "--art-highlight": colors.highlight,
  } as CSSProperties;
}

const properties: Record<string, string> = {
  background: "background",
  "background-image": "backgroundImage",
  "background-color": "backgroundColor",
  "background-size": "backgroundSize",
  "background-position": "backgroundPosition",
  "background-repeat": "backgroundRepeat",
  "background-blend-mode": "backgroundBlendMode",
};

/** Parse values into an isolated element's style, never a document stylesheet. */
export function parseBackgroundCss(raw = ""): {
  style: CSSProperties;
  active: boolean;
  error?: string;
} {
  const fail = (error: string) => ({ style: {}, active: false, error });
  if (raw.length > 6000)
    return fail("Use até 6.000 caracteres no CSS do fundo.");
  let css = raw.replace(/\/\*[\s\S]*?\*\//g, "").trim();
  if (!css) return { style: {}, active: false };
  // No external resources, rules, escapes or functions capable of fetching images.
  if (
    /[\\@<>]|\b(?:url|image|image-set|paint|element|expression)\s*\(/i.test(css)
  )
    return fail(
      "Use cores e gradientes. Para imagens, use Escolher imagem de fundo.",
    );
  if (css.includes("{")) {
    const block = css.match(/^[^{}]+\{([^{}]*)\}\s*$/);
    if (!block) return fail("Cole apenas um bloco de propriedades de fundo.");
    css = block[1].trim();
  }
  if (!css.includes(":")) css = `background: ${css}`;
  const style: Record<string, string> = {};
  for (const declaration of css
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)) {
    const colon = declaration.indexOf(":");
    const property = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration.slice(colon + 1).trim();
    if (colon < 1 || !properties[property])
      return fail("Este campo aceita apenas propriedades background do fundo.");
    if (!value || !CSS.supports(property, value))
      return fail(`Confira o valor de ${property}. O CSS ainda não é válido.`);
    style[properties[property]] = value;
  }
  return { style, active: Object.keys(style).length > 0 };
}
