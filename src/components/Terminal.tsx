import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebglAddon } from "@xterm/addon-webgl";
import { Channel, invoke } from "@tauri-apps/api/core";
import "@xterm/xterm/css/xterm.css";
import { recordOutput } from "../lib/terminalBridge";

export function TerminalView() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = new Terminal({
      fontFamily: '"JetBrains Mono", "SF Mono", Menlo, monospace',
      fontSize: 16,
      cursorBlink: true,
      theme: { background: "#11111b", foreground: "#cdd6f4", cursor: "#f5e0dc" },
    });
    const fit = new FitAddon();
    const webgl = new WebglAddon();
    term.loadAddon(fit);
    term.open(containerRef.current!);
    term.loadAddon(webgl);
    fit.fit();

    const output = new Channel<ArrayBuffer>();
    output.onmessage = (chunk) => {
      const bytes = new Uint8Array(chunk);
      term.write(bytes);
      recordOutput(bytes); // keep a plain-text copy the AI can read
    };

    invoke("pty_spawn", {
      cols: term.cols,
      rows: term.rows,
      onOutput: output,
    }).catch((e) =>
      term.write(`\r\n\x1b[31mfailed to start shell: ${e}\x1b[0m\r\n`),
    );

    const dataSub = term.onData((data) => void invoke("pty_write", { data }));

    const observer = new ResizeObserver(() => {
      fit.fit();
      void invoke("pty_resize", { cols: term.cols, rows: term.rows });
    });
    observer.observe(containerRef.current!);

    return () => {
      observer.disconnect();
      dataSub.dispose();
      term.dispose();
    };
  }, []);

  return <div ref={containerRef} className="terminal" />;
}
