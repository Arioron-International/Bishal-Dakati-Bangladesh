import type { Quality } from "../world/city";

export interface Settings {
  quality: Quality;
  volume: number; // 0..1
  music: number; // 0..1
  sensitivity: number; // 0.2..3
  invertY: boolean;
  profanityFilter: boolean;
  subtitles: "both" | "bn" | "en";
  traffic: number; // 0.4..1.6
  showFps: boolean;
}

export interface SaveData {
  money: number;
  done: string[];
  who: "mushfiq" | "meherin";
  hours: number;
}

const SKEY = "bd-settings";
const GKEY = "bd-save";

export const DEFAULT_SETTINGS: Settings = {
  quality: "high",
  volume: 0.8,
  music: 0.6,
  sensitivity: 1,
  invertY: false,
  profanityFilter: false,
  subtitles: "both",
  traffic: 1,
  showFps: false,
};

export function loadSettings(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(localStorage.getItem(SKEY) ?? "{}") as Partial<Settings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings): void {
  localStorage.setItem(SKEY, JSON.stringify(s));
}

export function loadGame(): SaveData | null {
  try {
    const raw = localStorage.getItem(GKEY);
    return raw ? (JSON.parse(raw) as SaveData) : null;
  } catch {
    return null;
  }
}

export function saveGame(d: SaveData): void {
  localStorage.setItem(GKEY, JSON.stringify(d));
}

export function clearGame(): void {
  localStorage.removeItem(GKEY);
}
