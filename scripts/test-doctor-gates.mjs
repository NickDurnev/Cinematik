// Tests the --check-score mode of scripts/doctor.mjs (the CI score floor).
// The floor comes from apps/web/package.json config.doctorMinScore (85).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = join(dirname(fileURLToPath(import.meta.url)), "doctor.mjs");

const checkScore = (score, errors, outcome) => {
  const args = [script, "--check-score", score, "--errors", errors];
  if (outcome !== undefined) {
    args.push("--scan-outcome", outcome);
  }
  const run = spawnSync(process.execPath, args, {
    encoding: "utf8",
    env: { ...process.env, GITHUB_ACTIONS: "", GITHUB_STEP_SUMMARY: "" },
  });
  return { status: run.status, output: `${run.stdout}${run.stderr}` };
};

test("score above the floor and no errors passes", () => {
  assert.equal(checkScore("90", "0", "success").status, 0);
});

test("score below the floor fails", () => {
  const { status, output } = checkScore("80", "0", "success");
  assert.equal(status, 1);
  assert.match(output, /below the floor 85/);
});

test("new errors fail even with a good score", () => {
  const { status, output } = checkScore("90", "2", "success");
  assert.equal(status, 1);
  assert.match(output, /2 new react-doctor error\(s\)/);
});

test("empty score with no errors passes with a warning", () => {
  const { status, output } = checkScore("", "0", "success");
  assert.equal(status, 0);
  assert.match(output, /Warning: score unavailable/);
});

test("failed scan without a result fails", () => {
  const { status, output } = checkScore("", "", "failure");
  assert.equal(status, 1);
  assert.match(output, /failed before it reported a result/);
});

test("non-numeric score is an unexpected format", () => {
  const { status, output } = checkScore("abc", "0", "success");
  assert.equal(status, 2);
  assert.match(output, /unexpected score value "abc"/);
});
