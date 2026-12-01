export interface DriveInput {
  throttle: number; // -1..1
  steer: number; // -1..1 (left negative)
  brake: boolean;
  reset: boolean;
  boost?: boolean;
}

/** Keyboard + mouse (pointer lock) + gamepad. `hit()` is true only on the frame a key went down. */
export class Input {
  private keys = new Set<string>();
  private padKeys = new Set<string>();
  private pressed = new Set<string>();
  private mdx = 0;
  private mdy = 0;
  mouseDown = false;
  private mouseClicked = false;
  private padPrev: boolean[] = [];
  locked = false;

  constructor(private readonly canvas: HTMLElement) {
    window.addEventListener("keydown", (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (["Tab", "Space", "ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.padKeys.clear();
    });
    window.addEventListener("mousemove", (e) => {
      if (!this.locked) return;
      this.mdx += e.movementX;
      this.mdy += e.movementY;
    });
    canvas.addEventListener("mousedown", (e) => {
      if (e.button === 0) {
        this.mouseDown = true;
        this.mouseClicked = true;
      }
    });
    window.addEventListener("mouseup", () => (this.mouseDown = false));
    document.addEventListener("pointerlockchange", () => (this.locked = document.pointerLockElement === canvas));
  }

  lock(): void {
    if (!this.locked) this.canvas.requestPointerLock?.()?.catch?.(() => {});
  }

  unlock(): void {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  down(code: string): boolean {
    return this.keys.has(code) || this.padKeys.has(code);
  }

  hit(code: string): boolean {
    return this.pressed.has(code);
  }

  clicked(): boolean {
    return this.mouseClicked;
  }

  /** Call once per rendered frame after the game has read input. */
  endFrame(): void {
    this.pressed.clear();
    this.mouseClicked = false;
    this.mdx = this.mdy = 0;
    this.pollPad();
  }

  mouse(): { dx: number; dy: number } {
    const pad = this.pad();
    const rx = pad ? dead(pad.axes[2] ?? 0) * 14 : 0;
    const ry = pad ? dead(pad.axes[3] ?? 0) * 10 : 0;
    return { dx: this.mdx + rx, dy: this.mdy + ry };
  }

  private pad(): Gamepad | null {
    const pads = navigator.getGamepads?.() ?? [];
    for (const p of pads) if (p && p.connected) return p;
    return null;
  }

  private pollPad(): void {
    const p = this.pad();
    if (!p) {
      this.padKeys.clear();
      this.padPrev = [];
      return;
    }
    const map: [number, string][] = [[0, "Space"], [3, "KeyF"], [2, "MouseL"], [9, "Escape"], [1, "KeyR"], [4, "KeyH"], [5, "Tab"], [8, "KeyM"], [11, "KeyG"], [13, "KeyV"]];
    for (const [i, code] of map) {
      const now = !!p.buttons[i]?.pressed;
      if (now && !this.padPrev[i]) this.pressed.add(code);
      if (now) this.padKeys.add(code);
      else this.padKeys.delete(code);
      this.padPrev[i] = now;
    }
    if (this.pressed.has("MouseL")) this.mouseClicked = true;
  }

  private axis(pos: string[], neg: string[]): number {
    const p = pos.some((k) => this.down(k)) ? 1 : 0;
    const n = neg.some((k) => this.down(k)) ? 1 : 0;
    return p - n;
  }

  drive(): DriveInput {
    const pad = this.pad();
    let throttle = this.axis(["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]);
    let steer = this.axis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]);
    if (pad) {
      const rt = pad.buttons[7]?.value ?? 0, lt = pad.buttons[6]?.value ?? 0;
      if (Math.abs(rt - lt) > 0.05) throttle = rt - lt;
      const sx = dead(pad.axes[0] ?? 0);
      if (sx) steer = sx;
    }
    return { throttle, steer, brake: this.down("Space"), reset: this.hit("KeyR") };
  }

  /** On-foot movement axes: x right, y forward. */
  move(): { x: number; y: number } {
    let x = this.axis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]);
    let y = this.axis(["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]);
    const pad = this.pad();
    if (pad) {
      const ax = dead(pad.axes[0] ?? 0), ay = dead(pad.axes[1] ?? 0);
      if (ax || ay) {
        x = ax;
        y = -ay;
      }
    }
    return { x, y };
  }

  sprint(): boolean {
    return this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || !!this.pad()?.buttons[10]?.pressed;
  }
}

function dead(v: number): number {
  return Math.abs(v) < 0.18 ? 0 : v;
}
