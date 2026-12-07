import * as request from "supertest";

import { createTestApp, TestApp } from "../helpers/app.helper";
import { AuthHelper } from "../helpers/auth.helper";
import { resetDatabase } from "../helpers/database.helper";

const LIBRARY_MOVIE = {
  idb_id: 1001,
  poster_path: "/fake-movie-1.jpg",
  category: "favorites",
  title: "Fake Movie 1",
  vote_average: "7",
  genres: [{ id: 28, name: "Action" }],
  release_date: "2020-01-01",
  overview: "Overview of fake movie 1",
};

describe("Profile API (e2e)", () => {
  let t: TestApp;
  let authHelper: AuthHelper;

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

    // https://github.com/NickDurnev/Cinematik/issues/12
    it.failing("should delete a user who has a review and a library movie", async () => {
      const { accessToken, credentials } =
        await authHelper.createConfirmedUser();
      const auth = { Authorization: `Bearer ${accessToken}` };

      await request(t.app.getHttpServer())
        .post("/reviews")
        .set(auth)
        .send({ text: "A review long enough to pass.", rating: "5" })
        .expect(201);
      await request(t.app.getHttpServer())
        .post("/movies")
        .set(auth)
        .send(LIBRARY_MOVIE)
        .expect(201);

      await request(t.app.getHttpServer())
        .delete("/profile")
        .set(auth)
        .expect(200);

      await request(t.app.getHttpServer())
        .post("/auth/signin")
        .send(credentials)
        .expect(401);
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
