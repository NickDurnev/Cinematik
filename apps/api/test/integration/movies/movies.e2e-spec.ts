import { randomUUID } from "node:crypto";

import * as request from "supertest";

import { CreateMovieDto } from "@/movies/dto";

import { createTestApp, TestApp } from "../../helpers/app.helper";
import { AuthHelper, ConfirmedUser } from "../../helpers/auth.helper";
import { resetDatabase } from "../../helpers/database.helper";
import { TestDataFactory } from "../../helpers/test-data.factory";

describe("Movies API (e2e)", () => {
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

  const bearer = (user: ConfirmedUser) => ({
    Authorization: `Bearer ${user.accessToken}`,
  });

  async function addMovie(
    user: ConfirmedUser,
    overrides?: Partial<CreateMovieDto>,
  ): Promise<{
    id: string;
    idb_id: number;
    category: string;
    media_type: string;
  }> {
    const response = await request(t.app.getHttpServer())
      .post("/movies")
      .set(bearer(user))
      .send(factory.createTestMovie(overrides))
      .expect(201);
    return response.body.data;
  }

  describe("GET /movies", () => {
    it("should return paginated movies", async () => {
      const user = await authHelper.createConfirmedUser();
      const movie = await addMovie(user);

      const response = await request(t.app.getHttpServer())
        .get("/movies")
        .query({ page: "1", category: "favorites" })
        .set(bearer(user))
        .expect(200);

      expect(response.body.data).toEqual([
        expect.objectContaining({ id: movie.id, user_id: user.user.id }),
      ]);
      expect(response.body.meta).toEqual({
        total: 1,
        page: 1,
        limit: 10,
        total_pages: 1,
      });
      expect(typeof response.body.data[0].vote_average).toBe("number");
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer())
        .get("/movies")
        .query({ page: "1", category: "favorites" })
        .expect(401);
    });

    it("should support pagination parameters", async () => {
      const user = await authHelper.createConfirmedUser();
      for (let i = 0; i < 11; i++) {
        await addMovie(user);
      }

      const response = await request(t.app.getHttpServer())
        .get("/movies")
        .query({ page: "2", category: "favorites" })
        .set(bearer(user))
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.meta).toEqual({
        total: 11,
        page: 2,
        limit: 10,
        total_pages: 2,
      });
    });

    it("should filter by category", async () => {
      const user = await authHelper.createConfirmedUser();
      await addMovie(user, { category: "favorites" });
      const watched = await addMovie(user, { category: "watched" });

      const response = await request(t.app.getHttpServer())
        .get("/movies")
        .query({ page: "1", category: "watched" })
        .set(bearer(user))
        .expect(200);

      expect(response.body.data).toEqual([
        expect.objectContaining({ id: watched.id, category: "watched" }),
      ]);
    });

    it("should return only the caller's entries", async () => {
      const owner = await authHelper.createConfirmedUser();
      const other = await authHelper.createConfirmedUser();
      await addMovie(owner);

      const response = await request(t.app.getHttpServer())
        .get("/movies")
        .query({ page: "1", category: "favorites" })
        .set(bearer(other))
        .expect(200);

      expect(response.body.data).toEqual([]);
      expect(response.body.meta.total).toBe(0);
    });
  });

  describe("POST /movies", () => {
    it("should create a new movie", async () => {
      const user = await authHelper.createConfirmedUser();
      const movieData = factory.createTestMovie();

      const response = await request(t.app.getHttpServer())
        .post("/movies")
        .set(bearer(user))
        .send(movieData)
        .expect(201);

      expect(response.body.data).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          user_id: user.user.id,
          idb_id: movieData.idb_id,
          title: movieData.title,
          category: movieData.category,
          genres: movieData.genres,
          release_date: movieData.release_date,
          overview: movieData.overview,
          media_type: "movie",
          vote_average: movieData.vote_average,
        }),
      );
      expect(typeof response.body.data.vote_average).toBe("number");
    });

    it("should store the media type tv when the body gives it", async () => {
      const user = await authHelper.createConfirmedUser();

      const response = await request(t.app.getHttpServer())
        .post("/movies")
        .set(bearer(user))
        .send(factory.createTestMovie({ media_type: "tv" }))
        .expect(201);

      expect(response.body.data.media_type).toBe("tv");
    });

    it("should return 400 when the media type is not movie or tv", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/movies")
        .set(bearer(user))
        .send({ ...factory.createTestMovie(), media_type: "book" })
        .expect(400);
    });

    it("should return 400 when the media type is null", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/movies")
        .set(bearer(user))
        .send({ ...factory.createTestMovie(), media_type: null })
        .expect(400);
    });

    it("should return 400 when the title is longer than 255 characters", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/movies")
        .set(bearer(user))
        .send(factory.createTestMovie({ title: "a".repeat(256) }))
        .expect(400);
    });

    it("should return a vote_average of 0 as the number 0", async () => {
      const user = await authHelper.createConfirmedUser();

      const response = await request(t.app.getHttpServer())
        .post("/movies")
        .set(bearer(user))
        .send(factory.createTestMovie({ vote_average: 0 }))
        .expect(201);

      expect(response.body.data.vote_average).toBe(0);
    });

    it("should keep a movie and a tv show with the same idb_id as two entries", async () => {
      const user = await authHelper.createConfirmedUser();
      const movie = await addMovie(user, { idb_id: 1399, media_type: "movie" });
      const show = await addMovie(user, { idb_id: 1399, media_type: "tv" });

      const ids = await request(t.app.getHttpServer())
        .get("/movies/ids")
        .set(bearer(user))
        .expect(200);

      expect(ids.body.data).toEqual(
        expect.arrayContaining([
          {
            id: movie.id,
            idb_id: 1399,
            category: "favorites",
            media_type: "movie",
          },
          {
            id: show.id,
            idb_id: 1399,
            category: "favorites",
            media_type: "tv",
          },
        ]),
      );
      expect(ids.body.data).toHaveLength(2);
    });

    it("should let two users hold the same title", async () => {
      const first = await authHelper.createConfirmedUser();
      const second = await authHelper.createConfirmedUser();
      const firstEntry = await addMovie(first, {
        idb_id: 603,
        media_type: "movie",
      });
      const secondEntry = await addMovie(second, {
        idb_id: 603,
        media_type: "movie",
      });

      for (const [user, entry] of [
        [first, firstEntry],
        [second, secondEntry],
      ] as const) {
        const ids = await request(t.app.getHttpServer())
          .get("/movies/ids")
          .set(bearer(user))
          .expect(200);
        expect(ids.body.data).toEqual([
          {
            id: entry.id,
            idb_id: 603,
            category: "favorites",
            media_type: "movie",
          },
        ]);
      }
    });

    it("should return 409 and keep one entry when the title is already in the library", async () => {
      const user = await authHelper.createConfirmedUser();
      const first = await addMovie(user, { idb_id: 550, media_type: "tv" });

      const response = await request(t.app.getHttpServer())
        .post("/movies")
        .set(bearer(user))
        .send(
          factory.createTestMovie({
            idb_id: 550,
            media_type: "tv",
            category: "watched",
          }),
        )
        .expect(409);
      expect(response.body.message).toBe(
        "This title is already in your library.",
      );

      const ids = await request(t.app.getHttpServer())
        .get("/movies/ids")
        .set(bearer(user))
        .expect(200);
      expect(ids.body.data).toEqual([
        { id: first.id, idb_id: 550, category: "favorites", media_type: "tv" },
      ]);
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer())
        .post("/movies")
        .send(factory.createTestMovie())
        .expect(401);
    });

    it("should return 400 for invalid data", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/movies")
        .set(bearer(user))
        .send({ ...factory.createTestMovie(), idb_id: "not-a-number" })
        .expect(400);
    });

    it("should return 400 for missing required fields", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/movies")
        .set(bearer(user))
        .send({})
        .expect(400);
    });
  });

  describe("PATCH /movies/:id", () => {
    it("should update a movie", async () => {
      const user = await authHelper.createConfirmedUser();
      const movie = await addMovie(user, { category: "favorites" });

      const response = await request(t.app.getHttpServer())
        .patch(`/movies/${movie.id}`)
        .set(bearer(user))
        .send({ category: "watched" })
        .expect(200);

      expect(response.body.data).toEqual(
        expect.objectContaining({ id: movie.id, category: "watched" }),
      );
      expect(typeof response.body.data.vote_average).toBe("number");
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer())
        .patch(`/movies/${randomUUID()}`)
        .send({ category: "watched" })
        .expect(401);
    });

    it("should return 404 for non-existent movie", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .patch(`/movies/${randomUUID()}`)
        .set(bearer(user))
        .send({ category: "watched" })
        .expect(404);
    });

    it("should return 404 for a malformed id", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .patch("/movies/non-existent-id")
        .set(bearer(user))
        .send({ category: "watched" })
        .expect(404);
    });

    it("should return 404 for an entry of another user", async () => {
      const owner = await authHelper.createConfirmedUser();
      const other = await authHelper.createConfirmedUser();
      const movie = await addMovie(owner, { category: "favorites" });

      await request(t.app.getHttpServer())
        .patch(`/movies/${movie.id}`)
        .set(bearer(other))
        .send({ category: "watched" })
        .expect(404);

      const ids = await request(t.app.getHttpServer())
        .get("/movies/ids")
        .set(bearer(owner))
        .expect(200);
      expect(ids.body.data).toEqual([
        {
          id: movie.id,
          idb_id: movie.idb_id,
          category: "favorites",
          media_type: "movie",
        },
      ]);
    });
  });

  describe("DELETE /movies/:id", () => {
    it("should delete a movie", async () => {
      const user = await authHelper.createConfirmedUser();
      const movie = await addMovie(user);

      const response = await request(t.app.getHttpServer())
        .delete(`/movies/${movie.id}`)
        .set(bearer(user))
        .expect(200);
      expect(response.body.data).toEqual(
        expect.objectContaining({ id: movie.id }),
      );
      expect(typeof response.body.data.vote_average).toBe("number");

      const ids = await request(t.app.getHttpServer())
        .get("/movies/ids")
        .set(bearer(user))
        .expect(200);
      expect(ids.body.data).toEqual([]);
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer())
        .delete(`/movies/${randomUUID()}`)
        .expect(401);
    });

    it("should return 404 for non-existent movie", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .delete(`/movies/${randomUUID()}`)
        .set(bearer(user))
        .expect(404);
    });

    it("should return 404 for an entry of another user", async () => {
      const owner = await authHelper.createConfirmedUser();
      const other = await authHelper.createConfirmedUser();
      const movie = await addMovie(owner);

      await request(t.app.getHttpServer())
        .delete(`/movies/${movie.id}`)
        .set(bearer(other))
        .expect(404);

      const ids = await request(t.app.getHttpServer())
        .get("/movies/ids")
        .set(bearer(owner))
        .expect(200);
      expect(ids.body.data).toHaveLength(1);
    });
  });

  describe("GET /movies/ids", () => {
    it("should return user movie IDs", async () => {
      const user = await authHelper.createConfirmedUser();
      const favorite = await addMovie(user, { category: "favorites" });
      const watched = await addMovie(user, { category: "watched" });

      const response = await request(t.app.getHttpServer())
        .get("/movies/ids")
        .set(bearer(user))
        .expect(200);

      expect(response.body.data).toEqual(
        expect.arrayContaining([
          {
            id: favorite.id,
            idb_id: favorite.idb_id,
            category: "favorites",
            media_type: "movie",
          },
          {
            id: watched.id,
            idb_id: watched.idb_id,
            category: "watched",
            media_type: "movie",
          },
        ]),
      );
      expect(response.body.data).toHaveLength(2);
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer()).get("/movies/ids").expect(401);
    });
  });
});
