import { expect, test } from "@playwright/test";
import { readPartialAnswer, trimConversation } from "../src/lib/assistant-conversation";
import type { ChatMessage } from "../src/lib/webllm-worker-client";

test("partial answers only ever grow while a reply streams in", () => {
  const answer = 'Built "agents"\nfor C:\\work 😀 – done';
  const raw = JSON.stringify({ kind: "answer", answer }).replace("😀", "\\ud83d\\ude00");
  let previous = "";

  for (let length = 0; length <= raw.length; length += 1) {
    const current = readPartialAnswer(raw.slice(0, length));
    expect(current.startsWith(previous)).toBe(true);
    previous = current;
  }

  expect(previous).toBe(answer);
});

test("partial answers are empty for contact replies", () => {
  expect(readPartialAnswer('{"kind":"contact","answer":""}')).toBe("");
  expect(readPartialAnswer('{"kind":"answer"')).toBe("");
});

test("conversation is trimmed to the CV and the latest messages only when too long", () => {
  const messages: Array<ChatMessage> = [
    { role: "system", content: "cv" },
    ...Array.from({ length: 9 }, (_, index) => ({
      role: index % 2 === 0 ? ("user" as const) : ("assistant" as const),
      content: `message ${index}`,
    })),
  ];

  expect(trimConversation(messages, 1000)).toBe(messages);
  expect(trimConversation(messages, 50).map((message) => message.content)).toEqual([
    "cv",
    "message 5",
    "message 6",
    "message 7",
    "message 8",
  ]);
});
