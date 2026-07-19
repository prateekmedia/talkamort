import { stdin, stdout } from "node:process";
import { emitKeypressEvents } from "node:readline";
import { createInterface, type Interface } from "node:readline/promises";

type PendingInput = {
  buffer: string;
  resolve: (value: string) => void;
};

export class LockedInput {
  private pending: PendingInput | undefined;
  private fallback: Interface | undefined;
  private closed = false;
  private readonly interactive = Boolean(stdin.isTTY && stdout.isTTY);

  constructor(private readonly onInterrupt: () => void) {
    if (!this.interactive) {
      this.fallback = createInterface({ input: stdin, output: stdout });
      this.fallback.on("SIGINT", onInterrupt);
      return;
    }

    emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("keypress", this.handleKeypress);
  }

  question(prompt: string): Promise<string> {
    if (this.fallback) return this.fallback.question(prompt);
    if (this.closed) return Promise.resolve(":quit");
    if (this.pending) throw new Error("input prompt is already active");

    stdout.write(prompt);
    return new Promise((resolve) => {
      this.pending = { buffer: "", resolve };
    });
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;

    if (this.fallback) {
      this.fallback.close();
      return;
    }

    stdin.off("keypress", this.handleKeypress);
    if (stdin.isTTY) stdin.setRawMode(false);
    stdin.pause();
    this.finish(":quit");
  }

  private readonly handleKeypress = (
    text: string,
    key: { name?: string; ctrl?: boolean; meta?: boolean },
  ): void => {
    if (key.ctrl && key.name === "c") {
      this.close();
      this.onInterrupt();
      return;
    }

    // No prompt means the world is responding. Deliberately discard input.
    if (!this.pending) return;

    if (key.name === "return" || key.name === "enter") {
      stdout.write("\n");
      this.finish(this.pending.buffer);
      return;
    }

    if (key.name === "backspace") {
      const characters = [...this.pending.buffer];
      if (characters.length === 0) return;
      characters.pop();
      this.pending.buffer = characters.join("");
      stdout.write("\b \b");
      return;
    }

    if (key.ctrl && key.name === "d" && this.pending.buffer.length === 0) {
      stdout.write("\n");
      this.finish(":quit");
      return;
    }

    if (!key.ctrl && !key.meta && text && !/[\u0000-\u001f\u007f]/u.test(text)) {
      this.pending.buffer += text;
      stdout.write(text);
    }
  };

  private finish(value: string): void {
    const pending = this.pending;
    this.pending = undefined;
    pending?.resolve(value);
  }
}
