import type { ChatMessage } from "./webllm-worker-client";

const RECENT_MESSAGES_TO_KEEP = 4;

/**
 * Drops the oldest exchanges once the conversation outgrows `maxChars`. It cuts back to the most
 * recent messages in one go, because every cut makes the model re-read the whole CV.
 */
export function trimConversation(
  messages: Array<ChatMessage>,
  maxChars: number,
): Array<ChatMessage> {
  const size = messages.reduce((sum, message) => sum + message.content.length, 0);
  const [system, ...rest] = messages;

  if (!system || size <= maxChars) {
    return messages;
  }

  return [system, ...rest.slice(-RECENT_MESSAGES_TO_KEEP)];
}

/** Reads the `answer` string out of a JSON reply that may still be streaming in. */
export function readPartialAnswer(raw: string): string {
  const start = /"answer"\s*:\s*"/.exec(raw);
  if (!start) {
    return "";
  }

  const body = raw.slice(start.index + start[0].length);
  // Complete characters and escapes only, stopping at the closing quote or a cut-off escape.
  const complete = /^(?:[^"\\]|\\u[0-9a-fA-F]{4}|\\["\\/bfnrt])*/.exec(body)?.[0] ?? "";

  try {
    const text = JSON.parse(`"${complete.replace(/\n/g, "\\n")}"`) as string;
    // Hold back half of a surrogate pair until the other half arrives.
    return text.replace(/[\uD800-\uDBFF]$/, "");
  } catch {
    return "";
  }
}
