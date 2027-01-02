import { JwtService } from "@nestjs/jwt";
import * as request from "supertest";

import { createTestApp, TestApp } from "../../helpers/app.helper";
import { AuthHelper } from "../../helpers/auth.helper";
import { createTestPool, resetDatabase } from "../../helpers/database.helper";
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
      expect(response.body.data.user).not.toHaveProperty(
        "email_confirmed_once",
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

    it("should return 401 when the body holds an access token", async () => {
      const { accessToken } = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/auth/refresh")
        .send({ refresh_token: accessToken })
        .expect(401);
    });

    it("should return 401 when the user of the refresh token was deleted", async () => {
      const { accessToken, refreshToken } =
        await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .delete("/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      await request(t.app.getHttpServer())
        .post("/auth/refresh")
        .send({ refresh_token: refreshToken })
        .expect(401);
    });
  });

  describe("token types", () => {
    it("should return 401 on GET /profile when the Bearer token is a refresh token", async () => {
      const { refreshToken } = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .get("/profile")
        .set("Authorization", `Bearer ${refreshToken}`)
        .expect(401);
    });

    it("should accept a token without a type on GET /profile and on POST /auth/refresh", async () => {
      const { user } = await authHelper.createConfirmedUser();
      const untyped = t.app
        .get(JwtService)
        .sign({ id: user.id, name: user.name, email: user.email });

      const profile = await request(t.app.getHttpServer())
        .get("/profile")
        .set("Authorization", `Bearer ${untyped}`)
        .expect(200);
      expect(profile.body.data.id).toBe(user.id);

      const refreshed = await request(t.app.getHttpServer())
        .post("/auth/refresh")
        .send({ refresh_token: untyped })
        .expect(200);
      expect(refreshed.body.data.access_token).toEqual(expect.any(String));
    });
  });

  describe("POST /auth/social", () => {
    let codeCount = 0;
    /** Registers a new sign-in code with the fake Google service. */
    const googleCode = (profile: {
      email: string;
      name?: string;
      picture?: string | null;
      authoritative?: boolean;
    }): string => {
      codeCount += 1;
      const code = `google-code-${codeCount}`;
      t.google.accept(code, {
        email: profile.email,
        name: profile.name ?? "Google User",
        picture: profile.picture ?? "https://example.com/google.jpg",
        authoritative: profile.authoritative,
      });
      return code;
    };

    it("should create a confirmed account that works on GET /profile when the e-mail is new", async () => {
      const email = "google-new@example.com";
      const code = googleCode({ email, name: "Google New" });

      const response = await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code })
        .expect(201);

      expect(response.body.data.user).toEqual(
        expect.objectContaining({
          email,
          name: "Google New",
          picture: "https://example.com/google.jpg",
          email_confirmed: true,
        }),
      );

      const profile = await request(t.app.getHttpServer())
        .get("/profile")
        .set(
          "Authorization",
          `Bearer ${response.body.data.tokens.access_token}`,
        )
        .expect(200);
      expect(profile.body.data.id).toBe(response.body.data.user.id);
    });

    it("should sign in to the existing account when its e-mail is confirmed", async () => {
      const { user, credentials } = await authHelper.createConfirmedUser();
      const code = googleCode({
        email: credentials.email,
        name: "Another Name",
      });

      const response = await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code })
        .expect(201);

      expect(response.body.data.user).toEqual(
        expect.objectContaining({
          id: user.id,
          name: user.name,
          email_confirmed: true,
        }),
      );

      // The password still signs in to the same account.
      const signIn = await authHelper.signIn(
        credentials.email,
        credentials.password,
      );
      expect(signIn.user.id).toBe(user.id);
    });

    it("should replace the account and its library when its e-mail is not confirmed", async () => {
      const userData = testDataFactory.createTestUser();
      const old = await authHelper.signUp(userData);
      const oldAuth = { Authorization: `Bearer ${old.accessToken}` };
      await request(t.app.getHttpServer())
        .post("/movies")
        .set(oldAuth)
        .send(testDataFactory.createTestMovie())
        .expect(201);

      const response = await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code: googleCode({ email: userData.email }) })
        .expect(201);

      expect(response.body.data.user.id).not.toBe(old.user.id);
      expect(response.body.data.user).toEqual(
        expect.objectContaining({
          email: userData.email,
          email_confirmed: true,
        }),
      );
      await request(t.app.getHttpServer())
        .get("/profile")
        .set(oldAuth)
        .expect(401);

      const pool = createTestPool();
      try {
        const movies = await pool.query(
          "SELECT id FROM movies WHERE user_id = $1",
          [old.user.id],
        );
        expect(movies.rows).toEqual([]);
      } finally {
        await pool.end();
      }
    });

    it("should return 409 and keep the account when it waits for the confirmation of a new e-mail", async () => {
      const { accessToken, user, credentials } =
        await authHelper.createConfirmedUser();
      const auth = { Authorization: `Bearer ${accessToken}` };
      await request(t.app.getHttpServer())
        .post("/movies")
        .set(auth)
        .send(testDataFactory.createTestMovie())
        .expect(201);
      const newEmail = `pending.change.${Date.now()}@gmail.com`;
      await request(t.app.getHttpServer())
        .patch("/profile")
        .set(auth)
        .send({
          name: user.name,
          email: newEmail,
          currentPassword: credentials.password,
        })
        .expect(200);

      await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code: googleCode({ email: newEmail }) })
        .expect(409);

      const profile = await request(t.app.getHttpServer())
        .get("/profile")
        .set(auth)
        .expect(200);
      expect(profile.body.data).toEqual(
        expect.objectContaining({
          id: user.id,
          email: newEmail,
          email_confirmed: false,
        }),
      );
      const pool = createTestPool();
      try {
        const movies = await pool.query(
          "SELECT id FROM movies WHERE user_id = $1",
          [user.id],
        );
        expect(movies.rows).toHaveLength(1);
      } finally {
        await pool.end();
      }
    });

    it("should return 409 and keep the account when it exists and Google does not manage the address", async () => {
      const { user, credentials } = await authHelper.createConfirmedUser();
      const code = googleCode({
        email: credentials.email,
        name: "Another Name",
        authoritative: false,
      });

      await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code })
        .expect(409);

      const signIn = await authHelper.signIn(
        credentials.email,
        credentials.password,
      );
      expect(signIn.user).toEqual(
        expect.objectContaining({ id: user.id, name: user.name }),
      );
    });

    it("should create an account when the e-mail is new and Google does not manage the address", async () => {
      const email = "google-other-domain@example.com";

      const response = await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code: googleCode({ email, authoritative: false }) })
        .expect(201);

      expect(response.body.data.user).toEqual(
        expect.objectContaining({ email, email_confirmed: true }),
      );
    });

    it("should sign in to the same account at a second Google sign-in when Google does not manage the address", async () => {
      const email = "google-repeat-other-domain@example.com";

      const first = await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code: googleCode({ email, authoritative: false }) })
        .expect(201);
      const second = await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code: googleCode({ email, authoritative: false }) })
        .expect(201);

      expect(second.body.data.user.id).toBe(first.body.data.user.id);
    });

    it("should return 401 when the Google code does not verify", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code: "not-a-registered-code" })
        .expect(401);
    });

    it("should return 400 when the body has no code", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({})
        .expect(400);
    });

    it("should return 400 when the body has an id_token instead of a code", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ id_token: "x" })
        .expect(400);
    });

    it("should return 400 when the code is empty", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code: "" })
        .expect(400);
    });

    it("should return 400 when the code is longer than 2048 characters", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code: "a".repeat(2049) })
        .expect(400);
    });

    it("should check a code of 2048 characters with Google", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code: "a".repeat(2048) })
        .expect(401);
    });

    it("should return 400 when the body is a name, e-mail and picture", async () => {
      await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({
          name: "Google User",
          email: "profile-body@example.com",
          picture: "https://example.com/google.jpg",
        })
        .expect(400);
    });
  });

  describe("email_confirmed_once", () => {
    const confirmedOnce = async (userId: string): Promise<boolean> => {
      const pool = createTestPool();
      try {
        const result = await pool.query(
          "SELECT email_confirmed_once FROM users WHERE id = $1",
          [userId],
        );
        return result.rows[0].email_confirmed_once;
      } finally {
        await pool.end();
      }
    };

    it("should stay false when the e-mail of a new account is not confirmed", async () => {
      const signUp = await authHelper.signUp(testDataFactory.createTestUser());

      expect(await confirmedOnce(signUp.user.id)).toBe(false);
    });

    it("should become true when the e-mail is confirmed", async () => {
      const { user } = await authHelper.createConfirmedUser();

      expect(await confirmedOnce(user.id)).toBe(true);
    });

    it("should stay true when the profile e-mail changes", async () => {
      const { accessToken, user, credentials } =
        await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .patch("/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          name: user.name,
          email: `changed_${user.email}`,
          currentPassword: credentials.password,
        })
        .expect(200);

      expect(await confirmedOnce(user.id)).toBe(true);
    });

    it("should be true for an account created by Google sign-in", async () => {
      const code = "google-code-confirmed-once";
      t.google.accept(code, {
        email: "google-confirmed-once@example.com",
        name: "Google User",
        picture: null,
      });

      const response = await request(t.app.getHttpServer())
        .post("/auth/social")
        .send({ code })
        .expect(201);

      expect(await confirmedOnce(response.body.data.user.id)).toBe(true);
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
