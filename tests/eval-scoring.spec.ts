import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import {
  buildActionSystemPrompt,
  EVAL_CASES,
  parseActionResponse,
  scoreActionResponse,
} from "../src/lib/eval-config";

const casesById = new Map(EVAL_CASES.map((evalCase) => [evalCase.id, evalCase]));

test("scoring accepts concise but correct location answers", () => {
  const score = scoreActionResponse(
    mustGetCase("location-availability"),
    '{"kind":"answer","answer":"Eugene is based in Tallinn, Estonia and is available for remote engagements."}',
  );

  expect(score.failures).toEqual([]);
  expect(score.passed).toBe(true);
});

test("scoring accepts two supported AI Studio facts without requiring every possible fact", () => {
  const score = scoreActionResponse(
    mustGetCase("speechify-ai-studio"),
    '{"kind":"answer","answer":"Led the ground-up rebuild of Voice Over Studio v2, optimizing AI podcast generation and migrating from Firestore to PostgreSQL."}',
  );

  expect(score.failures).toEqual([]);
  expect(score.passed).toBe(true);
});

test("scoring accepts role attribution for the IoT terminal case", () => {
  const score = scoreActionResponse(
    mustGetCase("iot-terminal"),
    '{"kind":"answer","answer":"Resin.io (now Balena)"}',
  );

  expect(score.failures).toEqual([]);
  expect(score.passed).toBe(true);
});

test("scoring accepts unknown phone wording with does not provide", () => {
  const score = scoreActionResponse(
    mustGetCase("phone-unknown"),
    '{"kind":"answer","answer":"The CV does not provide Eugene\'s phone number."}',
  );

  expect(score.failures).toEqual([]);
  expect(score.passed).toBe(true);
});

test("scoring still rejects answers that omit requested Python context", () => {
  const score = scoreActionResponse(
    mustGetCase("python-scope"),
    '{"kind":"answer","answer":"No, Python is not listed as one of Eugene\'s core languages."}',
  );

  expect(score.passed).toBe(false);
  expect(score.failures.join(" ")).toContain("buildsite");
});

test("action parser accepts a contact JSON object wrapped in model text", () => {
  expect(parseActionResponse('Here is the action:\n{"kind":"contact","answer":""}')).toEqual({
    answer: "",
    kind: "contact",
  });
});

test("the CV reaches the model without straight quotes that would cut its JSON answer", () => {
  const cvMarkdown = readFileSync("cv/cv.md", "utf8");
  const promptCv = buildActionSystemPrompt(cvMarkdown).split("\nCV:\n")[1];

  expect(cvMarkdown).toContain('"');
  expect(promptCv).toContain("“Evolution of JavaScript”");
  expect(promptCv).not.toContain('"');
});

function mustGetCase(id: string) {
  const evalCase = casesById.get(id);
  if (!evalCase) {
    throw new Error(`Missing eval case ${id}`);
  }

  return evalCase;
}
