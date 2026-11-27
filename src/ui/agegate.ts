import "./hud.css";

const KEY = "bd-age-ok";

/** Resolves once the player confirms they are 18+. Remembered in localStorage. */
export function ageGate(): Promise<void> {
  if (localStorage.getItem(KEY) === "1") return Promise.resolve();

  return new Promise((resolve) => {
    const gate = document.createElement("div");
    gate.id = "age-gate";
    gate.innerHTML = `
      <div class="card">
        <h1>BISHAL DAKATI</h1>
        <h2>BANGLADESH</h2>
        <div class="badge">18+</div>
        <p>
          This game is for adults only. It contains strong violence, strong language
          (including Bangla profanity), drug and alcohol references, and mature themes.
          All characters, brands, parties and events are fictional.
        </p>
        <button class="primary" id="age-yes">I AM 18 OR OLDER</button>
        <button id="age-no">LEAVE</button>
      </div>`;
    document.body.appendChild(gate);

    gate.querySelector("#age-yes")!.addEventListener("click", () => {
      localStorage.setItem(KEY, "1");
      gate.remove();
      resolve();
    });
    gate.querySelector("#age-no")!.addEventListener("click", () => {
      gate.querySelector(".card")!.innerHTML =
        "<h1>SEE YOU LATER</h1><p>You must be 18 or older to play.</p>";
    });
  });
}
