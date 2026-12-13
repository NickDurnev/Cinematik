/** The users that `resetDb()` creates (apps/api/scripts/seed-users.ts). */
export interface E2EUser {
  name: string;
  email: string;
  password: string;
}

export const USERS = {
  alice: { name: "Alice", email: "alice@example.com", password: "Password123" },
  bob: { name: "Bob", email: "bob@example.com", password: "Password123" },
} as const satisfies Record<string, E2EUser>;
