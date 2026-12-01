import { tryClaudeExport } from "./claude-export.js";
import { tryChatGPTExport } from "./chatgpt-export.js";
import { tryClaudeShare } from "./claude-share.js";
import { tryGeminiTakeout } from "./gemini-takeout.js";
import { tryGeminiConsole } from "./gemini-console.js";
import { tryTranscript } from "./transcript.js";
import { tryJsonLines } from "./jsonl.js";
import { toChat, normalizeRole, contentText } from "./normalize.js";

/**
 * Auto-detects the input format and returns a normalized InternalChat.
 *
 * `input` may be:
 *   - a string (raw pasted text, or JSON text)
 *   - a parsed JSON object/array
 *
 * On failure returns { error } describing what was detected.
 */
export function parseInput(input, opts = {}) {
  let data = input;

  if (typeof input === "string") {
    const trimmed = input.trim();
    if (trimmed && /^[{[]/.test(trimmed)) {
      try {
        data = JSON.parse(trimmed);
      } catch {
        if (trimmed[0] === "{") {
          const jsonl = tryJsonLines(trimmed);
          if (jsonl) return jsonl;
          return {
            error: "Input looks like JSON but could not be parsed. Check the file for truncated/corrupt content.",
          };
        }
        // A leading "[" is ambiguous: a JSON array vs. markdown link syntax
        // like "[Sign in](https://…)". If it isn't valid JSON, treat it as
        // rendered text (e.g. reader-proxy output).
        return parseTranscriptFallback(trimmed);
      }
    } else {
      return parseTranscriptFallback(trimmed);
    }
  }

  if (data && typeof data === "object") {
    const chatgpt = tryChatGPTExport(data);
    if (chatgpt) return chatgpt;

    const claude = tryClaudeExport(data);
    if (claude) return claude;

    const claudeShare = tryClaudeShare(data);
    if (claudeShare) return claudeShare;

    const geminiConsole = tryGeminiConsole(data);
    if (geminiConsole) return geminiConsole;

    const geminiTakeout = tryGeminiTakeout(data);
    if (geminiTakeout) return geminiTakeout;

    // Array of {role, content} (bare message list).
    if (Array.isArray(data) && data.length && data.every((m) => m && m.role && m.content != null)) {
      const messages = data.map((m) => ({
        role: normalizeRole(m.role),
        text: contentText(m.content),
        model: m.model || null,
      }));
      if (messages.some((m) => m.text.trim())) {
        return toChat({ source: "generic", messages });
      }
    }
  }

  return {
    error: "Unrecognized input. Expected a Claude, ChatGPT or Gemini export JSON, or pasted chat text.",
  };
}

function parseTranscriptFallback(text) {
  const parsed = tryTranscript(text);
  if (parsed) return parsed;
  // No role markers found: keep the whole paste as one user message.
  return toChat({
    source: "text",
    messages: [{ role: "user", text }],
  });
}
