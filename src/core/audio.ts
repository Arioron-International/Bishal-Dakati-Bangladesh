import { isPedal, type VehicleKind } from "../physics/vehicle";

/** All sound is synthesized with WebAudio: no audio files to ship. */
export class Audio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private musicBus!: GainNode;
  private engineOsc: OscillatorNode[] = [];
  private engineGain!: GainNode;
  private engineFilter!: BiquadFilterNode;
  private engineLfo!: OscillatorNode;
  private engineLfoGain!: GainNode;
  private ambGain!: GainNode;
  private rainGain!: GainNode;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain!: GainNode;
  private noiseBuf!: AudioBuffer;
  private musicTimer = 0;
  private musicOn = false;
  private musicStep = 0;
  private nextNote = 0;
  private hornCooldown = 0;
  private ambientT = 0;
  volume = 0.8;
  musicVolume = 0.6;

  /** Must be called from a user gesture. */
  start(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.sfx.connect(this.master);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicVolume * 0.5;
    this.musicBus.connect(this.master);

    // noise buffer
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b = (b + 0.02 * w) / 1.02; // brown-ish
      d[i] = b * 3.5 + w * 0.05;
    }

    // engine: two detuned saws -> lowpass, amplitude-modulated for two-stroke CNG putter
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 600;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    const amp = ctx.createGain();
    amp.gain.value = 0.6;
    this.engineLfo = ctx.createOscillator();
    this.engineLfo.frequency.value = 18;
    this.engineLfoGain = ctx.createGain();
    this.engineLfoGain.gain.value = 0.0;
    this.engineLfo.connect(this.engineLfoGain).connect(amp.gain);
    this.engineLfo.start();
    for (const det of [0, 7]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = 40;
      o.detune.value = det;
      o.connect(this.engineFilter);
      o.start();
      this.engineOsc.push(o);
    }
    this.engineFilter.connect(amp).connect(this.engineGain).connect(this.sfx);

    // city ambience bed and rain
    this.ambGain = this.loopNoise(300, "lowpass", 0.0);
    this.rainGain = this.loopNoise(2500, "highpass", 0.0);

    this.sirenGain = ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenGain.connect(this.sfx);
  }

  private loopNoise(freq: number, type: BiquadFilterType, gain: number): GainNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(this.sfx);
    src.start();
    return g;
  }

  setVolumes(volume: number, music: number): void {
    this.volume = volume;
    this.musicVolume = music;
    if (!this.ctx) return;
    this.master.gain.value = volume;
    this.musicBus.gain.value = music * 0.5;
  }

  get ready(): boolean {
    return !!this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, bus: AudioNode = this.sfx, slideTo?: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, freq: number, vol: number, type: BiquadFilterType = "lowpass", when = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sfx);
    s.start(t, Math.random());
    s.stop(t + dur);
  }

  /** Horn by vehicle type. `dist` attenuates for far-away traffic. */
  horn(kind: VehicleKind, dist = 0, long = false): void {
    if (!this.ctx) return;
    const vol = Math.max(0, 0.22 * (1 - dist / 120));
    if (vol < 0.01) return;
    const dur = long ? 0.7 : 0.22;
    switch (kind) {
      case "rickshaw":
      case "rickshaw_van":
        for (let i = 0; i < 3; i++) {
          this.tone(2350, 0.18, "sine", vol * 0.7, i * 0.09);
          this.tone(3120, 0.12, "sine", vol * 0.4, i * 0.09);
        }
        break;
      case "cng":
        this.tone(880, dur * 0.6, "square", vol * 0.5);
        this.tone(1180, dur * 0.6, "square", vol * 0.4);
        this.tone(880, dur * 0.6, "square", vol * 0.5, dur * 0.8);
        break;
      case "motorbike":
        // a thin, insistent beep-beep
        this.tone(1560, 0.1, "square", vol * 0.35);
        this.tone(1560, 0.1, "square", vol * 0.35, 0.14);
        break;
      case "easy_bike":
        // a cheap electric pip
        this.tone(2050, 0.08, "square", vol * 0.3);
        this.tone(2050, 0.08, "square", vol * 0.3, 0.12);
        this.tone(2050, 0.08, "square", vol * 0.3, 0.24);
        break;
      case "bus":
      case "truck":
        // musical "pressure horn" so beloved on Dhaka highways
        [392, 494, 587, 494].forEach((f, i) => this.tone(f, 0.22, "sawtooth", vol * 0.35, i * 0.2));
        break;
      default:
        this.tone(420, dur, "square", vol * 0.45);
        this.tone(525, dur, "square", vol * 0.35);
    }
  }

  /** Random distant honks keep the city alive. */
  private ambientHonks(dt: number, density: number): void {
    this.ambientT -= dt;
    if (this.ambientT > 0) return;
    this.ambientT = 0.4 + Math.random() * (2.5 / Math.max(0.2, density));
    const kinds: VehicleKind[] = ["sedan", "cng", "cng", "rickshaw", "motorbike", "easy_bike", "bus", "microbus"];
    this.horn(kinds[(Math.random() * kinds.length) | 0], 40 + Math.random() * 70, Math.random() < 0.2);
  }

  crash(power: number): void {
    const v = Math.min(0.6, 0.1 + power * 0.05);
    this.noise(0.4, 900, v);
    this.tone(70, 0.3, "sine", v, 0, this.sfx, 35);
    this.noise(0.25, 4000, v * 0.4, "highpass", 0.03); // glass/metal
  }

  thump(): void {
    this.noise(0.15, 200, 0.35);
    this.tone(55, 0.15, "sine", 0.35);
  }

  punch(): void {
    this.noise(0.12, 600, 0.4);
    this.tone(110, 0.1, "triangle", 0.3, 0, this.sfx, 60);
  }

  gunshot(dist: number): void {
    const v = Math.max(0.05, 0.5 * (1 - dist / 150));
    this.noise(0.25, 2500, v);
    this.tone(120, 0.15, "square", v * 0.5, 0, this.sfx, 40);
  }

  explosion(): void {
    this.noise(1.6, 400, 0.8);
    this.tone(45, 1.2, "sine", 0.7, 0, this.sfx, 25);
  }

  pickup(): void {
    [880, 1175, 1568].forEach((f, i) => this.tone(f, 0.15, "triangle", 0.2, i * 0.06));
  }

  ui(kind: "hover" | "select" | "back"): void {
    if (kind === "hover") this.tone(1400, 0.05, "sine", 0.05);
    else if (kind === "select") {
      this.tone(660, 0.08, "triangle", 0.12);
      this.tone(990, 0.12, "triangle", 0.1, 0.06);
    } else this.tone(500, 0.1, "triangle", 0.1, 0, this.sfx, 300);
  }

  /** Bhairav-flavoured "mission passed" jingle. */
  missionPassed(): void {
    const n = [261.6, 277.2, 329.6, 349.2, 392, 415.3, 493.9, 523.3];
    [0, 2, 4, 7, 4, 7].forEach((i, k) => this.tone(n[i] * 2, k === 5 ? 0.9 : 0.18, "triangle", 0.18, k * 0.13));
    this.tone(65.4, 1.4, "sine", 0.25);
  }

  sting(kind: "wasted" | "busted" | "fail"): void {
    const base = kind === "busted" ? 196 : 146.8;
    [0, -2, -4, -7].forEach((s, i) => this.tone(base * Math.pow(2, s / 12), 0.45, "sawtooth", 0.12, i * 0.35));
    this.tone(55, 2, "sine", 0.3);
  }

  phone(): void {
    for (let i = 0; i < 2; i++) {
      this.tone(1300, 0.12, "sine", 0.1, i * 0.25);
      this.tone(1700, 0.12, "sine", 0.08, i * 0.25 + 0.12);
    }
  }

  /** Per-frame continuous sounds. */
  update(
    dt: number,
    p: { engine: VehicleKind | null; rpm: number; throttle: number; rain: number; siren: number; traffic: number; inMenu: boolean },
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    this.hornCooldown -= dt;

    // engine
    const on = p.engine && !isPedal(p.engine);
    // a single-cylinder bike putters like a CNG, only higher and revvier; a battery hub motor doesn't rumble
    // at all, it whines: higher, rising with speed, and quieter
    const putter = p.engine === "cng" || p.engine === "motorbike";
    const electric = p.engine === "easy_bike";
    const base = p.engine === "cng" ? 55 : p.engine === "motorbike" ? 70 : electric ? 140 : p.engine === "bus" || p.engine === "truck" ? 32 : 45;
    const f = base + p.rpm * (p.engine === "cng" ? 70 : p.engine === "motorbike" ? 150 : electric ? 320 : 110);
    for (const o of this.engineOsc) o.frequency.setTargetAtTime(f, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + p.rpm * 1200 + p.throttle * 600, now, 0.1);
    this.engineGain.gain.setTargetAtTime(on ? (0.06 + p.throttle * 0.06 + p.rpm * 0.04) * (electric ? 0.35 : 1) : 0, now, 0.1);
    this.engineLfo.frequency.setTargetAtTime(putter ? (p.engine === "motorbike" ? 18 + p.rpm * 45 : 14 + p.rpm * 30) : 0.1, now, 0.1);
    this.engineLfoGain.gain.setTargetAtTime(putter ? (p.engine === "motorbike" ? 0.35 : 0.5) : 0, now, 0.1);

    // ambience
    this.ambGain.gain.setTargetAtTime(p.inMenu ? 0.05 : 0.12 * p.traffic, now, 0.5);
    this.rainGain.gain.setTargetAtTime(p.rain * 0.18, now, 0.5);
    if (!p.inMenu) this.ambientHonks(dt, p.traffic);

    // siren (Bangladesh police wail)
    if (p.siren > 0.01) {
      if (!this.sirenOsc) {
        this.sirenOsc = ctx.createOscillator();
        this.sirenOsc.type = "sawtooth";
        const f2 = ctx.createBiquadFilter();
        f2.type = "lowpass";
        f2.frequency.value = 2000;
        this.sirenOsc.connect(f2).connect(this.sirenGain);
        this.sirenOsc.start();
      }
      const ph = (now % 3) / 3;
      this.sirenOsc.frequency.setTargetAtTime(650 + Math.sin(ph * Math.PI * 2) * 350, now, 0.05);
      this.sirenGain.gain.setTargetAtTime(p.siren * 0.06, now, 0.2);
    } else if (this.sirenOsc) {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.2);
    }

    this.updateMusic(dt);
  }

  playMusic(on: boolean): void {
    this.musicOn = on;
  }

  /** Generative menu theme: tanpura drone + tabla-ish groove + Bhairav melody. */
  private updateMusic(dt: number): void {
    const ctx = this.ctx!;
    this.musicTimer += dt;
    if (!this.musicOn) return;
    const bpm = 92;
    const step = 60 / bpm / 2;
    if (this.nextNote < ctx.currentTime) this.nextNote = ctx.currentTime + 0.05;
    while (this.nextNote < ctx.currentTime + 0.2) {
      const s = this.musicStep % 32;
      const when = this.nextNote - ctx.currentTime;
      const sa = 130.8; // C3
      // tanpura: Pa Sa Sa Sa (low) every bar
      if (s % 8 === 0) {
        const tan = [sa * 0.75, sa, sa, sa * 0.5][(s / 8) % 4];
        this.tone(tan, 2.2, "sawtooth", 0.035, when, this.musicBus);
        this.tone(tan * 2, 2.2, "sine", 0.03, when, this.musicBus);
      }
      // tabla: dha (bass) and na (high)
      const pattern = "D.N.DDN.D.N.TNN.";
      const hit = pattern[s % 16];
      if (hit === "D") this.tone(90, 0.3, "sine", 0.22, when, this.musicBus, 60);
      if (hit === "N" || hit === "T") this.tone(hit === "T" ? 900 : 620, 0.12, "triangle", 0.08, when, this.musicBus, hit === "T" ? 700 : 560);
      // melody in Bhairav (Sa re Ga ma Pa dha Ni)
      const scale = [1, 16 / 15, 5 / 4, 4 / 3, 3 / 2, 8 / 5, 15 / 8, 2];
      const phrase = [0, -1, 2, -1, 3, 4, -1, 5, 4, -1, 3, 2, 1, -1, 0, -1, 4, -1, 5, 6, 7, -1, 6, 5, 4, -1, 3, 2, 1, 2, 0, -1];
      const n = phrase[s];
      if (n >= 0) this.tone(sa * 2 * scale[n], step * 1.8, "triangle", 0.06, when, this.musicBus);
      this.nextNote += step;
      this.musicStep++;
    }
  }
}
