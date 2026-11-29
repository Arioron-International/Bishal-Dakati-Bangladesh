import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, loadSettings } from "../src/core/settings";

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

  it("falls back to defaults for malformed JSON and non-object data", () => {
    for (const saved of ["{", "null", "[]", '"high"']) {
      vi.stubGlobal("localStorage", { getItem: () => saved });
      expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    }
  });
});
