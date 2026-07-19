import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";

type Player = { command: string; args: (path: string) => string[] };
export type SoundVariant = "classic" | "drone" | "radio" | "pulse";
export type NarrationCue = { atMs: number; pitch: number };
export const SOUND_VARIANTS: readonly SoundVariant[] = [
  "classic",
  "drone",
  "radio",
  "pulse",
];

export class SoundEffects {
  private readonly directory: string | undefined;
  private readonly player: Player | undefined;

  constructor(enabled: boolean, private variant: SoundVariant = "classic") {
    this.player = enabled ? findPlayer() : undefined;
    if (!this.player) return;

    this.directory = mkdtempSync(join(tmpdir(), "talkamort-"));
  }

  playNarration(durationMs: number, cues: readonly NarrationCue[] = []): void {
    if (!this.player || !this.directory) return;

    const path = join(this.directory, "narration.wav");
    writeFileSync(path, makeNarrationSound(durationMs, this.variant, cues));
    const child = spawn(this.player.command, this.player.args(path), {
      detached: true,
      stdio: "ignore",
    });
    child.on("error", () => undefined);
    child.unref();
  }

  nextVariant(): SoundVariant {
    const index = SOUND_VARIANTS.indexOf(this.variant);
    this.variant = SOUND_VARIANTS[(index + 1) % SOUND_VARIANTS.length];
    return this.variant;
  }

  preview(): void {
    this.playNarration(720);
  }

  close(): void {
    if (!this.directory) return;
    rmSync(this.directory, { recursive: true, force: true });
  }
}

function findPlayer(): Player | undefined {
  if (process.platform === "darwin" && existsSync("/usr/bin/afplay")) {
    return { command: "/usr/bin/afplay", args: (path) => ["-v", "0.85", path] };
  }
  if (process.platform === "win32") {
    return {
      command: "powershell",
      args: (path) => [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `(New-Object Media.SoundPlayer '${path.replaceAll("'", "''")}').PlaySync()`,
      ],
    };
  }

  for (const command of ["paplay", "aplay"]) {
    if (commandOnPath(command)) return { command, args: (path) => [path] };
  }
  return undefined;
}

function commandOnPath(command: string): boolean {
  const separator = process.platform === "win32" ? ";" : ":";
  return (process.env.PATH ?? "")
    .split(separator)
    .some((directory) => existsSync(join(directory, command)));
}

export function makeNarrationSound(
  durationMs: number,
  variant: SoundVariant = "classic",
  suppliedCues: readonly NarrationCue[] = [],
): Buffer {
  const sampleRate = 16_000;
  const seconds = Math.max(0.2, Math.min(durationMs / 1_000, 12));
  const sampleCount = Math.floor(sampleRate * seconds);
  const data = Buffer.alloc(sampleCount * 2);
  const cues =
    suppliedCues.length > 0 ? suppliedCues : defaultCues(Math.round(seconds * 1_000));
  let cueIndex = 0;

  for (let index = 0; index < sampleCount; index += 1) {
    const time = index / sampleRate;
    const progress = index / sampleCount;
    const fadeIn = Math.min(1, progress * 14);
    const fadeOut = Math.min(1, (1 - progress) * 10);
    const envelope = fadeIn * fadeOut;
    while (cueIndex + 1 < cues.length && cues[cueIndex + 1].atMs <= time * 1_000) {
      cueIndex += 1;
    }
    const wave =
      variant === "classic"
        ? classicVoiceSample(time * 1_000, cues[cueIndex])
        : soundSample(variant, time, progress, index);
    data.writeInt16LE(Math.round(wave * envelope * 7_200), index * 2);
  }

  return wav(data, sampleRate);
}

function defaultCues(durationMs: number): NarrationCue[] {
  const cues: NarrationCue[] = [];
  for (let atMs = 0, index = 0; atMs < durationMs; atMs += 58, index += 1) {
    cues.push({ atMs, pitch: 480 + (index % 4) * 34 });
  }
  return cues;
}

function classicVoiceSample(timeMs: number, cue: NarrationCue | undefined): number {
  if (!cue) return 0;
  const ageMs = timeMs - cue.atMs;
  if (ageMs < 0 || ageMs > 32) return 0;

  const time = ageMs / 1_000;
  const envelope = Math.sin(Math.PI * (ageMs / 32)) * Math.exp(-ageMs / 38);
  const voice = Math.sin(2 * Math.PI * cue.pitch * time);
  const color = Math.sin(2 * Math.PI * cue.pitch * 2.03 * time) * 0.28;
  return (voice + color) * envelope * 0.72;
}

function soundSample(
  variant: SoundVariant,
  time: number,
  progress: number,
  index: number,
): number {
  if (variant === "radio") {
    const random = Math.sin(index * 12.9898) * 43_758.5453;
    const noise = (random - Math.floor(random)) * 2 - 1;
    const gate = Math.pow(Math.max(0, Math.sin(2 * Math.PI * 5.3 * time)), 8);
    const carrier = Math.sin(2 * Math.PI * 740 * time) * 0.08;
    return noise * (0.045 + gate * 0.22) + carrier;
  }

  if (variant === "pulse") {
    const pulse = 0.58 + Math.pow(Math.sin(2 * Math.PI * 2.15 * time), 2) * 0.42;
    const rise = Math.sin(2 * Math.PI * (92 + progress * 18) * time) * 0.58;
    const tension = Math.sin(2 * Math.PI * (286 + progress * 96) * time) * 0.2;
    return (rise + tension) * pulse;
  }

  const breathe = 0.72 + Math.sin(2 * Math.PI * 0.31 * time) * 0.16;
  const low = Math.sin(2 * Math.PI * 73.4 * time) * 0.5;
  const uneasy = Math.sin(2 * Math.PI * 110.2 * time) * 0.24;
  const distant = Math.sin(2 * Math.PI * 220.7 * time) * 0.07;
  return (low + uneasy + distant) * breathe;
}

function wav(data: Buffer, sampleRate: number): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}
