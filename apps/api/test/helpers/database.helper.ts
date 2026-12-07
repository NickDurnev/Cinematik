import { Pool } from "pg";

import { assertTestDatabase } from "./assert-test-database";

/** A new pool on the test database (env loaded by test/global-setup.ts). */
export function createTestPool(): Pool {
  assertTestDatabase(process.env);
  return new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
}

/** Empties every table of schema `public` and resets the identity sequences. */
export async function resetDatabase(): Promise<void> {
  const pool = createTestPool();
  try {
    const { rows } = await pool.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public'",
    );
    if (rows.length === 0) {
      return;
    }
    const tables = rows
      .map(({ tablename }) => `"public"."${tablename.replace(/"/g, '""')}"`)
      .join(", ");
    await pool.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
  } finally {
    await pool.end();
  }
}
