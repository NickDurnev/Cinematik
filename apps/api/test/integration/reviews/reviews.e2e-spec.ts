import * as request from "supertest";

import { CreateReviewDto } from "@/reviews/dto";

import { createTestApp, TestApp } from "../../helpers/app.helper";
import { AuthHelper, ConfirmedUser } from "../../helpers/auth.helper";
import { createTestPool, resetDatabase } from "../../helpers/database.helper";
import { TestDataFactory } from "../../helpers/test-data.factory";

describe("Reviews API (e2e)", () => {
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

  async function addReview(
    user: ConfirmedUser,
    overrides?: Partial<CreateReviewDto>,
  ): Promise<{ id: string; text: string; rating: string }> {
    const response = await request(t.app.getHttpServer())
      .post("/reviews")
      .set(bearer(user))
      .send(factory.createTestReview(overrides))
      .expect(201);
    return response.body.data;
  }

  // Reviews are one per user, and GET /reviews lists the reviews of every user.
  // Each GET test starts on an empty table.
  describe("GET /reviews", () => {
    beforeEach(async () => {
      await resetDatabase();
    });

    it("should return paginated reviews with author name and picture", async () => {
      const author = await authHelper.createConfirmedUser();
      const review = await addReview(author);

      const response = await request(t.app.getHttpServer())
        .get("/reviews")
        .query({ page: "1" })
        .expect(200);

      expect(response.body.data).toEqual([
        expect.objectContaining({
          id: review.id,
          user_id: author.user.id,
          text: review.text,
          rating: review.rating,
          name: author.user.name,
          picture: expect.any(String),
        }),
      ]);
      expect(response.body.meta).toEqual({
        total: 1,
        page: 1,
        limit: 10,
        total_pages: 1,
      });
    });

    it("should return reviews when not authenticated", async () => {
      const first = await authHelper.createConfirmedUser();
      const second = await authHelper.createConfirmedUser();
      await addReview(first);
      await addReview(second);

      const response = await request(t.app.getHttpServer())
        .get("/reviews")
        .query({ page: "1" })
        .expect(200);

      expect(response.body.data).toHaveLength(2);
      expect(response.body.meta.total).toBe(2);
    });

    it("should put the caller's own review first on page 1", async () => {
      const others = [
        await authHelper.createConfirmedUser(),
        await authHelper.createConfirmedUser(),
      ];
      for (const other of others) {
        await addReview(other);
      }
      const caller = await authHelper.createConfirmedUser();
      const own = await addReview(caller);

      const response = await request(t.app.getHttpServer())
        .get("/reviews")
        .query({ page: "1" })
        .set(bearer(caller))
        .expect(200);

      expect(response.body.data).toHaveLength(3);
      expect(response.body.data[0]).toEqual(
        expect.objectContaining({ id: own.id, user_id: caller.user.id }),
      );
      expect(response.body.meta.total).toBe(3);
    });

    it("should require the page parameter", async () => {
      await request(t.app.getHttpServer()).get("/reviews").expect(400);
    });
  });

  describe("POST /reviews", () => {
    it("should create a new review", async () => {
      const user = await authHelper.createConfirmedUser();
      const reviewData = factory.createTestReview({
        text: "Great movie!",
        rating: "4",
      });

      const response = await request(t.app.getHttpServer())
        .post("/reviews")
        .set(bearer(user))
        .send(reviewData)
        .expect(201);

      expect(response.body.data).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          user_id: user.user.id,
          text: reviewData.text,
          rating: reviewData.rating,
        }),
      );
    });

    it("should return 409 when the user already has a review", async () => {
      const user = await authHelper.createConfirmedUser();
      const first = await addReview(user, { text: "The first review." });

      const response = await request(t.app.getHttpServer())
        .post("/reviews")
        .set(bearer(user))
        .send(factory.createTestReview({ text: "The second review." }))
        .expect(409);
      expect(response.body.message).toBe(
        "You have already left a review. Edit it instead.",
      );

      const pool = createTestPool();
      try {
        const { rows } = await pool.query(
          "SELECT id, text FROM reviews WHERE user_id = $1",
          [user.user.id],
        );
        expect(rows).toEqual([{ id: first.id, text: "The first review." }]);
      } finally {
        await pool.end();
      }
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer())
        .post("/reviews")
        .send(factory.createTestReview())
        .expect(401);
    });

    it("should return 400 for a rating longer than 5 characters", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/reviews")
        .set(bearer(user))
        .send(factory.createTestReview({ rating: "123456" }))
        .expect(400);
    });

    it("should return 400 for missing required fields", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/reviews")
        .set(bearer(user))
        .send({ text: "Only the text, no rating." })
        .expect(400);
    });

    it("should return 400 for a rating that is not a string", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/reviews")
        .set(bearer(user))
        .send({ text: "Great movie!", rating: 0 })
        .expect(400);
    });

    it("should return 400 for text shorter than 5 or longer than 200 characters", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/reviews")
        .set(bearer(user))
        .send(factory.createTestReview({ text: "Good" }))
        .expect(400);
      await request(t.app.getHttpServer())
        .post("/reviews")
        .set(bearer(user))
        .send(factory.createTestReview({ text: "a".repeat(201) }))
        .expect(400);
    });
  });

  describe("PATCH /reviews", () => {
    it("should update the caller's review", async () => {
      const user = await authHelper.createConfirmedUser();
      const review = await addReview(user);
      const updateData = { text: "Updated comment", rating: "3" };

      const response = await request(t.app.getHttpServer())
        .patch("/reviews")
        .set(bearer(user))
        .send(updateData)
        .expect(200);

      expect(response.body.data).toEqual(
        expect.objectContaining({
          id: review.id,
          user_id: user.user.id,
          ...updateData,
        }),
      );
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer())
        .patch("/reviews")
        .send(factory.createTestReview())
        .expect(401);
    });

    it("should return 404 when the caller has no review", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .patch("/reviews")
        .set(bearer(user))
        .send(factory.createTestReview())
        .expect(404);
    });
  });

  describe("DELETE /reviews", () => {
    it("should delete the caller's review", async () => {
      const user = await authHelper.createConfirmedUser();
      const review = await addReview(user);

      const response = await request(t.app.getHttpServer())
        .delete("/reviews")
        .set(bearer(user))
        .expect(200);
      expect(response.body.data).toEqual(
        expect.objectContaining({ id: review.id }),
      );

      const profile = await request(t.app.getHttpServer())
        .get("/profile")
        .set(bearer(user))
        .expect(200);
      expect(profile.body.data.is_left_review).toBe(false);
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer()).delete("/reviews").expect(401);
    });

    it("should return 404 when the caller has no review", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .delete("/reviews")
        .set(bearer(user))
        .expect(404);
    });
  });
});
