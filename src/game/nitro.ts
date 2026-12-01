export interface NitroUpdate {
  fuel: number;
  boosting: boolean;
}

export function updateNitro(
  fuel: number,
  dt: number,
  requested: boolean,
  throttle: number,
): NitroUpdate {
  const current = Number.isFinite(fuel) ? Math.min(100, Math.max(0, fuel)) : 0;
  const delta = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  const requesting = requested && throttle > 0;
  const boosting = requesting && current > 0;
  return {
    fuel: boosting ? Math.max(0, current - delta * 36)
      : requesting ? current
        : Math.min(100, current + delta * 12),
    boosting,
  };
}
