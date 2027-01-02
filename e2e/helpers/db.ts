import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const ROOT = resolve(__dirname, "../..");

/**
 * Empties the test database and creates Alice and Bob, and Carol with
 * `withCarol` (apps/api/scripts/prepare-e2e-db.ts, which refuses any database
 * that is not a local `*_test` one).
 */
export function resetDb({ withCarol = false } = {}): void {
  const args = ["run", "db:e2e:prepare", "-w", "cinematik-api"];
  if (withCarol) {
    args.push("--", "--with-carol");
  }
  execFileSync("npm", args, {
    cwd: ROOT,
    stdio: "inherit",
  });
}
