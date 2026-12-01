import { normalizeRole, contentText, toChat } from "./normalize.js";

/**
 * JSON Lines chat logs: one object per line, either `{ role, content }` or
 * `{ message: { role, content } }`. Lines without a message (metadata, events)
 * are skipped. System and tool roles are left out.
 *
 * Returns a normalized InternalChat, or null if this is not JSON Lines.
 */
export function tryJsonLines(text) {
  const lines = text.split("\n").filter((l) => l.trim());
  if (lines.length < 2) return null;

  const messages = [];
  for (const line of lines) {
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      return null;
    }
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const m = row.message && typeof row.message === "object" ? row.message : row;
    if (typeof m.role !== "string" || m.content == null) continue;
    if (/^(system|developer|tool|function)$/i.test(m.role)) continue;
    const body = contentText(m.content);
    if (body.trim()) messages.push({ role: normalizeRole(m.role), text: body, model: m.model || null });
  }

  return messages.length ? toChat({ source: "jsonl", messages }) : null;
}
