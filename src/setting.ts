import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const SETTING_ANCHORS = [
  "FOREST",
  "BEACH",
  "OPEN OCEAN",
  "DESERT",
  "MOUNTAIN",
  "CAVE",
  "SMALL TOWN",
  "CITY STREET",
  "ISLAND",
  "SNOWFIELD",
  "RIVERBANK",
  "FARM",
  "PASSENGER TRAIN",
  "AIRPORT",
  "SUBWAY STATION",
  "SPACESHIP IN OUTER SPACE",
  "MOON BASE",
] as const;

const SCI_FI_MECHANISMS = [
  "TIME DISTORTION",
  "PARALLEL REALITIES",
  "ALIEN CONTACT",
  "ADVANCED MACHINE INTELLIGENCE",
  "MEMORY TECHNOLOGY",
  "TELEPORTATION",
  "SYNTHETIC LIFE",
  "GRAVITY ENGINEERING",
  "SIMULATED REALITY",
  "POSTHUMAN TECHNOLOGY",
  "INTERSTELLAR COMMUNICATION",
  "QUANTUM ENTANGLEMENT",
] as const;

const RECENT_LIMIT = 5;
const STATE_PATH = join(homedir(), ".talkamort", "state.json");

type SettingState = {
  recent?: string[];
  recentSettings?: string[];
  recentMechanisms?: string[];
};

export type WorldSeed = {
  settingAnchor: string;
  mechanismAnchor: string;
};

export function nextWorldSeed(): WorldSeed {
  const state = readState();
  const recentSettings = state.recentSettings ?? state.recent ?? [];
  const recentMechanisms = state.recentMechanisms ?? [];
  const settingAnchor = chooseSetting(SETTING_ANCHORS, recentSettings);
  const mechanismAnchor = chooseSetting(SCI_FI_MECHANISMS, recentMechanisms);

  try {
    mkdirSync(dirname(STATE_PATH), { recursive: true });
    writeFileSync(
      STATE_PATH,
      JSON.stringify({
        recentSettings: [...recentSettings, settingAnchor].slice(-RECENT_LIMIT),
        recentMechanisms: [...recentMechanisms, mechanismAnchor].slice(-RECENT_LIMIT),
      }),
      "utf8",
    );
  } catch {
    // The game still works when its small anti-repeat history cannot be saved.
  }

  return { settingAnchor, mechanismAnchor };
}

export function chooseSetting(
  settings: readonly string[],
  recent: readonly string[],
  random: () => number = Math.random,
): string {
  if (settings.length === 0) throw new Error("at least one setting is required");

  const available = settings.filter((setting) => !recent.includes(setting));
  const pool = available.length > 0 ? available : settings;
  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[index];
}

function readState(): SettingState {
  try {
    const state = JSON.parse(readFileSync(STATE_PATH, "utf8")) as SettingState;
    return {
      recent: strings(state.recent),
      recentSettings: strings(state.recentSettings),
      recentMechanisms: strings(state.recentMechanisms),
    };
  } catch {
    return {};
  }
}

function strings(value: unknown): string[] | undefined {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : undefined;
}
