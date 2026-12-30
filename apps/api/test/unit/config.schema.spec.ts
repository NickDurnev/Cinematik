import { configValidationSchema } from "@/config.schema";

const base = {
  STAGE: "local",
  DB_USER: "u",
  DB_PASSWORD: "p",
  DB_HOST: "localhost",
  DB_PORT: "5433",
  DB_NAME: "n",
  JWT_SECRET: "s",
  RESEND_API_KEY: "r",
  CLIENT_APP_BASE_URL: "http://localhost:3000",
  TMDB_API_KEY: "t",
};

describe("configValidationSchema", () => {
  it("should accept a config without DATABASE_SSL_CA when the host is local and the stage is local", () => {
    expect(configValidationSchema.safeParse(base).success).toBe(true);
  });

  it("should accept a remote host when DATABASE_SSL_CA is set", () => {
    const result = configValidationSchema.safeParse({
      ...base,
      STAGE: "prod",
      DB_HOST: "db.example.com",
      DATABASE_SSL_CA: "-----BEGIN CERTIFICATE-----\nabc",
    });
    expect(result.success).toBe(true);
  });

  it.each([
    ["a remote host", { DB_HOST: "db.example.com" }],
    ["stage prod on localhost", { STAGE: "prod" }],
    [
      "a blank CA on a remote host",
      { DB_HOST: "db.example.com", DATABASE_SSL_CA: "  " },
    ],
  ])("should reject the config when DATABASE_SSL_CA is missing for %s", (_name, overrides) => {
    const result = configValidationSchema.safeParse({ ...base, ...overrides });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["DATABASE_SSL_CA"]);
  });
});

describe("configValidationSchema TMDB_BASE_URL", () => {
  it("should accept a config without TMDB_BASE_URL", () => {
    expect(configValidationSchema.safeParse(base).success).toBe(true);
  });

  it("should accept a config with TMDB_BASE_URL", () => {
    const result = configValidationSchema.safeParse({
      ...base,
      TMDB_BASE_URL: "http://localhost:8091",
    });
    expect(result.success).toBe(true);
  });
});

describe("configValidationSchema PORT", () => {
  it.each([
    ["unset", undefined, 8080],
    ["empty", "", 8080],
    ["a number string", "8090", 8090],
  ])("should read PORT when it is %s", (_label, port, expected) => {
    const result = configValidationSchema.safeParse({ ...base, PORT: port });
    expect(result.success).toBe(true);
    expect(result.data?.PORT).toBe(expected);
  });
});

describe("configValidationSchema GOOGLE_CLIENT_ID", () => {
  it.each([
    ["missing", {}],
    ["empty", { GOOGLE_CLIENT_ID: "" }],
    ["set", { GOOGLE_CLIENT_ID: "id.apps.googleusercontent.com" }],
  ])("should accept the config when GOOGLE_CLIENT_ID is %s", (_name, overrides) => {
    expect(
      configValidationSchema.safeParse({ ...base, ...overrides }).success,
    ).toBe(true);
  });
});

describe("configValidationSchema GOOGLE_CLIENT_SECRET", () => {
  it.each([
    ["missing", {}],
    ["empty", { GOOGLE_CLIENT_SECRET: "" }],
    ["set", { GOOGLE_CLIENT_SECRET: "client-secret" }],
  ])("should accept the config when GOOGLE_CLIENT_SECRET is %s", (_name, overrides) => {
    const result = configValidationSchema.safeParse({ ...base, ...overrides });
    expect(result.success).toBe(true);
    expect(result.data?.GOOGLE_CLIENT_SECRET).toBe(
      (overrides as { GOOGLE_CLIENT_SECRET?: string }).GOOGLE_CLIENT_SECRET,
    );
  });

  it("should refuse the config when GOOGLE_CLIENT_SECRET is not a string", () => {
    expect(
      configValidationSchema.safeParse({ ...base, GOOGLE_CLIENT_SECRET: 42 })
        .success,
    ).toBe(false);
  });
});
