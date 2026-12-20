/**
 * The two confirmed users that the local seed (seed-local.ts) and the browser
 * suite database script (prepare-e2e-db.ts) create.
 */
import * as bcrypt from "bcrypt";

export const SEED_PASSWORD = "Password123";

export const SEED_USERS = [
  { name: "Alice", email: "alice@example.com" },
  { name: "Bob", email: "bob@example.com" },
] as const;

/** A bcrypt hash of SEED_PASSWORD with a new salt. */
export async function hashSeedPassword(): Promise<string> {
  const salt = await bcrypt.genSalt();
  return bcrypt.hash(SEED_PASSWORD, salt);
}
