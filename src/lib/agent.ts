import OpenAI from "openai";
import type { ResponseInput, Tool } from "openai/resources/responses/responses";
import { getRecentOutput, runCommand } from "./terminalBridge";

const MODEL = "gpt-5.5";

// For production proxy this through Rust instead of calling OpenAI from the frontend.
const client = new OpenAI({
  apiKey: import.meta.env.VITE_OPENAI_API_KEY ?? "",
  dangerouslyAllowBrowser: true,
});

const tools: Tool[] = [
  {
    type: "function",
    name: "run_command",
    description:
      "Run a shell command in the user's terminal and return what it printed.",
    parameters: {
      type: "object",
      properties: {
        command: { type: "string", description: "The shell command to run" },
      },
      required: ["command"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: "function",
    name: "read_terminal",
    description: "Read the most recent output currently shown in the terminal.",
    parameters: {
      type: "object",
      properties: {},
      required: [],
      additionalProperties: false,
    },
    strict: true,
  },
];

const SYSTEM = `You are an AI assistant living inside a terminal. You can run shell commands and read their output to help the user. Keep answers short. Prefer safe, non-destructive commands, and never run anything irreversible without being asked. After acting, briefly explain what you did.`;

async function execTool(name: string, args: Record<string, unknown>): Promise<string> {
  if (name === "run_command") return runCommand(String(args.command ?? ""));
  if (name === "read_terminal") return getRecentOutput() || "(terminal is empty)";
  return `unknown tool: ${name}`;
}

export type AgentEvent =
  | { type: "tool"; name: string; args: Record<string, unknown> }
  | { type: "final"; text: string };

const history: ResponseInput = [{ role: "system", content: SYSTEM }];

export async function ask(
  prompt: string,
  onEvent: (e: AgentEvent) => void,
): Promise<void> {
  history.push({ role: "user", content: prompt });

  for (let step = 0; step < 8; step++) {
    const res = await client.responses.create({ model: MODEL, tools, input: history });
    
    history.push(...(res.output as unknown as ResponseInput));

    const calls = res.output.filter((o) => o.type === "function_call");
    if (calls.length === 0) {
      onEvent({ type: "final", text: res.output_text });
      return;
    }

    for (const call of calls) {
      const args = JSON.parse(call.arguments || "{}") as Record<string, unknown>;
      onEvent({ type: "tool", name: call.name, args });
      const output = await execTool(call.name, args);
      history.push({ type: "function_call_output", call_id: call.call_id, output });
    }
  }

  onEvent({ type: "final", text: "(stopped after too many steps)" });
}
