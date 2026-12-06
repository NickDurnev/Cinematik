import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Changed-files react-doctor gate for apps/web. Exit 0 pass, 1 gate failure, 2 scan failure.
// `--check-score <score> --errors <n> --scan-outcome <outcome>` only applies the gates
// to the values the CI action reports.
const REACT_DOCTOR_VERSION = "0.9.18";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const webRoot = join(root, "apps/web");
// local/ is gitignored; apps/web has no node_modules in a workspace install.
const reportPath = join(root, "local/react-doctor/report.json");
const inActions = process.env.GITHUB_ACTIONS === "true";

const warn = text =>
  console.log(inActions ? `::warning::${text}` : `Warning: ${text}`);
const fail = text =>
  console.error(inActions ? `::error::${text}` : `Error: ${text}`);

function readMinScore() {
  const pkg = JSON.parse(readFileSync(join(webRoot, "package.json"), "utf8"));
  const value = pkg.config?.doctorMinScore;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail("apps/web/package.json config.doctorMinScore must be a finite number");
    process.exit(2);
  }
  return value;
}

// Returns the gate failures and warnings. A null errorCount means unknown: gate 2 only.
function applyGates({ errorCount, score, minScore, scanOutcome }) {
  const failures = [];
  const warnings = [];
  const noResult = errorCount === null && score === null;
  if (scanOutcome === "failure" && noResult) {
    failures.push(
      "React Doctor step failed before it reported a result; see the step log",
    );
    return { failures, warnings, errorCount, score, minScore };
  }
  if (errorCount > 0) {
    failures.push(`${errorCount} new react-doctor error(s)`);
  }
  if (typeof score === "number") {
    if (score < minScore) {
      failures.push(`PR score ${score} is below the floor ${minScore}`);
    }
  } else {
    warnings.push(
      "score unavailable (score API unreachable); the error gate still applies",
    );
  }
  if (scanOutcome === "failure" && failures.length === 0) {
    failures.push("React Doctor step failed; see the step log");
  }
  return { failures, warnings, errorCount, score, minScore };
}

function resultLines({ failures, errorCount, score, minScore }) {
  const errors = typeof errorCount === "number" ? errorCount : "unknown";
  const shown = typeof score === "number" ? score : "unavailable";
  const status = failures.length > 0 ? "fail" : "pass";
  return [
    `New errors: ${errors}`,
    `PR score: ${shown} (floor ${minScore})`,
    `Result: ${status}`,
  ];
}

function writeSummary(result) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (!file) {
    return;
  }
  const lines = [
    "### PR score gate",
    "",
    ...resultLines(result).map(l => `- ${l}`),
    ...result.failures.map(f => `- ${f}`),
    ...result.warnings.map(w => `- ${w}`),
  ];
  try {
    appendFileSync(file, `${lines.join("\n")}\n\n`);
  } catch (e) {
    warn(`could not write the job summary (${e.message})`);
  }
}

function finish(result, path) {
  const { failures, warnings, score, minScore } = result;
  for (const w of warnings) {
    warn(w);
  }
  for (const f of failures) {
    fail(f);
  }
  const [errorsLine, scoreLine, statusLine] = resultLines(result);
  console.log(errorsLine);
  if (failures.length === 0 && typeof score === "number") {
    console.log(`PR score ${score} (floor ${minScore}): pass`);
  } else {
    console.log(`${scoreLine}\n${statusLine}`);
  }
  writeSummary(result);
  if (path) {
    console.log(`Report: ${path}`);
  }
  process.exit(failures.length > 0 ? 1 : 0);
}

function scanFailure(message) {
  fail(`react-doctor scan failed: ${message}`);
  if (/base (ref|branch)|origin\/dev/i.test(message)) {
    console.error("Run `git fetch origin dev` and try again.");
  }
  process.exit(2);
}

// Empty means unavailable (null); any other non-number is an unexpected format.
function parseNumber(raw, label) {
  const text = String(raw ?? "").trim();
  if (text === "") {
    return null;
  }
  const n = Number(text);
  if (!Number.isFinite(n)) {
    fail(`unexpected ${label} value "${text}"`);
    process.exit(2);
  }
  return n;
}

const args = process.argv.slice(2);
const argValue = name => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};

if (args.includes("--check-score")) {
  const minScore = readMinScore();
  finish(
    applyGates({
      errorCount: parseNumber(argValue("--errors"), "error count"),
      score: parseNumber(argValue("--check-score"), "score"),
      minScore,
      scanOutcome: argValue("--scan-outcome"),
    }),
  );
}

const minScore = readMinScore();
rmSync(reportPath, { force: true });
mkdirSync(dirname(reportPath), { recursive: true });

const run = spawnSync(
  "npx",
  [
    "-y",
    `react-doctor@${REACT_DOCTOR_VERSION}`,
    ".",
    "--json",
    "--json-out",
    reportPath,
  ],
  {
    cwd: webRoot,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, REACT_DOCTOR_NO_TELEMETRY: "1" },
  },
);

if (!existsSync(reportPath)) {
  scanFailure(
    run.stderr?.trim() || run.error?.message || "no report was written",
  );
}

let report;
try {
  report = JSON.parse(readFileSync(reportPath, "utf8"));
} catch (e) {
  scanFailure(`report is not valid JSON (${e.message})`);
}
if (!report || typeof report !== "object") {
  scanFailure("report is empty");
}
if (report.ok === false || report.error) {
  const err = report.error;
  scanFailure(
    (typeof err === "string" ? err : err?.message) ||
      run.stderr?.trim() ||
      "report is not ok",
  );
}

if (!report.summary || typeof report.summary.errorCount !== "number") {
  scanFailure("report has no summary");
}

for (const d of report.diagnostics ?? []) {
  const mark = d.severity === "error" ? "✖" : "⚠";
  console.log(
    `${mark} ${d.title}  ${d.plugin}/${d.rule}  ${d.filePath}:${d.line}`,
  );
}
const { errorCount, warningCount, score, scoreLabel } = report.summary;
console.log(
  `Score: ${typeof score === "number" ? score : "n/a"} ${scoreLabel ?? ""}  errors ${errorCount}  warnings ${warningCount}`,
);

finish(applyGates({ errorCount, score, minScore }), reportPath);
