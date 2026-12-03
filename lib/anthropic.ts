import Anthropic from "@anthropic-ai/sdk";

export const CLAUDE_MODEL = "claude-sonnet-5-5";

let client: Anthropic | null = null;

export function getAnthropicClient() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("Missing ANTHROPIC_API_KEY in environment variables");
  }

  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }

  return client;
}

export function responseText(message: Anthropic.Message) {
  return message.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("\n");
}

function salvageJsonArray(raw: string): unknown[] {
  const start = raw.indexOf("[");
  if (start === -1) {
    return [];
  }

  const items: unknown[] = [];
  let depth = 0;
  let objectStart = -1;
  let inString = false;
  let escaped = false;

  for (let i = start + 1; i < raw.length; i += 1) {
    const char = raw[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{") {
      if (depth === 0) objectStart = i;
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0 && objectStart !== -1) {
        try {
          items.push(JSON.parse(raw.slice(objectStart, i + 1)));
        } catch {
          // skip a malformed object, keep the rest
        }
        objectStart = -1;
      }
    }
  }

  return items;
}

// Takes the last ```json block in a reply. If the reply was cut off before the closing fence
// (hit max_tokens), it keeps every complete object that was written instead of losing the lot.
export function extractJson(text: string) {
  const closed = [...text.matchAll(/```json\s*([\s\S]*?)```/gi)];
  const openStart = text.toLowerCase().lastIndexOf("```json");
  const raw = closed.length
    ? closed[closed.length - 1][1]
    : openStart !== -1
      ? text.slice(openStart + 7)
      : text;

  try {
    return JSON.parse(raw);
  } catch (error) {
    const salvaged = salvageJsonArray(raw);
    if (salvaged.length) {
      return salvaged;
    }
    throw error;
  }
}
