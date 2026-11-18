/** Settings sections that other parts of the app may open directly. */
export type SettingsSection = "updates" | "privacy";
export const OPEN_SETTINGS = "deck:open-settings";
/** Opens Settings at a section (handled by App). */
export function openSettings(section: SettingsSection) {
  window.dispatchEvent(new CustomEvent(OPEN_SETTINGS, { detail: section }));
}
