import * as request from "supertest";

import EmailService from "@/common/services/email.service";
import { TMDBService } from "@/common/services/tmdb.service";

import { createTestApp, TestApp } from "../../helpers/app.helper";
import { assertTestDatabase } from "../../helpers/assert-test-database";
import { AuthHelper } from "../../helpers/auth.helper";
import { createTestPool, resetDatabase } from "../../helpers/database.helper";

async function query<T>(sql: string): Promise<T[]> {
  const pool = createTestPool();
  try {
    const result = await pool.query(sql);
    return result.rows as T[];
  } finally {
    await pool.end();
  }
}

describe("assertTestDatabase", () => {
  it("accepts localhost and a *_test database", () => {
    expect(() =>
      assertTestDatabase({ DB_HOST: "localhost", DB_NAME: "cinematik_test" }),
    ).not.toThrow();
    expect(() =>
      assertTestDatabase({ DB_HOST: "127.0.0.1", DB_NAME: "x_test" }),
    ).not.toThrow();
  });

  it.each([
    [{ DB_HOST: "db.example.com", DB_NAME: "cinematik_test" }],
    [{ DB_HOST: "localhost", DB_NAME: "cinematik_local" }],
    [{ DB_HOST: "localhost", DB_NAME: "defaultdb" }],
    [{ DB_HOST: "localhost" }],
    [{ DB_NAME: "cinematik_test" }],
    [{ DB_HOST: "localhost.evil.com", DB_NAME: "cinematik_test" }],
  ])("refuses %j", env => {
    expect(() => assertTestDatabase(env)).toThrow(
      /^Refusing to run integration tests:/,
    );
  });
});

describe("harness", () => {
  let t: TestApp;

  beforeAll(async () => {
    await resetDatabase();
    t = await createTestApp();
  });

  afterAll(async () => {
    await t?.close();
  });

  it("has the migrated schema", async () => {
    const rows = await query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public'",
    );
    const tables = rows.map(row => row.tablename);
    expect(tables).toEqual(
      expect.arrayContaining(["users", "pairs", "swipes", "user_tokens"]),
    );
  });

  it("injects the fakes", () => {
    expect(t.app.get(EmailService)).toBe(t.email);
    expect(t.app.get(TMDBService)).toBe(t.tmdb);
  });

  it("answers in the production envelope", async () => {
    const res = await request(t.app.getHttpServer()).get("/movies").expect(401);
    expect(res.body).toMatchObject({ data: null, status: "error" });
  });

  it("creates a confirmed user who can sign in", async () => {
    const u = await new AuthHelper(t).createConfirmedUser();
    expect(u.accessToken).toEqual(expect.any(String));
    expect(t.email.lastToken(u.credentials.email, "confirm")).toEqual(
      expect.any(String),
    );
  });

  it("resetDatabase empties every table", async () => {
    await new AuthHelper(t).createConfirmedUser();
    await resetDatabase();
    const tables = await query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public'",
    );
    expect(tables.length).toBeGreaterThan(0);
    for (const { tablename } of tables) {
      const [{ count }] = await query<{ count: string }>(
        `SELECT count(*) AS count FROM "public"."${tablename.replace(/"/g, '""')}"`,
      );
      expect({ table: tablename, count: Number(count) }).toEqual({
        table: tablename,
        count: 0,
      });
    }
  });
});
