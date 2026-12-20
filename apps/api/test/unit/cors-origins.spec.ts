import { corsOrigins, FIXED_CORS_ORIGINS } from "@/cors-origins";

describe("corsOrigins", () => {
  it("should return the fixed origins when no client URL is set", () => {
    expect(corsOrigins()).toEqual(FIXED_CORS_ORIGINS);
  });

  it("should add the client URL when it is set", () => {
    expect(corsOrigins("http://localhost:3100")).toEqual([
      ...FIXED_CORS_ORIGINS,
      "http://localhost:3100",
    ]);
  });

  it("should not duplicate an origin that is already listed", () => {
    expect(corsOrigins("http://localhost:3000")).toEqual(FIXED_CORS_ORIGINS);
  });

  it("should ignore an empty client URL", () => {
    expect(corsOrigins("")).toEqual(FIXED_CORS_ORIGINS);
  });
});
