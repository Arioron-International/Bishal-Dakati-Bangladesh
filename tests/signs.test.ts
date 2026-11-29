import { describe, expect, it } from "vitest";
import { NameSigns } from "../src/world/city";

describe("per-tile name sign sheet", () => {
  it("gives a repeated name the same cell instead of drawing it again", () => {
    const s = new NameSigns();
    const a = s.add("Mirpur Road", "মিরপুর রোড", "street", true);
    expect(s.add("Mirpur Road", "মিরপুর রোড", "street", true)).toBe(a);
    expect(s.add("Mirpur Road", "মিরপুর রোড", "shop")).not.toBe(a); // same words, different kind of board
    expect(s.names.length).toBe(2);
  });

  it("puts a name mapped only in Bangla on the Bangla line", () => {
    const s = new NameSigns();
    const i = s.add("কলেজ গেট", "", "street", true);
    expect(s.names[i]).toEqual({ en: "", bn: "কলেজ গেট", kind: "street" });
    expect(s.add("Dhanmondi", "", "street", true)).toBe(1);
    expect(s.names[1]).toEqual({ en: "Dhanmondi", bn: "", kind: "street" });
  });

  it("keeps reserved cells for official names when shops fill the sheet", () => {
    const s = new NameSigns();
    s.reserved = 4;
    let shops = 0;
    for (let k = 0; k < 100; k++) if (s.add(`Shop ${k}`, "", "shop") >= 0) shops++;
    expect(shops).toBe(NameSigns.MAX - 4);
    for (let k = 0; k < 4; k++) expect(s.add(`Hospital ${k}`, "", "building", true)).toBeGreaterThanOrEqual(0);
    expect(s.add("One too many", "", "building", true)).toBe(-1);
  });
});
