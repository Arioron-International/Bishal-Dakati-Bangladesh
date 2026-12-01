import { describe, expect, it } from "vitest";
import { cameraViewDirection } from "../src/game/camera";

describe("vehicle camera look direction", () => {
  it("looks along the vehicle heading by default", () => {
    const direction = cameraViewDirection(0, 0);
    expect(direction.x).toBeCloseTo(0);
    expect(direction.y).toBeCloseTo(0);
    expect(direction.z).toBeCloseTo(-1);
  });

  it("uses mouse look yaw and pitch offsets", () => {
    const direction = cameraViewDirection(Math.PI / 2, 0);
    expect(direction.x).toBeCloseTo(-1);
    expect(direction.y).toBe(0);
    expect(direction.z).toBeCloseTo(0);
  });
});
