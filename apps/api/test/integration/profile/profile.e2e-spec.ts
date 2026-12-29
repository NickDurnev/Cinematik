import * as request from "supertest";

import { createTestApp, TestApp } from "../../helpers/app.helper";
import { AuthHelper } from "../../helpers/auth.helper";
import { createTestPool, resetDatabase } from "../../helpers/database.helper";
import { TestDataFactory } from "../../helpers/test-data.factory";

describe("Profile API (e2e)", () => {
  let t: TestApp;
  let authHelper: AuthHelper;
  const factory = new TestDataFactory();

  beforeAll(async () => {
    await resetDatabase();
    t = await createTestApp();
    authHelper = new AuthHelper(t);
  });

  afterAll(async () => {
    await t?.close();
  });

  describe("GET /profile", () => {
    it("should return user profile when authenticated", async () => {
      const { accessToken, user } = await authHelper.createConfirmedUser();

      const response = await request(t.app.getHttpServer())
        .get("/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.data).toEqual(
        expect.objectContaining({
          id: user.id,
          email: user.email,
          name: user.name,
          email_confirmed: true,
          is_left_review: false,
        }),
      );
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer()).get("/profile").expect(401);
    });

    it("should return 401 with invalid token", async () => {
      await request(t.app.getHttpServer())
        .get("/profile")
        .set("Authorization", "Bearer invalid_token")
        .expect(401);
    });
  });

  describe("PATCH /profile", () => {
    it("should update user profile successfully", async () => {
      const { accessToken, user } = await authHelper.createConfirmedUser();

      const response = await request(t.app.getHttpServer())
        .patch("/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({ name: "Updated Name", email: user.email })
        .expect(200);

      expect(response.body.data).toEqual(
        expect.objectContaining({
          name: "Updated Name",
          email: user.email,
          email_confirmed: true,
        }),
      );
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer())
        .patch("/profile")
        .send({ name: "Updated Name", email: "someone@example.com" })
        .expect(401);
    });

    it("should reset email_confirmed and send a confirmation e-mail when the e-mail changes", async () => {
      const { accessToken, user, credentials } =
        await authHelper.createConfirmedUser();
      const newEmail = `new_${user.email}`;

      const response = await request(t.app.getHttpServer())
        .patch("/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({ name: user.name, email: newEmail })
        .expect(200);

      expect(response.body.data).toEqual(
        expect.objectContaining({ email: newEmail, email_confirmed: false }),
      );
      const token = t.email.lastToken(newEmail, "confirm");

      await request(t.app.getHttpServer())
        .post("/auth/signin")
        .send({ email: newEmail, password: credentials.password })
        .expect(401);

      await authHelper.confirmEmail(token);
      await authHelper.signIn(newEmail, credentials.password);
    });
  });

  describe("DELETE /profile", () => {
    it("should delete user profile successfully", async () => {
      const { accessToken, credentials } =
        await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .delete("/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      await request(t.app.getHttpServer())
        .post("/auth/signin")
        .send(credentials)
        .expect(401);
    });

    describe("a user who has a review and a library movie", () => {
      let auth: { Authorization: string };
      let credentials: { email: string; password: string };
      let userId: string;
      let reviewId: string;
      let movieId: string;

      beforeAll(async () => {
        const created = await authHelper.createConfirmedUser();
        credentials = created.credentials;
        userId = created.user.id;
        auth = { Authorization: `Bearer ${created.accessToken}` };

        const review = await request(t.app.getHttpServer())
          .post("/reviews")
          .set(auth)
          .send({ text: "A review long enough to pass.", rating: "5" })
          .expect(201);
        reviewId = review.body.data.id;
        const movie = await request(t.app.getHttpServer())
          .post("/movies")
          .set(auth)
          .send(factory.createTestMovie())
          .expect(201);
        movieId = movie.body.data.id;
        expect(reviewId).toEqual(expect.any(String));
        expect(movieId).toEqual(expect.any(String));
      });

      it("should be deleted with its review and its library", async () => {
        await request(t.app.getHttpServer())
          .delete("/profile")
          .set(auth)
          .expect(200);

        await request(t.app.getHttpServer())
          .post("/auth/signin")
          .send(credentials)
          .expect(401);

        const pool = createTestPool();
        try {
          const reviews = await pool.query(
            "SELECT id FROM reviews WHERE user_id = $1",
            [userId],
          );
          const movies = await pool.query(
            "SELECT id FROM movies WHERE user_id = $1",
            [userId],
          );
          expect(reviews.rows).toEqual([]);
          expect(movies.rows).toEqual([]);

          // The rows themselves are gone, not kept with a null user id.
          const reviewRows = await pool.query(
            "SELECT id FROM reviews WHERE id = $1",
            [reviewId],
          );
          const movieRows = await pool.query(
            "SELECT id FROM movies WHERE id = $1",
            [movieId],
          );
          expect(reviewRows.rows).toEqual([]);
          expect(movieRows.rows).toEqual([]);
        } finally {
          await pool.end();
        }
      });
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer()).delete("/profile").expect(401);
    });
  });

  describe("GET /users/search", () => {
    it("should search users by name", async () => {
      await authHelper.createConfirmedUser({ name: "John Doe" });
      const { accessToken } = await authHelper.createConfirmedUser();

      const response = await request(t.app.getHttpServer())
        .get("/users/search")
        .query({ query: "john" })
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.data).toEqual([
        expect.objectContaining({ name: "John Doe" }),
      ]);
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer())
        .get("/users/search")
        .query({ query: "John" })
        .expect(401);
    });

    it("should return empty array for non-matching query", async () => {
      const { accessToken } = await authHelper.createConfirmedUser();

      const response = await request(t.app.getHttpServer())
        .get("/users/search")
        .query({ query: "NonExistentUser123456" })
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.data).toEqual([]);
    });
  });
});
