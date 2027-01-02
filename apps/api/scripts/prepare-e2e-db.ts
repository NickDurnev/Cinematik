/**
 * Prepares the TEST database for the browser suite (e2e/).
 * Run from apps/api: STAGE=test ts-node -r tsconfig-paths/register scripts/prepare-e2e-db.ts
 * Reuses the integration suite setup: loads .env.stage.test, refuses unless STAGE
 * is "test" and the database is a local `*_test` one, and applies the migrations.
 * Then empties every table and creates the confirmed users Alice and Bob.
 * With `--with-carol` it also creates the confirmed user Carol, who has no pair.
 */
import { drizzle } from "drizzle-orm/node-postgres";

import { users } from "@/auth/schema";

import globalSetup from "../test/global-setup";
import { createTestPool, resetDatabase } from "../test/helpers/database.helper";
import { hashSeedPassword, SEED_USERS } from "./seed-users";

// A third user for the browser suite only; the local seed does not create her.
const CAROL = { name: "Carol", email: "carol@example.com" } as const;

async function main() {
  await globalSetup();
  await resetDatabase();

  const seedUsers = process.argv.includes("--with-carol")
    ? [...SEED_USERS, CAROL]
    : SEED_USERS;

  const pool = createTestPool();
  try {
    const password = await hashSeedPassword();
    await drizzle(pool)
      .insert(users)
      .values(
        seedUsers.map(({ name, email }) => ({
          name,
          email,
          password,
          picture: "",
          email_confirmed: true,
          email_confirmed_once: true,
        })),
      );
  } finally {
    await pool.end();
  }
  console.log(`prepare-e2e-db: ${seedUsers.length} users created`);
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
