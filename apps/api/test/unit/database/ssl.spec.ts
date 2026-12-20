import { buildSslOptions } from "@/database/ssl";

const CA = "-----BEGIN CERTIFICATE-----\nabc";
const BLANK_CAS = [undefined, "", "  \n"];

describe("buildSslOptions", () => {
  it.each([
    ["localhost", "local"],
    ["127.0.0.1", "test"],
    ["db.example.com", "prod"],
    ["db.example.com", "dev"],
    ["localhost", "prod"],
    [undefined, undefined],
  ])("should return strict SSL options when a CA is given (host %s, stage %s)", (host, stage) => {
    expect(buildSslOptions(CA, { host, stage })).toEqual({
      ca: CA,
      rejectUnauthorized: true,
    });
  });

  it.each([
    "localhost",
    "127.0.0.1",
  ])("should return false when the CA is blank, the host is %s and the stage is local or test", host => {
    for (const ca of BLANK_CAS) {
      expect(buildSslOptions(ca, { host, stage: "local" })).toBe(false);
      expect(buildSslOptions(ca, { host, stage: "test" })).toBe(false);
    }
  });

  it.each([
    "local",
    "test",
    "dev",
    "prod",
    undefined,
  ])("should throw when the CA is blank and the host is remote (stage %s)", stage => {
    for (const ca of BLANK_CAS) {
      expect(() =>
        buildSslOptions(ca, { host: "db.example.com", stage }),
      ).toThrow("DATABASE_SSL_CA");
    }
  });

  it("should throw when the CA is blank, the host is localhost and the stage is prod", () => {
    for (const ca of BLANK_CAS) {
      expect(() =>
        buildSslOptions(ca, { host: "localhost", stage: "prod" }),
      ).toThrow("DATABASE_SSL_CA");
    }
  });

  it("should throw when the CA is blank and the host is undefined", () => {
    for (const ca of BLANK_CAS) {
      expect(() =>
        buildSslOptions(ca, { host: undefined, stage: "local" }),
      ).toThrow("DATABASE_SSL_CA");
    }
  });

  it("should keep the host and the stage out of the error message when it throws", () => {
    let message = "";
    try {
      buildSslOptions("", { host: "db.example.com", stage: "dev" });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("DATABASE_SSL_CA");
    expect(message).not.toMatch(/db\.example\.com|dev/);
  });
});
