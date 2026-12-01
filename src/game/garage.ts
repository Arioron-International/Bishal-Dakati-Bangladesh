export const GARAGE_RADIUS = 10;
export const GARAGE_REPAIR_COST = 500;
export const GARAGE_REPAIR_SPEED = 3;

export interface GarageRepairInput {
  vehicle: { x: number; z: number };
  garage: { x: number; z: number };
  speedKmh: number;
  health: number;
  money: number;
  destroyed: boolean;
}

export type GarageRepairStatus = "outside" | "moving" | "destroyed" | "healthy" | "insufficient-funds" | "ready";

export function garageRepairStatus(input: GarageRepairInput): GarageRepairStatus {
  if (Math.hypot(input.vehicle.x - input.garage.x, input.vehicle.z - input.garage.z) > GARAGE_RADIUS) return "outside";
  if (input.destroyed || input.health <= 0) return "destroyed";
  if (input.health >= 1000) return "healthy";
  if (input.speedKmh >= GARAGE_REPAIR_SPEED) return "moving";
  if (input.money < GARAGE_REPAIR_COST) return "insufficient-funds";
  return "ready";
}
