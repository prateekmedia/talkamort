const ANSI = /\u001b\[[0-9;]*m/g;

export function cleanNarration(value: string): string {
  const lines = value
    .replace(ANSI, "")
    .replace(/^```(?:text)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:narrator|world|response)\s*:\s*/i, "").trim())
    .filter(Boolean)
    .slice(0, 2);

  return lines.join("\n").trim();
}
