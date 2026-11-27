/** Fixed-timestep loop: physics at a constant rate, rendering once per frame. */
export interface LoopCallbacks {
  step(dt: number): void;
  render(alpha: number): void;
}

export const FIXED_DT = 1 / 60;
const MAX_FRAME = 0.1; // avoid spiral of death after tab switches

/** Returns how many fixed steps to run and the remaining accumulator. */
export function advance(accumulator: number, frameTime: number): { steps: number; rest: number } {
  let acc = accumulator + Math.min(frameTime, MAX_FRAME);
  let steps = 0;
  while (acc >= FIXED_DT) {
    acc -= FIXED_DT;
    steps++;
  }
  return { steps, rest: acc };
}

export function startLoop(cb: LoopCallbacks): () => void {
  let last = performance.now();
  let acc = 0;
  let raf = 0;
  const frame = (now: number) => {
    const { steps, rest } = advance(acc, (now - last) / 1000);
    last = now;
    acc = rest;
    for (let i = 0; i < steps; i++) cb.step(FIXED_DT);
    cb.render(acc / FIXED_DT);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
