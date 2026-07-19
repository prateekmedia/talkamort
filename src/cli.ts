#!/usr/bin/env node

import { Codex } from "@openai/codex-sdk";
import { stdout } from "node:process";
import { cleanNarration } from "./format.js";
import { LockedInput } from "./input.js";
import { createGameMasterPrompt, createRestartPrompt } from "./prompt.js";
import { nextWorldSeed } from "./setting.js";
import {
  SOUND_VARIANTS,
  SoundEffects,
  type NarrationCue,
  type SoundVariant,
} from "./sound.js";
import {
  color,
  createPulse,
  enterScreen,
  inputPrompt,
  leaveScreen,
  resetColor,
  worldTextStart,
} from "./terminal.js";

const HELP = ":new  new reality    :sound  change atmosphere    :quit  leave";
const CLI_HELP = `talkamort

an unwritten world. type anything.

--windowed   keep normal terminal history
--no-sound   silence sound effects
--sound=NAME classic, drone, radio, or pulse

${HELP}`;

async function main(): Promise<void> {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    stdout.write(`${CLI_HELP}\n`);
    return;
  }

  const fullscreen = !process.argv.includes("--windowed");
  const sounds = new SoundEffects(
    !process.argv.includes("--no-sound"),
    requestedSoundVariant(),
  );
  enterScreen(fullscreen);

  let failure: string | undefined;
  const inputGate = new LockedInput(() => {
    sounds.close();
    leaveScreen();
    process.exit(130);
  });

  try {
    const codex = new Codex();
    const thread = codex.startThread({
      model: "gpt-5.6-terra",
      modelReasoningEffort: "low",
      workingDirectory: process.cwd(),
      skipGitRepoCheck: true,
      sandboxMode: "read-only",
    });

    const opening = nextWorldSeed();
    await narrate(
      thread,
      createGameMasterPrompt(opening.settingAnchor, opening.mechanismAnchor),
      sounds,
    );

    while (true) {
      const input = (await inputGate.question(inputPrompt())).trim();
      stdout.write(resetColor());
      if (!input) continue;

      if (input === ":quit" || input === ":q") break;
      if (input === ":help" || input === ":h") {
        stdout.write(`${color.dim(HELP)}\n`);
        continue;
      }
      if (input === ":sound") {
        stdout.write(`${color.dim(`sound: ${sounds.nextVariant()}`)}\n`);
        sounds.preview();
        continue;
      }

      if (input === ":new") {
        const nextWorld = nextWorldSeed();
        await narrate(
          thread,
          createRestartPrompt(nextWorld.settingAnchor, nextWorld.mechanismAnchor),
          sounds,
        );
      } else {
        await narrate(thread, input, sounds);
      }
    }
  } catch (error) {
    if (!isClosedReadline(error)) {
      failure = friendlyError(error);
      process.exitCode = 1;
    }
  } finally {
    inputGate.close();
    sounds.close();
    leaveScreen();
  }

  if (failure) stdout.write(`\n${color.dim(failure)}\n`);
  else if (!fullscreen) stdout.write(`\n${color.dim("connection closed.")}\n`);
}

type StoryThread = ReturnType<Codex["startThread"]>;

async function narrate(
  thread: StoryThread,
  input: string,
  sounds: SoundEffects,
): Promise<void> {
  const stopPulse = createPulse();
  try {
    const turn = await thread.run(input);
    stopPulse();
    const response = cleanNarration(turn.finalResponse);
    const narration = response || "THE RADIO ANSWERS WITH A DELIBERATE SILENCE.";
    await revealNarration(narration.toUpperCase(), sounds);
  } finally {
    stopPulse();
  }
}

async function revealNarration(text: string, sounds: SoundEffects): Promise<void> {
  if (!stdout.isTTY) {
    stdout.write(`${text}\n\n`);
    return;
  }

  const characters = [...text];
  const delays = characters.map(characterDelay);
  sounds.playNarration(
    delays.reduce((total, delay) => total + delay, 0),
    narrationCues(characters, delays),
  );
  stdout.write(worldTextStart());

  for (let index = 0; index < characters.length; index += 1) {
    stdout.write(characters[index]);
    await pause(delays[index]);
  }

  stdout.write(`${resetColor()}\n\n`);
}

function characterDelay(character: string): number {
  if (character === "\n") return 170;
  if (/[.!?]/.test(character)) return 145;
  if (/[,;:]/.test(character)) return 75;
  if (character === " ") return 12;
  return 28;
}

function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function narrationCues(
  characters: readonly string[],
  delays: readonly number[],
): NarrationCue[] {
  const cues: NarrationCue[] = [];
  let elapsed = 0;
  let voicedCharacter = 0;

  for (let index = 0; index < characters.length; index += 1) {
    const character = characters[index];
    if (/[A-Z0-9]/.test(character)) {
      if (voicedCharacter % 2 === 0) {
        cues.push({
          atMs: elapsed,
          pitch: 470 + (character.charCodeAt(0) % 6) * 32,
        });
      }
      voicedCharacter += 1;
    }
    elapsed += delays[index];
  }

  return cues;
}

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/auth|login|401|api.?key/i.test(message)) {
    return "no signal. sign in with `codex login`, then try again.";
  }
  return `the signal broke: ${message}`;
}

function isClosedReadline(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function requestedSoundVariant(): SoundVariant {
  const argument = process.argv.find((value) => value.startsWith("--sound="));
  const requested = argument?.slice("--sound=".length) as SoundVariant | undefined;
  return requested && SOUND_VARIANTS.includes(requested) ? requested : "classic";
}

void main();
