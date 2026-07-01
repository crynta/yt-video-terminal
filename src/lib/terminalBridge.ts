import { invoke } from "@tauri-apps/api/core";

const MAX_CHARS = 16000;
let buffer = "";
const decoder = new TextDecoder();

let capture: string | null = null;
let lastOutputAt = 0;

function stripAnsi(s: string): string {
  return s
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "") // CSI (colors, cursor moves)
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, "") // OSC (titles, links)
    .replace(/\x1b[@-Z\\-_]/g, "") // other single-char escapes
    .replace(/\r/g, "");
}

export function recordOutput(chunk: Uint8Array): void {
  const text = stripAnsi(decoder.decode(chunk, { stream: true }));
  buffer += text;
  if (buffer.length > MAX_CHARS) buffer = buffer.slice(-MAX_CHARS);

  if (capture !== null) {
    capture += text;
    lastOutputAt = Date.now();
  }
}

export function getRecentOutput(lines = 40): string {
  return buffer.split("\n").slice(-lines).join("\n").trim();
}

export function runCommand(command: string): Promise<string> {
  capture = "";
  lastOutputAt = Date.now();
  void invoke("pty_write", { data: `${command}\n` });

  return new Promise((resolve) => {
    const QUIET_MS = 250; // output considered finished after this much silence
    const MAX_MS = 15000; // safety cap for long-running commands

    const startedAt = Date.now();
    const tick = () => {
      const idle = Date.now() - lastOutputAt;
      if (idle >= QUIET_MS || Date.now() - startedAt >= MAX_MS) {
        const out = capture ?? "";
        capture = null;
        resolve(out.trim() || "(no output)");
      } else {
        setTimeout(tick, 60);
      }
    };
    setTimeout(tick, QUIET_MS);
  });
}
