import { afterEach, describe, expect, it, vi } from "vitest";
import { loadGame, type SaveData } from "../src/core/settings";

describe("saved game", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("loads a complete valid save", () => {
    const saved: SaveData = { money: 1250, done: ["running_late"], who: "meherin", hours: 18.5 };
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(saved) });

    expect(loadGame()).toEqual(saved);
  });

  it("rejects malformed or partial saves so the game can start fresh", () => {
    const invalid = [
      "{",
      "null",
      "[]",
      JSON.stringify({ money: 500 }),
      JSON.stringify({ money: -1, done: [], who: "mushfiq", hours: 8 }),
      JSON.stringify({ money: 500, done: ["running_late", 3], who: "mushfiq", hours: 8 }),
      JSON.stringify({ money: 500, done: [], who: "unknown", hours: 8 }),
      JSON.stringify({ money: 500, done: [], who: "mushfiq", hours: 24 }),
    ];

    for (const saved of invalid) {
      vi.stubGlobal("localStorage", { getItem: () => saved });
      expect(loadGame()).toBeNull();
    }
  });
});
