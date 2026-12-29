import * as request from "supertest";

import { createTestApp, TestApp } from "../../helpers/app.helper";
import { AuthHelper } from "../../helpers/auth.helper";
import { resetDatabase } from "../../helpers/database.helper";
import { TestDataFactory } from "../../helpers/test-data.factory";

describe("Auth API (e2e)", () => {
  let t: TestApp;
  let authHelper: AuthHelper;
  const testDataFactory = new TestDataFactory();

  beforeAll(async () => {
    await resetDatabase();
    t = await createTestApp();
    authHelper = new AuthHelper(t);
  });

  afterAll(async () => {
    await t?.close();
  });

  describe("POST /auth/signup", () => {
    it("should register a new user successfully", async () => {
      const userData = testDataFactory.createTestUser();

      const response = await request(t.app.getHttpServer())
        .post("/auth/signup")
        .send(userData)
        .expect(201);

      expect(response.body.data.tokens).toEqual(
        expect.objectContaining({
          access_token: expect.any(String),
          refresh_token: expect.any(String),
        }),
      );
      expect(response.body.data.user).toEqual(
        expect.objectContaining({
          email: userData.email,
          name: userData.name,
          email_confirmed: false,
        }),
      );
      expect(t.email.lastToken(userData.email, "confirm")).toEqual(
        expect.any(String),
      );
    });

    it("should return 400 for invalid email format", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/signup")
        .send({
          name: "Test User",
          email: "invalid-email",
          password: "Password123!",
        })
        .expect(400);
    });

    it("should return the validation message when the name is too short", async () => {
      const response = await request(t.app.getHttpServer())
        .post("/auth/signup")
        .send({
          name: "A",
          email: "short-name@example.com",
          password: "Password123!",
        })
        .expect(400);

      expect(response.body.code).toBe(400);
      expect(response.body.message).toContain("name");
    });

    it("should accept a name of 40 characters", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/signup")
        .send({
          name: "a".repeat(40),
          email: "name-40@example.com",
          password: "Password123!",
        })
        .expect(201);
    });

    it("should return 400 naming the field for a name of 41 characters", async () => {
      const response = await request(t.app.getHttpServer())
        .post("/auth/signup")
        .send({
          name: "a".repeat(41),
          email: "name-41@example.com",
          password: "Password123!",
        })
        .expect(400);

      expect(response.body.message).toContain("name");
    });

    it("should return 400 for weak password", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/signup")
        .send({
          name: "Test User",
          email: "weak-password@example.com",
          password: "123",
        })
        .expect(400);
    });

    it("should return 409 for duplicate email", async () => {
      const userData = testDataFactory.createTestUser();

      await request(t.app.getHttpServer())
        .post("/auth/signup")
        .send(userData)
        .expect(201);

      await request(t.app.getHttpServer())
        .post("/auth/signup")
        .send(userData)
        .expect(409);
    });
  });

  describe("POST /auth/signin", () => {
    it("should login successfully with valid credentials", async () => {
      const { credentials, user } = await authHelper.createConfirmedUser();

      const response = await request(t.app.getHttpServer())
        .post("/auth/signin")
        .send(credentials)
        .expect(200);

      expect(response.body.data.tokens).toEqual(
        expect.objectContaining({
          access_token: expect.any(String),
          refresh_token: expect.any(String),
        }),
      );
      expect(response.body.data.user).toEqual(
        expect.objectContaining({
          id: user.id,
          email: credentials.email,
          email_confirmed: true,
        }),
      );
    });

    it("should return 401 when the e-mail is not confirmed", async () => {
      const userData = testDataFactory.createTestUser();
      await authHelper.signUp(userData);

      await request(t.app.getHttpServer())
        .post("/auth/signin")
        .send({ email: userData.email, password: userData.password })
        .expect(401);
    });

    it("should return 401 for invalid email", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/signin")
        .send({
          email: "nonexistent@example.com",
          password: "Password123!",
        })
        .expect(401);
    });

    it("should return 401 for invalid password", async () => {
      const { credentials } = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/auth/signin")
        .send({ email: credentials.email, password: "WrongPassword123!" })
        .expect(401);
    });
  });

  describe("POST /auth/refresh", () => {
    it("should return an access token that works on GET /profile", async () => {
      const { refreshToken, user } = await authHelper.createConfirmedUser();

      const response = await request(t.app.getHttpServer())
        .post("/auth/refresh")
        .send({ refresh_token: refreshToken })
        .expect(200);

      const accessToken = response.body.data.access_token;
      expect(accessToken).toEqual(expect.any(String));
      expect(response.body.data.access_token_expires).toBe(3600);

      const profile = await request(t.app.getHttpServer())
        .get("/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);
      expect(profile.body.data.id).toBe(user.id);
    });

    it("should return 401 for an invalid refresh token", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/refresh")
        .send({ refresh_token: "dummy_token" })
        .expect(401);
    });
  });

  describe("POST /auth/forgot-password", () => {
    it("should accept password reset request for existing email", async () => {
      const { credentials } = await authHelper.createConfirmedUser();

      const response = await request(t.app.getHttpServer())
        .post("/auth/forgot-password")
        .send({ email: credentials.email })
        .expect(200);

      expect(response.body.data.success).toBe(true);
      expect(response.body.message).toEqual(expect.any(String));
      expect(t.email.lastToken(credentials.email, "forgot-password")).toEqual(
        expect.any(String),
      );
    });

    it("should return 404 for an unknown email", async () => {
      const response = await request(t.app.getHttpServer())
        .post("/auth/forgot-password")
        .send({ email: "nonexistent@example.com" })
        .expect(404);

      expect(response.body.message).toEqual(expect.any(String));
    });
  });
});
