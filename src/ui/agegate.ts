import "./ui.css";

const KEY = "bd-age-ok";

/** Resolves once the player confirms they are 18+. Remembered in localStorage. */
export function ageGate(): Promise<void> {
  if (localStorage.getItem(KEY) === "1") return Promise.resolve();

  return new Promise((resolve) => {
    const gate = document.createElement("div");
    gate.id = "age-gate";
    gate.innerHTML = `
      <div class="card">
        <h1 class="bn">বিশাল ডাকাতি</h1>
        <div>Bishal Dakati · Bangladesh</div>
        <div class="badge">১৮+</div>
        <p>
          This game is for adults only. It contains strong violence, strong language
          (including Bangla profanity), drug and alcohol references, and mature themes.
          All characters, brands, parties and events are fictional.
        </p>
        <button class="primary" id="age-yes">আমার বয়স ১৮+ · I am 18 or older</button>
        <button id="age-no">চলে যাই · Leave</button>
      </div>`;
    document.body.appendChild(gate);

    gate.querySelector("#age-yes")!.addEventListener("click", () => {
      localStorage.setItem(KEY, "1");
      gate.remove();
      resolve();
    });
    gate.querySelector("#age-no")!.addEventListener("click", () => {
      gate.querySelector(".card")!.innerHTML =
        "<h1 class='bn'>পরে দেখা হবে</h1><p>You must be 18 or older to play.</p>";
    });
  });
}
