export function combinedWitnessChance(witnessCount: number, chancePerWitness: number): number {
  if (!Number.isFinite(witnessCount) || witnessCount <= 0 || !Number.isFinite(chancePerWitness)) return 0;
  const chance = Math.min(1, Math.max(0, chancePerWitness));
  return 1 - (1 - chance) ** Math.floor(witnessCount);
}
