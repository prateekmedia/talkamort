import assert from "node:assert/strict";
import test from "node:test";
import { cleanNarration } from "../src/format.js";
import {
  createGameMasterPrompt,
  GAME_MASTER_PROMPT,
  RESTART_PROMPT,
} from "../src/prompt.js";
import { chooseSetting } from "../src/setting.js";
import { makeNarrationSound } from "../src/sound.js";

test("keeps at most two non-empty lines", () => {
  assert.equal(cleanNarration("one\n\ntwo\nthree"), "one\ntwo");
});

test("removes common model wrappers", () => {
  assert.equal(
    cleanNarration("```text\nNarrator: the hatch opens.\nworld: something knocks.\n```"),
    "the hatch opens.\nsomething knocks.",
  );
});

test("creates a playable wav sound", () => {
  const sound = makeNarrationSound(1_500);
  assert.equal(sound.subarray(0, 4).toString(), "RIFF");
  assert.equal(sound.subarray(8, 12).toString(), "WAVE");
  assert.equal(sound.readUInt32LE(40), sound.length - 44);
});

test("creates each narration sound variant", () => {
  for (const variant of ["classic", "drone", "radio", "pulse"] as const) {
    const sound = makeNarrationSound(350, variant);
    assert.equal(sound.subarray(0, 4).toString(), "RIFF");
    assert.ok(sound.length > 44);
  }
});

test("game prompts do not contain em dashes", () => {
  assert.doesNotMatch(GAME_MASTER_PROMPT, /—/);
  assert.doesNotMatch(RESTART_PROMPT, /—/);
});

test("game prompt encodes causal rather than sequential story beats", () => {
  assert.match(GAME_MASTER_PROMPT, /consequence or complication/i);
  assert.match(GAME_MASTER_PROMPT, /surprising but possible/i);
  assert.match(GAME_MASTER_PROMPT, /do not confuse nonsense with mystery/i);
});

test("game prompt preserves sparse player-led pacing", () => {
  assert.match(GAME_MASTER_PROMPT, /reveal at most one new fact/i);
  assert.match(GAME_MASTER_PROMPT, /discovery belongs to the player/i);
  assert.match(GAME_MASTER_PROMPT, /6 to 14 words/i);
});

test("setting selection avoids recently used familiar places", () => {
  assert.equal(
    chooseSetting(["FOREST", "OCEAN", "CITY"], ["FOREST", "OCEAN"], () => 0),
    "CITY",
  );
});

test("the selected familiar setting is injected into the prompt", () => {
  const prompt = createGameMasterPrompt("FOREST", "ALIEN CONTACT");
  assert.match(prompt, /FAMILIAR SETTING ANCHOR: FOREST/);
  assert.match(prompt, /HIDDEN SCIENCE-FICTION MECHANISM: ALIEN CONTACT/);
  assert.doesNotMatch(prompt, /—/);
});
