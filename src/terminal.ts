import { stdout } from "node:process";

const ESC = "\u001b[";
const TRUE_BLACK = `${ESC}48;2;0;0;0m`;
let immersive = false;

function reset(): string {
  return immersive ? `${ESC}0m${TRUE_BLACK}` : `${ESC}0m`;
}

export const color = {
  world: (value: string) =>
    stdout.isTTY ? `${ESC}1;38;2;25;255;84m${value}${reset()}` : value,
  dim: (value: string) => (stdout.isTTY ? `${ESC}2m${value}${reset()}` : value),
};

export function inputPrompt(): string {
  return stdout.isTTY ? `${ESC}38;2;170;255;135m>> ` : ">> ";
}

export function resetColor(): string {
  return stdout.isTTY ? reset() : "";
}

export function worldTextStart(): string {
  return stdout.isTTY ? `${ESC}1;38;2;25;255;84m` : "";
}

export function enterScreen(fullscreen: boolean): void {
  immersive = fullscreen && Boolean(stdout.isTTY);
  if (!immersive) return;

  stdout.write(`${TRUE_BLACK}${ESC}2J${ESC}H`);
  paintBlackViewport();
}

function paintBlackViewport(): void {
  const columns = Math.max(1, stdout.columns ?? 80);
  const rows = Math.max(1, stdout.rows ?? 24);
  const blackRow = " ".repeat(Math.max(1, columns - 1));
  let canvas = "";
  for (let row = 1; row <= rows; row += 1) {
    canvas += `${ESC}${row};1H${blackRow}`;
  }
  stdout.write(`${canvas}${ESC}H`);
}

export function leaveScreen(): void {
  if (stdout.isTTY) stdout.write(`${ESC}0m`);
  immersive = false;
}

export function createPulse(): () => void {
  if (!stdout.isTTY) return () => undefined;

  const frames = ["·  ", "·· ", "···"];
  let frame = 0;
  stdout.write(color.dim(frames[frame]));

  const timer = setInterval(() => {
    stdout.write(`\r${color.dim(frames[(frame += 1) % frames.length])}`);
  }, 180);
  timer.unref();

  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    stdout.write("\r\u001b[2K");
  };
}
