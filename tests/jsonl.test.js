import test from "node:test";
import assert from "node:assert/strict";
import { parseInput } from "../src/parse/detect.js";

const lines = (...rows) => rows.map((r) => JSON.stringify(r)).join("\r\n") + "\r\n";

test("reads flat and wrapped JSON Lines, skipping system and metadata rows", () => {
  const chat = parseInput(
    lines(
      { role: "system", content: "be brief" },
      { type: "summary", summary: "not a message" },
      { role: "user", content: "Fix the build" },
      { message: { role: "assistant", content: [{ type: "text", text: "Done." }], model: "m1" } },
    ),
  );
  assert.equal(chat.source, "jsonl");
  assert.deepEqual(chat.messages.map((m) => [m.role, m.text]), [["user", "Fix the build"], ["assistant", "Done."]]);
  assert.deepEqual(chat.models, ["m1"]);
});

test("still reports corrupt JSON as an error", () => {
  assert.ok(parseInput('{"role": "user", "content": "cut off').error);
  assert.ok(parseInput('{"a": 1}\n{"b": 2}').error);
});
