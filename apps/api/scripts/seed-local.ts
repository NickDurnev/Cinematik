/**
 * Seeds two confirmed users into the LOCAL database.
 * Run from apps/api: STAGE=local ts-node -r tsconfig-paths/register scripts/seed-local.ts
 * Refuses to run unless STAGE is "local", DB_HOST is localhost or 127.0.0.1,
 * and DB_NAME is "cinematik_local".
 * Idempotent: a second run changes nothing.
 */
import * as bcrypt from "bcrypt";
import * as dotenv from "dotenv";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { users } from "@/auth/schema";

const SEED_PASSWORD = "Password123";
const SEED_USERS = [
  { name: "Alice", email: "alice@example.com" },
  { name: "Bob", email: "bob@example.com" },
];

async function main() {
  if (process.env.STAGE !== "local") {
    throw new Error("seed-local: STAGE must be 'local'; refusing to run");
  }
  // Same precedence as Nest: variables already in the environment win over the file.
  dotenv.config({ path: ".env.stage.local" });

  const host = process.env.DB_HOST;
  if (host !== "localhost" && host !== "127.0.0.1") {
    throw new Error(
      "seed-local: DB_HOST must be localhost or 127.0.0.1; refusing to run",
    );
  }

  if (process.env.DB_NAME !== "cinematik_local") {
    throw new Error(
      "seed-local: DB_NAME must be 'cinematik_local'; refusing to run",
    );
  }

  const pool = new Pool({
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    host,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    ssl: false,
  });
  const db = drizzle(pool);

  try {
    for (const { name, email } of SEED_USERS) {
      const [existing] = await db
        .select()
        .from(users)
        .where(eq(users.email, email));

      if (!existing) {
        const salt = await bcrypt.genSalt();
        const password = await bcrypt.hash(SEED_PASSWORD, salt);
        await db.insert(users).values({
          name,
          email,
          password,
          picture: "",
          email_confirmed: true,
        });
        console.log(`created: ${email}`);
        continue;
      }

      const passwordOk =
        !!existing.password &&
        (await bcrypt.compare(SEED_PASSWORD, existing.password));
      if (passwordOk && existing.email_confirmed) {
        console.log(`unchanged: ${email}`);
        continue;
      }

      const salt = await bcrypt.genSalt();
      const password = await bcrypt.hash(SEED_PASSWORD, salt);
      await db
        .update(users)
        .set({ password, email_confirmed: true })
        .where(eq(users.email, email));
      console.log(`updated: ${email}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
