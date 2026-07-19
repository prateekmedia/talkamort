# talkamort

An infinite, improvised science-fiction adventure in a tiny retro terminal. Each world begins somewhere familiar, then reveals a hidden mechanism through the consequences of whatever you try. It uses a pure-black-and-neon TUI, suspenseful type-on narration, and classic game dialogue blips to capture the stark rhythm of its [video inspiration](https://www.youtube.com/watch?v=wfMGM4Rkep8).

```text
YOU WAKE UP IN A FOREST.

>> climb a tree
YOU REACH THE TOP. THERE IS MORE FOREST.
```

## Run it

You need Node.js 18+ and Codex authentication. If Codex is not already signed in, run:

```sh
codex login
```

Then:

```sh
npm install
npm run dev
```

Build and install the `talkamort` command locally with:

```sh
npm run build
npm link
talkamort
```

Inside the game, type `:help` to see the available commands. `Ctrl+C` also exits.

The story is one continuous terminal transcript: every action and response is appended normally, older text flows above the viewport, and the terminal's native scrollback preserves the complete game. Nothing is cleared between turns. Input is locked while the world is generating or revealing text, so stray keystrokes cannot leak into the next command.

Every opening combines a familiar setting with a hidden science-fiction mechanism selected by local shuffles. The mechanism leans into ideas such as time distortion, parallel realities, alien contact, artificial minds, advanced technology, and strange physics, but only emerges through play. The five most recent settings and mechanisms are stored in `~/.talkamort/state.json` and excluded from selection, preventing immediate premise repeats across launches.

Use `npm run dev -- --windowed` to avoid clearing the terminal once when the game starts, or add `--no-sound` to play silently. The default `classic` sound uses short pitched voice-blips synchronized with appearing letters—the dialogue sound familiar from older text-heavy games, rather than keyboard clicks. Alternatives are available with `--sound=drone`, `--sound=radio`, or `--sound=pulse`; type `:sound` while playing to cycle and immediately preview them. Sound uses the native player on macOS, Windows, and common Linux desktops; if none is available, the game simply stays silent.

## How it works

Each game is one persistent Codex SDK thread using `gpt-5.6-terra` with `low` reasoning. The first turn establishes the rules and opening scene; later turns send the player's words directly into that same thread, so characters, objects, damage, time, and consequences remain in context. Story beats follow a hidden consequence-or-complication rule, keeping twists causal instead of random. The thread runs read-only and is explicitly forbidden from using tools—the agent only invents fiction.
