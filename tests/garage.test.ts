import { describe, expect, it } from "vitest";
import { GARAGE_RADIUS, GARAGE_REPAIR_COST, garageRepairStatus, type GarageRepairInput } from "../src/game/garage";

const candidate: GarageRepairInput = {
  vehicle: { x: 0, z: 0 },
  garage: { x: 0, z: 0 },
  speedKmh: 0,
  health: 500,
  money: GARAGE_REPAIR_COST,
  destroyed: false,
};

describe("garage repairs", () => {
  it("only allows a stopped, damaged, working vehicle in range with enough cash", () => {
    expect(garageRepairStatus(candidate)).toBe("ready");
    expect(garageRepairStatus({ ...candidate, vehicle: { x: GARAGE_RADIUS + 0.1, z: 0 } })).toBe("outside");
    expect(garageRepairStatus({ ...candidate, speedKmh: 3 })).toBe("moving");
    expect(garageRepairStatus({ ...candidate, destroyed: true })).toBe("destroyed");
    expect(garageRepairStatus({ ...candidate, health: 0 })).toBe("destroyed");
    expect(garageRepairStatus({ ...candidate, health: 1000 })).toBe("healthy");
    expect(garageRepairStatus({ ...candidate, health: 1000, speedKmh: 20 })).toBe("healthy");
    expect(garageRepairStatus({ ...candidate, money: GARAGE_REPAIR_COST - 1 })).toBe("insufficient-funds");
  });
});
