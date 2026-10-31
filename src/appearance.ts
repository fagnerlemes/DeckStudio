import { createContext, useContext, type CSSProperties } from "react";
import type { Config } from "./model";
import { backgroundVariables } from "./backgrounds";

export type ThemeId = "liquid" | "minimal" | "neon";
export const AppearanceContext = createContext<Config["appearance"]>({
  tileSize: 172,
  gap: 16,
});
export const useAppearance = () => useContext(AppearanceContext);
export type Surface = {
  color?: string;
  opacity?: number;
  blur?: number;
  radius?: number;
  shadow?: number;
  reflection?: number;
  glow?: number;
};
export const surfaceFields = [
  { key: "opacity", label: "Opacidade do vidro", min: 10, max: 95, unit: "%" },
  { key: "blur", label: "Desfoque do vidro", min: 0, max: 40, unit: "px" },
  { key: "radius", label: "Arredondamento", min: 8, max: 36, unit: "px" },
  { key: "shadow", label: "Sombras", min: 0, max: 100, unit: "%" },
  { key: "reflection", label: "Reflexos", min: 0, max: 100, unit: "%" },
  { key: "glow", label: "Brilho das bordas", min: 0, max: 100, unit: "%" },
] as const;
export const materialThemes: {
  id: ThemeId;
  name: string;
  description: string;
  values: Required<Omit<Surface, "color">>;
}[] = [
  {
    id: "liquid",
    name: "Liquid Glass",
    description: "Vidro translúcido, reflexos e luz suave.",
    values: {
      opacity: 32,
      blur: 18,
      radius: 22,
      shadow: 40,
      reflection: 48,
      glow: 50,
    },
  },
  {
    id: "minimal",
    name: "Dark Minimal",
    description: "Superfícies sóbrias e iluminação reduzida.",
    values: {
      opacity: 88,
      blur: 4,
      radius: 16,
      shadow: 24,
      reflection: 8,
      glow: 0,
    },
  },
  {
    id: "neon",
    name: "Neon Glass",
    description: "Vidro colorido com contornos luminosos.",
    values: {
      opacity: 38,
      blur: 22,
      radius: 24,
      shadow: 50,
      reflection: 68,
      glow: 90,
    },
  },
];
export function resolvedSurface(
  appearance: Config["appearance"],
  local: Surface = {},
) {
  const defaults =
    materialThemes.find((t) => t.id === appearance.theme)?.values ||
    materialThemes[0].values;
  return { ...defaults, ...appearance.surface, ...local };
}
/** Only local values become variables: omitted fields inherit the theme. */
export function surfaceStyle(surface: Surface = {}): CSSProperties {
  return Object.fromEntries(
    surfaceFields.flatMap(({ key, min, max, unit }) => {
      const v = surface[key];
      if (v === undefined || !Number.isFinite(v)) return [];
      const value = Math.max(min, Math.min(max, v));
      return [[`--surface-${key}`, unit === "px" ? `${value}px` : value / 100]];
    }),
  ) as CSSProperties;
}
export function appearanceStyle(a: Config["appearance"]): CSSProperties {
  return {
    ...surfaceStyle(resolvedSurface(a)),
    ...backgroundVariables(a),
    "--ambient": a.background || "#385bff",
    "--glow": (a.glow ?? 80) / 100,
    "--background-blur": `${a.blur ?? 32}px`,
    "--accent": a.accent || "#258cff",
    "--wallpaper": a.backgroundImage ? `url("${a.backgroundImage}")` : "none",
  } as CSSProperties;
}

export async function readBackground(file: File): Promise<string> {
  if (!/image\/(png|jpeg|webp)/.test(file.type) || file.size > 8 * 1024 * 1024)
    throw Error("Escolha uma imagem PNG, JPG ou WebP de até 8 MB.");
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("Não foi possível ler a imagem."));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = url;
  await image.decode();
  const scale = Math.min(1, 2560 / image.width, 1600 / image.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const result = canvas.toDataURL("image/webp", 0.86);
  if (result.length > 4_000_000)
    throw Error("Esta imagem é muito detalhada. Escolha uma imagem menor.");
  return result;
}
