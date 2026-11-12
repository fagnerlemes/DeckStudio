import manifest from "../package.json";

export const APP_VERSION = manifest.version;
export const APP_VERSION_LABEL = APP_VERSION.includes("-")
  ? "1.1 · Prévia"
  : `v${APP_VERSION} · Revisão 2`;
