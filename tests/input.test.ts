import { afterEach, describe, expect, it, vi } from "vitest";
import { Input } from "../src/core/input";

function setupInput() {
  const windowTarget = new EventTarget();
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, touched: false, value: 0 }));
  const gamepad = { connected: true, axes: [0, 0, 0, 0], buttons };
  let connected = true;

  vi.stubGlobal("window", windowTarget);
  vi.stubGlobal("document", new EventTarget());
  vi.stubGlobal("navigator", { getGamepads: () => (connected ? [gamepad] : []) });

  const input = new Input(new EventTarget() as HTMLElement);
  return {
    input,
    buttons,
    disconnect: () => {
      connected = false;
    },
    keyDown: (code: string) => {
      const event = new Event("keydown");
      Object.defineProperty(event, "code", { value: code });
      windowTarget.dispatchEvent(event);
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("gamepad input", () => {
  it("releases held buttons when the controller disconnects", () => {
    const { input, buttons, disconnect } = setupInput();
    buttons[0].pressed = true;

    input.endFrame();
    expect(input.down("Space")).toBe(true);

    disconnect();
    input.endFrame();

    expect(input.down("Space")).toBe(false);
    expect(input.drive().brake).toBe(false);
  });

  it("keeps a keyboard key held when the matching gamepad button is released", () => {
    const { input, buttons, keyDown } = setupInput();
    keyDown("Space");
    buttons[0].pressed = true;
    input.endFrame();

    buttons[0].pressed = false;
    input.endFrame();

    expect(input.down("Space")).toBe(true);
    expect(input.drive().brake).toBe(true);
  });

  it("maps right-stick click to the repair interaction", () => {
    const { input, buttons } = setupInput();
    buttons[11].pressed = true;

    input.endFrame();

    expect(input.hit("KeyG")).toBe(true);
    expect(input.down("KeyG")).toBe(true);
  });

  it("maps D-pad down to the driving camera toggle", () => {
    const { input, buttons } = setupInput();
    buttons[13].pressed = true;

    input.endFrame();

    expect(input.hit("KeyV")).toBe(true);
  });
});
