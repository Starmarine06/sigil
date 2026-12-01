/**
 * Normalizes any parsed chat into the internal shape:
 *   { title, source, at, models, messages: [{ role, text, turn, model? }] }
 */
export function toChat(parsed) {
  const raw = (parsed.messages || []).filter((m) => m && (m.text || "").trim());
  const messages = raw.map((m, i) => ({
    role: m.role === "assistant" ? "assistant" : "user",
    text: (m.text || "").replace(/\r\n/g, "\n"),
    turn: i,
    model: m.model || null,
  }));

  const models = [...new Set(messages.map((m) => m.model).filter(Boolean))];
  const title =
    (parsed.title && parsed.title.trim()) ||
    deriveTitle(messages) ||
    "Untitled conversation";

  return { title, source: parsed.source || "unknown", at: parsed.at || null, models, messages };
}

function deriveTitle(messages) {
  const first = messages.find((m) => m.role === "user");
  const text = (first ? first.text : "").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, 70) : "";
}

export function normalizeRole(role) {
  const r = String(role || "").toLowerCase();
  if (["assistant", "model", "ai", "gemini", "claude", "bot", "output"].includes(r)) return "assistant";
  if (["user", "human", "me", "prompt", "input", "you"].includes(r)) return "user";
  return r === "assistant" ? "assistant" : "user";
}

export function contentText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((block) => {
        if (!block || typeof block !== "object") return "";
        if (block.type === "text" && typeof block.text === "string") return block.text;
        if (block.type === "tool_result" && block.content) return contentText(block.content);
        if (block.type === "tool_use") return `[tool_use: ${block.name || ""}]`;
        return "";
      })
      .filter(Boolean)
      .join("\n\n");
  }
  return "";
}
