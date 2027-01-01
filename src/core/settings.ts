import type { Quality } from "../world/city";
import type { VehicleKind } from "../physics/vehicle";

export interface Settings {
  quality: Quality;
  volume: number; // 0..1
  music: number; // 0..1
  sensitivity: number; // 0.2..3
  invertY: boolean;
  profanityFilter: boolean;
  subtitles: "both" | "bn" | "en";
  traffic: number; // 0.3..1.6
  showFps: boolean;
}

export interface SaveData {
  money: number;
  done: string[];
  who: "mushfiq" | "meherin";
  hours: number;
}

export interface FreeRoamSaveData {
  money: number;
  who: "mushfiq" | "meherin";
  hours: number;
  x: number;
  z: number;
  yaw: number;
  streetRaceWins: number;
  streetRaceBestSeconds: number | null;
  vehicle: { kind: VehicleKind; health: number; nitro: number } | null;
}

type StoredFreeRoamSaveData = Omit<FreeRoamSaveData, "streetRaceWins" | "streetRaceBestSeconds" | "vehicle">
  & Partial<Pick<FreeRoamSaveData, "streetRaceWins" | "streetRaceBestSeconds" | "vehicle">>;

const VEHICLE_KINDS: readonly VehicleKind[] = ["sedan", "cng", "rickshaw", "rickshaw_van", "bus", "microbus", "truck", "police", "motorbike", "easy_bike"];

const SKEY = "bd-settings";
const GKEY = "bd-save";
const FKEY = "bd-free-save";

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

const QUALITIES: readonly Quality[] = ["low", "medium", "high", "ultra"];
const SUBTITLE_MODES: readonly Settings["subtitles"][] = ["both", "bn", "en"];

export function loadSettings(): Settings {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(SKEY) ?? "{}");
    if (!isRecord(stored)) return { ...DEFAULT_SETTINGS };
    return {
      quality: oneOf(stored.quality, QUALITIES, DEFAULT_SETTINGS.quality),
      volume: boundedNumber(stored.volume, 0, 1, DEFAULT_SETTINGS.volume),
      music: boundedNumber(stored.music, 0, 1, DEFAULT_SETTINGS.music),
      sensitivity: boundedNumber(stored.sensitivity, 0.2, 3, DEFAULT_SETTINGS.sensitivity),
      invertY: booleanValue(stored.invertY, DEFAULT_SETTINGS.invertY),
      profanityFilter: booleanValue(stored.profanityFilter, DEFAULT_SETTINGS.profanityFilter),
      subtitles: oneOf(stored.subtitles, SUBTITLE_MODES, DEFAULT_SETTINGS.subtitles),
      traffic: boundedNumber(stored.traffic, 0.3, 1.6, DEFAULT_SETTINGS.traffic),
      showFps: booleanValue(stored.showFps, DEFAULT_SETTINGS.showFps),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.find((option) => option === value) ?? fallback;
}

function boundedNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function booleanValue(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function saveSettings(s: Settings): void {
  localStorage.setItem(SKEY, JSON.stringify(s));
}

export function loadGame(): SaveData | null {
  try {
    const raw = localStorage.getItem(GKEY);
    if (!raw) return null;
    const saved: unknown = JSON.parse(raw);
    return isSaveData(saved) ? saved : null;
  } catch {
    return null;
  }
}

function isSaveData(value: unknown): value is SaveData {
  return isRecord(value)
    && typeof value.money === "number"
    && Number.isFinite(value.money)
    && value.money >= 0
    && Array.isArray(value.done)
    && value.done.every((id: unknown) => typeof id === "string")
    && (value.who === "mushfiq" || value.who === "meherin")
    && typeof value.hours === "number"
    && Number.isFinite(value.hours)
    && value.hours >= 0
    && value.hours < 24;
}

export function saveGame(d: SaveData): void {
  localStorage.setItem(GKEY, JSON.stringify(d));
}

export function clearGame(): void {
  localStorage.removeItem(GKEY);
}

export function loadFreeRoam(): FreeRoamSaveData | null {
  try {
    const raw = localStorage.getItem(FKEY);
    if (!raw) return null;
    const saved: unknown = JSON.parse(raw);
    if (!isStoredFreeRoamSaveData(saved)) return null;
    return {
      money: saved.money,
      who: saved.who,
      hours: saved.hours,
      x: saved.x,
      z: saved.z,
      yaw: saved.yaw,
      streetRaceWins: nonnegativeInteger(saved.streetRaceWins),
      streetRaceBestSeconds: positiveFiniteNumber(saved.streetRaceBestSeconds),
      vehicle: parseSavedVehicle(saved.vehicle),
    };
  } catch {
    return null;
  }
}

function isStoredFreeRoamSaveData(value: unknown): value is StoredFreeRoamSaveData {
  return isRecord(value)
    && typeof value.money === "number"
    && Number.isFinite(value.money)
    && value.money >= 0
    && (value.who === "mushfiq" || value.who === "meherin")
    && typeof value.hours === "number"
    && Number.isFinite(value.hours)
    && value.hours >= 0
    && value.hours < 24
    && typeof value.x === "number"
    && Number.isFinite(value.x)
    && Math.abs(value.x) <= 10000
    && typeof value.z === "number"
    && Number.isFinite(value.z)
    && Math.abs(value.z) <= 10000
    && typeof value.yaw === "number"
    && Number.isFinite(value.yaw);
}

function nonnegativeInteger(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function positiveFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function parseSavedVehicle(value: unknown): FreeRoamSaveData["vehicle"] {
  if (!isRecord(value) || !isVehicleKind(value.kind) ||
    typeof value.health !== "number" || !Number.isFinite(value.health) ||
    value.health <= 0 || value.health > 1000) return null;
  const nitro = typeof value.nitro === "number" && Number.isFinite(value.nitro)
    ? Math.min(100, Math.max(0, value.nitro))
    : 100;
  return { kind: value.kind, health: value.health, nitro };
}

function isVehicleKind(value: unknown): value is VehicleKind {
  return typeof value === "string" && VEHICLE_KINDS.some((kind) => kind === value);
}

export function saveFreeRoam(d: FreeRoamSaveData): void {
  localStorage.setItem(FKEY, JSON.stringify(d));
}

export function clearFreeRoam(): void {
  localStorage.removeItem(FKEY);
}
