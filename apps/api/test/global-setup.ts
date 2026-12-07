import * as dotenv from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

import { assertTestDatabase } from "./helpers/assert-test-database";

/**
 * Runs once before the integration suite (jest cwd is apps/api).
 * Loads the test env file, refuses any database that is not a local `*_test` one,
 * and applies the Drizzle migrations.
 */
export default async function globalSetup(): Promise<void> {
  // dotenv does not override variables already set in the shell.
  dotenv.config({ path: ".env.stage.test", quiet: true });

  if (process.env.STAGE !== "test") {
    throw new Error("Refusing to run integration tests: STAGE must be test");
  }
  assertTestDatabase(process.env);

  const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  try {
    await pool.query("SELECT 1").catch((error: Error & { code?: string }) => {
      // A refused connection is an AggregateError with an empty message; name the cause.
      throw new Error(
        `Cannot connect to the test database (${error.code ?? error.message}). Run make db-test.`,
      );
    });
    await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  } finally {
    await pool.end();
  }
}
