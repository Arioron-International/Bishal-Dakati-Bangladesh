import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, loadFreeRoam, loadSettings, saveFreeRoam } from "../src/core/settings";

describe("saved settings", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps valid values and repairs invalid or out-of-range values", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => JSON.stringify({
        quality: "ultra",
        volume: 2,
        music: 0.25,
        sensitivity: 0.1,
        invertY: "yes",
        profanityFilter: true,
        subtitles: "invalid",
        traffic: 0,
        showFps: false,
        extra: "ignored",
      }),
    });

    expect(loadSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      quality: "ultra",
      volume: 1,
      music: 0.25,
      sensitivity: 0.2,
      profanityFilter: true,
      traffic: 0.3,
      showFps: false,
    });
  });

  describe("saved Free Roam", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("round-trips an independent Free Roam profile", () => {
      const storage = new Map<string, string>();
      vi.stubGlobal("localStorage", {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      });
      const save = { money: 12500, who: "meherin" as const, hours: 16.25, x: 120, z: -45, yaw: 2.1 };
      const storySave = JSON.stringify({ money: 500, done: [], who: "mushfiq", hours: 8.5 });
      storage.set("bd-save", storySave);

      saveFreeRoam(save);

      expect(loadFreeRoam()).toEqual(save);
      expect(storage.get("bd-save")).toBe(storySave);
    });

    it("rejects malformed or out-of-range player coordinates", () => {
      for (const saved of ["{", "null", JSON.stringify({
        money: 100, who: "mushfiq", hours: 8, x: 10001, z: 0, yaw: 0,
      })]) {
        vi.stubGlobal("localStorage", { getItem: () => saved });
        expect(loadFreeRoam()).toBeNull();
      }
    });
  });

  it("falls back to defaults for malformed JSON and non-object data", () => {
    for (const saved of ["{", "null", "[]", '"high"']) {
      vi.stubGlobal("localStorage", { getItem: () => saved });
      expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    }
  });
});
