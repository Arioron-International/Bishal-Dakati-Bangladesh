import "./ui/ui.css";
import { ageGate } from "./ui/agegate";
import { Game } from "./game/game";

async function boot(): Promise<void> {
  await ageGate();
  await Game.start();
}

void boot();
