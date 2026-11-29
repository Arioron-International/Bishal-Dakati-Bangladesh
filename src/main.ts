import "./ui/ui.css";
import { ageGate } from "./ui/agegate";

async function boot(): Promise<void> {
  await ageGate();
  const { Game } = await import("./game/game");
  await Game.start();
}

void boot().catch((error: unknown) => {
  console.error("[startup] Failed to load the game", error);
  const screen = document.createElement("div");
  screen.id = "startup-error";
  screen.setAttribute("role", "alert");
  const message = document.createElement("div");
  const title = document.createElement("h1");
  title.textContent = "The game could not start";
  const detail = document.createElement("p");
  detail.textContent = "Check your connection and reload the page to try again.";
  message.append(title, detail);
  screen.append(message);
  document.body.append(screen);
});
