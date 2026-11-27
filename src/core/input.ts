export interface DriveInput {
  throttle: number; // -1..1
  steer: number; // -1..1 (left negative)
  brake: boolean;
  reset: boolean;
}

export class Input {
  private keys = new Set<string>();

  constructor(target: Window = window) {
    target.addEventListener("keydown", (e) => this.keys.add(e.code));
    target.addEventListener("keyup", (e) => this.keys.delete(e.code));
    target.addEventListener("blur", () => this.keys.clear());
  }

  private axis(pos: string[], neg: string[]): number {
    const p = pos.some((k) => this.keys.has(k)) ? 1 : 0;
    const n = neg.some((k) => this.keys.has(k)) ? 1 : 0;
    return p - n;
  }

  drive(): DriveInput {
    return {
      throttle: this.axis(["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]),
      steer: this.axis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]),
      brake: this.keys.has("Space"),
      reset: this.keys.has("KeyR"),
    };
  }
}
