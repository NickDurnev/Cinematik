const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

/**
 * Throws unless the database is a local `*_test` database.
 * The integration suite truncates every table, so it must never reach another database.
 */
export function assertTestDatabase(env: {
  DB_HOST?: string;
  DB_NAME?: string;
}): void {
  if (!LOCAL_HOSTS.includes(env.DB_HOST ?? "")) {
    throw new Error(
      "Refusing to run integration tests: DB_HOST must be localhost or 127.0.0.1",
    );
  }
  if (!(env.DB_NAME ?? "").endsWith("_test")) {
    throw new Error(
      "Refusing to run integration tests: DB_NAME must end with _test",
    );
  }
}
