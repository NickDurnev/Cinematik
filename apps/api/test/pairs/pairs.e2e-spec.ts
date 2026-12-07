import { randomUUID } from "node:crypto";

import * as request from "supertest";

import { createTestApp, TestApp } from "../helpers/app.helper";
import { AuthHelper, ConfirmedUser } from "../helpers/auth.helper";
import { resetDatabase } from "../helpers/database.helper";

describe("Pairs API (e2e)", () => {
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

  const bearer = (user: ConfirmedUser) => ({
    Authorization: `Bearer ${user.accessToken}`,
  });

  /** Two new confirmed users that have nothing to do with each other yet. */
  async function twoUsers(): Promise<[ConfirmedUser, ConfirmedUser]> {
    return [
      await authHelper.createConfirmedUser(),
      await authHelper.createConfirmedUser(),
    ];
  }

  async function sendRequest(
    from: ConfirmedUser,
    to: ConfirmedUser,
  ): Promise<{ id: string; requester_id: string; requested_id: string }> {
    const response = await request(t.app.getHttpServer())
      .post("/pairs/requests")
      .set(bearer(from))
      .send({ email: to.user.email })
      .expect(201);
    return response.body.data;
  }

  /** `from` sends a request, `to` accepts it; returns the new pair. */
  async function pairUp(
    from: ConfirmedUser,
    to: ConfirmedUser,
  ): Promise<{ id: string; user1_id: string; user2_id: string }> {
    const pairRequest = await sendRequest(from, to);
    const response = await request(t.app.getHttpServer())
      .patch(`/pairs/requests/${pairRequest.id}`)
      .set(bearer(to))
      .send({ action: "accept" })
      .expect(200);
    return response.body.data.pair;
  }

  describe("POST /pairs/requests", () => {
    it("should send a pair request successfully", async () => {
      const [requester, requested] = await twoUsers();

      const response = await request(t.app.getHttpServer())
        .post("/pairs/requests")
        .set(bearer(requester))
        .send({ username: requested.user.name })
        .expect(201);

      expect(response.body.data).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          requester_id: requester.user.id,
          requested_id: requested.user.id,
          status: "pending",
        }),
      );
    });

    it("should send pair request by email", async () => {
      const [requester, requested] = await twoUsers();

      const response = await request(t.app.getHttpServer())
        .post("/pairs/requests")
        .set(bearer(requester))
        .send({ email: requested.user.email })
        .expect(201);

      expect(response.body.data).toEqual(
        expect.objectContaining({
          requester_id: requester.user.id,
          requested_id: requested.user.id,
        }),
      );
    });

    it("should return 401 when not authenticated", async () => {
      const requested = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/pairs/requests")
        .send({ username: requested.user.name })
        .expect(401);
    });

    it("should return 400 for missing username and email", async () => {
      const requester = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/pairs/requests")
        .set(bearer(requester))
        .send({})
        .expect(400);
    });

    it("should return 404 for non-existent user", async () => {
      const requester = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/pairs/requests")
        .set(bearer(requester))
        .send({ username: "NonExistentUser123456" })
        .expect(404);
    });
  });

  describe("GET /pairs/requests", () => {
    it("should get pending pair requests", async () => {
      const [requester, requested] = await twoUsers();
      const pairRequest = await sendRequest(requester, requested);

      const response = await request(t.app.getHttpServer())
        .get("/pairs/requests")
        .set(bearer(requested))
        .expect(200);

      expect(response.body.data).toEqual([
        expect.objectContaining({
          id: pairRequest.id,
          status: "pending",
          requester: expect.objectContaining({ id: requester.user.id }),
        }),
      ]);
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer()).get("/pairs/requests").expect(401);
    });
  });

  describe("PATCH /pairs/requests/:id", () => {
    it("should accept a pair request", async () => {
      const [requester, requested] = await twoUsers();
      const pairRequest = await sendRequest(requester, requested);

      const response = await request(t.app.getHttpServer())
        .patch(`/pairs/requests/${pairRequest.id}`)
        .set(bearer(requested))
        .send({ action: "accept" })
        .expect(200);

      expect(response.body.data.request).toEqual(
        expect.objectContaining({ id: pairRequest.id, status: "accepted" }),
      );
      expect(
        [
          response.body.data.pair.user1_id,
          response.body.data.pair.user2_id,
        ].sort(),
      ).toEqual([requester.user.id, requested.user.id].sort());
    });

    it("should reject a pair request", async () => {
      const [requester, requested] = await twoUsers();
      const pairRequest = await sendRequest(requester, requested);

      const response = await request(t.app.getHttpServer())
        .patch(`/pairs/requests/${pairRequest.id}`)
        .set(bearer(requested))
        .send({ action: "reject" })
        .expect(200);

      expect(response.body.data.request).toEqual(
        expect.objectContaining({ id: pairRequest.id, status: "rejected" }),
      );
      expect(response.body.data.pair).toBeUndefined();
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer())
        .patch(`/pairs/requests/${randomUUID()}`)
        .send({ action: "accept" })
        .expect(401);
    });

    it("should return 404 for non-existent request", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .patch(`/pairs/requests/${randomUUID()}`)
        .set(bearer(user))
        .send({ action: "accept" })
        .expect(404);
    });

    it("should return 404 for a malformed request id", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .patch("/pairs/requests/non-existent-id")
        .set(bearer(user))
        .send({ action: "accept" })
        .expect(404);
    });
  });

  describe("GET /pairs", () => {
    it("should get all user pairs", async () => {
      const [first, second] = await twoUsers();
      const pair = await pairUp(first, second);

      const response = await request(t.app.getHttpServer())
        .get("/pairs")
        .set(bearer(first))
        .expect(200);

      expect(response.body.data).toEqual([
        expect.objectContaining({
          id: pair.id,
          otherUser: expect.objectContaining({ id: second.user.id }),
        }),
      ]);
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer()).get("/pairs").expect(401);
    });
  });

  describe("DELETE /pairs/:id", () => {
    it("should delete a pair", async () => {
      const [first, second] = await twoUsers();
      const pair = await pairUp(first, second);

      const response = await request(t.app.getHttpServer())
        .delete(`/pairs/${pair.id}`)
        .set(bearer(first))
        .expect(200);
      expect(response.body.data).toEqual(
        expect.objectContaining({ id: pair.id }),
      );

      const pairs = await request(t.app.getHttpServer())
        .get("/pairs")
        .set(bearer(second))
        .expect(200);
      expect(pairs.body.data).toEqual([]);
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer())
        .delete(`/pairs/${randomUUID()}`)
        .expect(401);
    });

    it("should return 404 for a malformed pair id", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .delete("/pairs/non-existent-id")
        .set(bearer(user))
        .expect(404);
    });
  });

  describe("POST /pairs/:pairId/sessions", () => {
    it("should create a swiping session", async () => {
      const [first, second] = await twoUsers();
      const pair = await pairUp(first, second);

      const response = await request(t.app.getHttpServer())
        .post(`/pairs/${pair.id}/sessions`)
        .set(bearer(first))
        .send({ mediaType: "movie" })
        .expect(201);

      expect(response.body.data).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          pair_id: pair.id,
          media_type: "movie",
          status: "filter_pending",
          created_by_user_id: first.user.id,
        }),
      );
    });

    it("should return 401 when not authenticated", async () => {
      await request(t.app.getHttpServer())
        .post(`/pairs/${randomUUID()}/sessions`)
        .send({ mediaType: "movie" })
        .expect(401);
    });

    it("should return 404 for a malformed pair id", async () => {
      const user = await authHelper.createConfirmedUser();

      await request(t.app.getHttpServer())
        .post("/pairs/non-existent-id/sessions")
        .set(bearer(user))
        .send({ mediaType: "movie" })
        .expect(404);
    });
  });
});
