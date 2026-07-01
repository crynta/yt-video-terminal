import { useEffect, useRef, useState } from "react";
import { Streamdown } from "streamdown";
import { ask, type AgentEvent } from "../lib/agent";
import "streamdown/styles.css";

type Message =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string }
  | { role: "tool"; name: string; args: Record<string, unknown> };

const hasKey = Boolean(import.meta.env.VITE_OPENAI_API_KEY);

export function AiPanel() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, busy]);

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    setMessages((m) => [...m, { role: "user", text }]);
    setBusy(true);
    try {
      await ask(text, (e: AgentEvent) =>
        setMessages((m) =>
          e.type === "tool"
            ? [...m, { role: "tool", name: e.name, args: e.args }]
            : [...m, { role: "assistant", text: e.text }],
        ),
      );
    } catch (err) {
      setMessages((m) => [...m, { role: "assistant", text: `error: ${err}` }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="flex h-full w-[380px] flex-col border-l border-line bg-base text-ink">
      <header className="flex items-center gap-2.5 px-4 py-4">
        {/* <span className="h-1.5 w-1.5 rounded-full bg-accent" /> */}
        <span className="text-[15px] font-medium tracking-tight">Assistant</span>
      </header>

      <div ref={scrollRef} className="ai-scroll flex-1 space-y-5 overflow-y-auto px-5 pb-4">
        {messages.length === 0 && (
          <p className="mt-24 text-center text-[14px] leading-relaxed whitespace-pre-line text-faint">
            {hasKey ? (
              "Ask me to do something\nin your terminal."
            ) : (
              <>
                Add{" "}
                <code className="text-accent">VITE_OPENAI_API_KEY</code>
                {" "}to .env.local
              </>
            )}
          </p>
        )}

        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-raised px-3.5 py-2 text-[15px] leading-relaxed">
              {m.text}
            </div>
          ) : m.role === "assistant" ? (
            <div key={i} className="max-w-[92%] text-[15px] leading-relaxed text-ink/90">
              <Streamdown>{m.text}</Streamdown>
            </div>
          ) : (
            <div key={i} className="flex items-center gap-2 font-mono text-[13px] text-faint">
              <span className="text-accent">›</span>
              {m.name === "run_command" ? (
                <span className="truncate text-ink/70">{String(m.args.command ?? "")}</span>
              ) : (
                <span className="text-ink/50">read terminal</span>
              )}
            </div>
          ),
        )}

        {busy && (
          <div className="flex gap-1 pt-0.5">
            <Dot /> <Dot delay="150ms" /> <Dot delay="300ms" />
          </div>
        )}
      </div>

      <div className="px-4 pb-4 pt-1">
        <div className="flex items-end gap-2 rounded-2xl border border-line bg-raised px-3 py-2 transition focus-within:border-accent/40">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={1}
            placeholder="Message"
            className="max-h-32 flex-1 resize-none self-center bg-transparent text-[15px] leading-relaxed outline-none placeholder:text-faint"
          />
          <button
            onClick={() => void send()}
            disabled={busy || !draft.trim()}
            aria-label="Send"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-base transition disabled:opacity-30"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
      </div>
    </aside>
  );
}

function Dot({ delay = "0ms" }: { delay?: string }) {
  return (
    <span
      className="h-1.5 w-1.5 animate-bounce rounded-full bg-faint"
      style={{ animationDelay: delay }}
    />
  );
}
