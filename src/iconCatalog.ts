export const ICON_ORIGIN = "https://api.iconify.design";
export const BRAND_COLLECTIONS = [
  "logos",
  "devicon",
  "skill-icons",
  "vscode-icons",
];
export type IconSearchMode = "brands" | "all";
export const validIconId = (id: string) => /^[a-z0-9-]+:[a-z0-9-]+$/.test(id);

export function iconQuery(value: string) {
  const query = value.trim().slice(0, 80);
  // The service has no entry for the web edition; its brand is still WhatsApp.
  return /^(whatsapp[\s-]*web|web[\s-]*whatsapp)$/i.test(query)
    ? "whatsapp"
    : query;
}

export async function searchIconCatalog(
  value: string,
  mode: IconSearchMode,
  signal: AbortSignal,
) {
  const query = iconQuery(value);
  const params = new URLSearchParams({ query, limit: "64" });
  if (mode === "brands") params.set("prefixes", BRAND_COLLECTIONS.join(","));
  const response = await fetch(`${ICON_ORIGIN}/search?${params}`, { signal });
  if (!response.ok) throw Error("O catálogo não respondeu.");
  const data = await response.json();
  const needle = query.toLowerCase().replace(/\s+/g, "-");
  // Some collections call the monochrome glyph "-icon" and the colored app logo
  // by its base name. Prefer the verified colored variants for these searches.
  const preferred: Record<string, string> = {
    instagram: "skill-icons:instagram",
    gmail: "logos:google-gmail-2020",
    whatsapp: "logos:whatsapp-icon",
    youtube: "logos:youtube-icon",
  };
  const rank = (id: string) => {
    if (id === preferred[needle]) return -1;
    const [prefix, name] = id.split(":");
    const collection = BRAND_COLLECTIONS.indexOf(prefix);
    return (
      (collection < 0 ? 4 : collection) * 100 +
      (/wordmark/.test(name) ? 50 : 0) +
      (name === `${needle}-icon`
        ? 0
        : name === needle
          ? 5
          : name.endsWith("-icon")
            ? 10
            : 20)
    );
  };
  const icons = [
    ...new Set<string>(
      Array.isArray(data.icons)
        ? data.icons.filter(
            (id: unknown): id is string =>
              typeof id === "string" && validIconId(id),
          )
        : [],
    ),
  ]
    .filter(
      (id) =>
        mode !== "brands" ||
        (BRAND_COLLECTIONS.includes(id.split(":")[0]) &&
          !/(?:^|[-:])(monochrome|plain|outline|line)(?:-|$)/.test(id)),
    )
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 24);
  const sources: Record<string, string> = {};
  for (const [prefix, info] of Object.entries(data.collections || {})) {
    if (!info || typeof info !== "object") continue;
    const collection = info as {
      name?: string;
      author?: { name?: string };
      license?: { title?: string };
    };
    sources[prefix] = [
      collection.name,
      collection.author?.name,
      collection.license?.title,
    ]
      .filter((part) => typeof part === "string")
      .join(" · ")
      .slice(0, 700);
  }
  return { icons, sources, query };
}
