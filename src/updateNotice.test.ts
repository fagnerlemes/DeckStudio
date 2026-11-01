import { describe, expect, it, vi } from "vitest";
import {
  cachedUpdate,
  createDailyUpdateCheck,
  localDay,
  newerVersion,
} from "./updateNotice";
import { APP_VERSION } from "./version";
import type { UpdateStatus } from "./api";

const available: UpdateStatus = {
  phase: "available",
  currentVersion: APP_VERSION,
  version: "9.0.0",
  notes: "",
  downloadedBytes: 0,
  totalBytes: null,
  error: "",
  canInstall: false,
};
const today = new Date(2026, 10, 1, 8),
  tomorrow = new Date(2026, 10, 2, 8);
function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => {
      values.set(k, v);
    },
  };
}
describe("daily update notice", () => {
  it("checks once across restarts, keeps notice, and checks again next local day", async () => {
    const saved = storage(),
      check = vi.fn(async () => available);
    await createDailyUpdateCheck()(check, saved, today);
    await createDailyUpdateCheck()(check, saved, today);
    expect(check).toHaveBeenCalledTimes(1);
    expect(cachedUpdate(saved)).toBe("9.0.0");
    check.mockResolvedValue({ ...available, phase: "current", version: null });
    await createDailyUpdateCheck()(check, saved, tomorrow);
    expect(check).toHaveBeenCalledTimes(2);
    expect(cachedUpdate(saved)).toBeNull();
  });
  it("shares concurrent startup calls and never triggers a download", async () => {
    const saved = storage(),
      run = createDailyUpdateCheck();
    let resolve!: (s: UpdateStatus) => void;
    const check = vi.fn(
      () =>
        new Promise<UpdateStatus>((r) => {
          resolve = r;
        }),
    );
    const first = run(check, saved, today),
      second = run(check, saved, today);
    expect(check).toHaveBeenCalledTimes(1);
    resolve(available);
    await Promise.all([first, second]);
    expect(cachedUpdate(saved)).toBe("9.0.0");
  });
  it("offline startup stays silent and retries on a later app launch", async () => {
    const saved = storage(),
      run = createDailyUpdateCheck(),
      check = vi.fn(async (): Promise<UpdateStatus> => {
        throw Error("offline");
      });
    await run(check, saved, today);
    await run(check, saved, today);
    expect(check).toHaveBeenCalledTimes(1);
    expect(cachedUpdate(saved)).toBeNull();
    await createDailyUpdateCheck()(check, saved, today);
    expect(check).toHaveBeenCalledTimes(2);
  });
  it("ignores obsolete cache after upgrading and handles corrupt storage", async () => {
    for (const value of [
      "broken",
      JSON.stringify({
        currentVersion: "1.0.0",
        checkedDay: localDay(today),
        available: "1.1.0",
      }),
    ]) {
      const saved = storage();
      saved.setItem("deck-studio-update-check", value);
      expect(cachedUpdate(saved)).toBeNull();
      const check = vi.fn(async () => available);
      await createDailyUpdateCheck()(check, saved, today);
      expect(check).toHaveBeenCalledTimes(1);
    }
  });
  it("uses local calendar dates and compares numeric stable versions", () => {
    expect(localDay(new Date(2026, 10, 1, 23, 59))).toBe("2026-11-01");
    expect(newerVersion("1.1.10", "1.1.3")).toBe(true);
    for (const v of [APP_VERSION, "0.9.0", "1.2.0-beta", "invalid", null])
      expect(newerVersion(v)).toBe(false);
  });
  it("a protected download is not stored as a completed network check", async () => {
    const saved = storage(),
      check = vi.fn(async () => ({ ...available, phase: "ready" }));
    await createDailyUpdateCheck()(check, saved, today);
    await createDailyUpdateCheck()(check, saved, today);
    expect(check).toHaveBeenCalledTimes(2);
  });
});
