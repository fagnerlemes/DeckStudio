import type { UpdateStatus } from "./api";
import { APP_VERSION } from "./version";

export const UPDATE_STATUS_EVENT = "deck-update-status";
const KEY = "deck-studio-update-check";
type Cache = {
  currentVersion: string;
  checkedDay: string;
  available: string | null;
};
type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

export function localDay(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function newerVersion(
  value: unknown,
  current = APP_VERSION,
): value is string {
  if (typeof value !== "string" || !/^\d+\.\d+\.\d+$/.test(value)) return false;
  const next = value.split(".").map(Number),
    installed = current.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if (next[i] !== installed[i]) return next[i] > installed[i];
  }
  return false;
}
function read(storage: Storage): Cache | null {
  try {
    const cache: Cache = JSON.parse(storage.getItem(KEY) || "null");
    return cache?.currentVersion === APP_VERSION &&
      typeof cache.checkedDay === "string"
      ? {
          ...cache,
          available: newerVersion(cache.available) ? cache.available : null,
        }
      : null;
  } catch {
    return null;
  }
}
export function cachedUpdate(storage: Storage): string | null {
  return read(storage)?.available ?? null;
}
export function rememberUpdate(
  status: UpdateStatus,
  storage: Storage,
  date = new Date(),
): void {
  // A failed/offline request must not count as a successful daily check.
  if (!["available", "current"].includes(status.phase)) return;
  try {
    storage.setItem(
      KEY,
      JSON.stringify({
        currentVersion: APP_VERSION,
        checkedDay: localDay(date),
        available:
          status.phase === "available" && newerVersion(status.version)
            ? status.version
            : null,
      } satisfies Cache),
    );
  } catch {
    /* Storage unavailable: still allow checking and using updates. */
  }
}

// One attempt per app execution/day, including React StrictMode remounts.
// Successful checks persist across app restarts; failures can retry next launch.
export function createDailyUpdateCheck() {
  let attemptedDay = "";
  let pending: Promise<void> | null = null;
  return (
    check: () => Promise<UpdateStatus>,
    storage: Storage,
    date = new Date(),
  ): Promise<void> => {
    const day = localDay(date);
    if (pending) return pending;
    if (attemptedDay === day || read(storage)?.checkedDay === day)
      return Promise.resolve();
    attemptedDay = day;
    pending = check()
      .then((status) => rememberUpdate(status, storage, date))
      .catch(() => {})
      .finally(() => {
        pending = null;
      });
    return pending;
  };
}
export const checkDailyUpdate = createDailyUpdateCheck();

export function announceUpdate(status: UpdateStatus): UpdateStatus {
  window.dispatchEvent(
    new CustomEvent<UpdateStatus>(UPDATE_STATUS_EVENT, { detail: status }),
  );
  return status;
}
