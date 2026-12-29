import { randomUUID } from "node:crypto";

import { Pool } from "pg";
import * as request from "supertest";

import { DeckTitle, PairsRepository } from "@/pairs/pairs.repository";
import { PairsService } from "@/pairs/pairs.service";

import { createTestApp, TestApp } from "../../helpers/app.helper";
import { AuthHelper, ConfirmedUser } from "../../helpers/auth.helper";
import { createTestPool, resetDatabase } from "../../helpers/database.helper";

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

  /** Inserts a pending request that expired one hour ago. */
  async function insertExpiredRequest(
    from: ConfirmedUser,
    to: ConfirmedUser,
  ): Promise<void> {
    const pool = createTestPool();
    try {
      await pool.query(
        `INSERT INTO pair_requests (requester_id, requested_id, status, expires_at)
         VALUES ($1, $2, 'pending', (now() at time zone 'utc') - interval '1 hour')`,
        [from.user.id, to.user.id],
      );
    } finally {
      await pool.end();
    }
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

    it("should create a new request when the earlier one is expired", async () => {
      const [requester, requested] = await twoUsers();
      await insertExpiredRequest(requester, requested);

      await sendRequest(requester, requested);

      const response = await request(t.app.getHttpServer())
        .get("/pairs/requests")
        .set(bearer(requested))
        .expect(200);
      expect(response.body.data).toHaveLength(1);
      expect(
        new Date(response.body.data[0].expires_at).getTime(),
      ).toBeGreaterThan(Date.now());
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

    it("should not list an expired request", async () => {
      const [requester, requested] = await twoUsers();
      await insertExpiredRequest(requester, requested);

      const response = await request(t.app.getHttpServer())
        .get("/pairs/requests")
        .set(bearer(requested))
        .expect(200);

      expect(response.body.data).toHaveLength(0);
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

  describe("session deck", () => {
    type ActiveSession = {
      first: ConfirmedUser;
      second: ConfirmedUser;
      pairId: string;
      sessionId: string;
    };

    type NextTitle = { id: number; title: string } | null;

    let pool: Pool;

    beforeAll(() => {
      pool = createTestPool();
    });

    afterAll(async () => {
      await pool?.end();
    });

    /** Two paired users with a movie session in status `active`. */
    async function activeSession(): Promise<ActiveSession> {
      const [first, second] = await twoUsers();
      const pair = await pairUp(first, second);
      const session = await request(t.app.getHttpServer())
        .post(`/pairs/${pair.id}/sessions`)
        .set(bearer(first))
        .send({ mediaType: "movie" })
        .expect(201);
      const sessionId: string = session.body.data.id;
      await request(t.app.getHttpServer())
        .patch(`/pairs/${pair.id}/sessions/${sessionId}/filters`)
        .set(bearer(first))
        .send({})
        .expect(200);
      const accepted = await request(t.app.getHttpServer())
        .post(`/pairs/${pair.id}/sessions/${sessionId}/filters/accept`)
        .set(bearer(second))
        .expect(200);
      expect(accepted.body.data.session.status).toBe("active");
      return { first, second, pairId: pair.id, sessionId };
    }

    async function next(user: ConfirmedUser, sessionId: string) {
      const response = await request(t.app.getHttpServer())
        .get(`/pairs/sessions/${sessionId}/next`)
        .set(bearer(user))
        .expect(200);
      return response.body.data as NextTitle;
    }

    function swipe(
      user: ConfirmedUser,
      sessionId: string,
      tmdbId: number,
      direction: "left" | "right",
    ) {
      return request(t.app.getHttpServer())
        .post(`/pairs/sessions/${sessionId}/swipe`)
        .set(bearer(user))
        .send({ tmdbId, direction });
    }

    async function deckRows(
      sessionId: string,
    ): Promise<{ position: number; tmdb_id: number; title: string }[]> {
      const { rows } = await pool.query(
        "SELECT position, tmdb_id, title FROM session_deck WHERE session_id = $1 ORDER BY position",
        [sessionId],
      );
      return rows;
    }

    /** Deck titles with the tmdb ids from..to. */
    function deckTitles(from: number, to: number): DeckTitle[] {
      return Array.from({ length: to - from + 1 }, (_, i) => ({
        tmdb_id: from + i,
        title: `Title ${from + i}`,
        poster_path: null,
        overview: null,
        vote_average: null,
        release_date: null,
      }));
    }

    async function countRows(table: "swipes" | "pair_matches", id: string) {
      const { rows } = await pool.query<{ count: number }>(
        `SELECT count(*)::int AS count FROM ${table} WHERE session_id = $1`,
        [id],
      );
      return rows[0].count;
    }

    it("should serve both partners the same first and second title", async () => {
      const { first, second, sessionId } = await activeSession();

      const firstTitleA = await next(first, sessionId);
      const firstTitleB = await next(second, sessionId);
      expect(firstTitleA).not.toBeNull();
      expect(firstTitleB?.id).toBe(firstTitleA?.id);

      await swipe(first, sessionId, firstTitleA!.id, "left").expect(200);
      await swipe(second, sessionId, firstTitleA!.id, "left").expect(200);

      const secondTitleA = await next(first, sessionId);
      const secondTitleB = await next(second, sessionId);
      expect(secondTitleA).not.toBeNull();
      expect(secondTitleA?.id).not.toBe(firstTitleA?.id);
      expect(secondTitleB?.id).toBe(secondTitleA?.id);
    });

    it("should serve both partners the same sequence across the page border", async () => {
      const { first, second, sessionId } = await activeSession();

      const walk = async (user: ConfirmedUser) => {
        const ids: number[] = [];
        for (let i = 0; i < 12; i++) {
          const title = await next(user, sessionId);
          expect(title).not.toBeNull();
          ids.push(title!.id);
          await swipe(user, sessionId, title!.id, "left").expect(200);
        }
        return ids;
      };

      const sequenceA = await walk(first);
      const sequenceB = await walk(second);

      expect(new Set(sequenceA).size).toBe(12);
      expect(sequenceB).toEqual(sequenceA);
    });

    it("should append only new titles at continuous positions", async () => {
      const { sessionId } = await activeSession();
      const repository = t.app.get(PairsRepository);

      expect(
        await repository.appendDeckRows(sessionId, 1, deckTitles(1, 5), null),
      ).toBe(5);
      expect(
        await repository.appendDeckRows(sessionId, 2, deckTitles(4, 8), 1),
      ).toBe(3);

      const rows = await deckRows(sessionId);
      expect(rows.map(row => row.position)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(rows.map(row => row.tmdb_id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    });

    it("should append nothing when the session is not active", async () => {
      const { first, pairId, sessionId } = await activeSession();
      await request(t.app.getHttpServer())
        .post(`/pairs/${pairId}/sessions/${sessionId}/end`)
        .set(bearer(first))
        .expect(200);

      const inserted = await t.app
        .get(PairsRepository)
        .appendDeckRows(sessionId, 1, deckTitles(1, 5), null);

      expect(inserted).toBe(0);
      expect(await deckRows(sessionId)).toEqual([]);
    });

    it("should answer the same title when next is called twice without a swipe", async () => {
      const { first, sessionId } = await activeSession();

      const once = await next(first, sessionId);
      const twice = await next(first, sessionId);

      expect(once).not.toBeNull();
      expect(twice?.id).toBe(once?.id);
    });

    it("should keep the partner at position 0 when the other user swipes ahead", async () => {
      const { first, second, sessionId } = await activeSession();

      for (let i = 0; i < 3; i++) {
        const title = await next(first, sessionId);
        await swipe(first, sessionId, title!.id, "left").expect(200);
      }

      const rows = await deckRows(sessionId);
      expect((await next(first, sessionId))?.id).toBe(rows[3].tmdb_id);
      expect((await next(second, sessionId))?.id).toBe(rows[0].tmdb_id);
    });

    it("should build one deck when both partners ask for the first title at once", async () => {
      const { first, second, sessionId } = await activeSession();

      const [titleA, titleB] = await Promise.all([
        next(first, sessionId),
        next(second, sessionId),
      ]);

      expect(titleA).not.toBeNull();
      expect(titleB?.id).toBe(titleA?.id);
      const rows = await deckRows(sessionId);
      expect(rows.length).toBeGreaterThan(0);
      expect(new Set(rows.map(row => row.position)).size).toBe(rows.length);
      expect(new Set(rows.map(row => row.tmdb_id)).size).toBe(rows.length);
    });

    it("should serve every title once when parallel first calls pick different start pages", async () => {
      const { first, second, sessionId } = await activeSession();
      // The two parallel first calls pick start pages 1 and 3 of the 3 fake pages.
      const realRandom = Math.random.bind(Math);
      const picks = [0, 0.99];
      const random = jest
        .spyOn(Math, "random")
        .mockImplementation(() => picks.shift() ?? realRandom());
      try {
        await Promise.all([next(first, sessionId), next(second, sessionId)]);
      } finally {
        random.mockRestore();
      }

      const served: number[] = [];
      for (let title = await next(first, sessionId); title; ) {
        served.push(title.id);
        await swipe(first, sessionId, title.id, "left").expect(200);
        title = await next(first, sessionId);
        expect(served.length).toBeLessThanOrEqual(25);
      }

      expect([...served].sort((a, b) => a - b)).toEqual(
        Array.from({ length: 25 }, (_, i) => 1001 + i),
      );
    });

    it("should answer null when the user has swiped every title", async () => {
      const { first, sessionId } = await activeSession();
      const seen = new Set<number>();

      for (let i = 0; i < 25; i++) {
        const title = await next(first, sessionId);
        expect(title).not.toBeNull();
        seen.add(title!.id);
        await swipe(first, sessionId, title!.id, "left").expect(200);
      }

      expect(seen.size).toBe(25);
      expect(await next(first, sessionId)).toBeNull();
    });

    it("should return 400 when the swiped title is not in the deck", async () => {
      const { first, sessionId } = await activeSession();
      await next(first, sessionId);

      await swipe(first, sessionId, 999999, "right").expect(400);
    });

    it("should store one swipe when the same swipe is sent twice", async () => {
      const { first, sessionId } = await activeSession();
      const title = await next(first, sessionId);

      await swipe(first, sessionId, title!.id, "right").expect(200);
      const repeated = await swipe(first, sessionId, title!.id, "right").expect(
        200,
      );

      expect(repeated.body.data).toEqual({ matched: false });
      expect(await countRows("swipes", sessionId)).toBe(1);
    });

    it("should match with the deck title when both partners swipe right", async () => {
      const { first, second, sessionId } = await activeSession();
      // Swipe past the first title, so the match is not on the first fake title.
      const skipped = await next(first, sessionId);
      await swipe(first, sessionId, skipped!.id, "left").expect(200);
      const title = await next(first, sessionId);

      const answerA = await swipe(first, sessionId, title!.id, "right").expect(
        200,
      );
      const answerB = await swipe(second, sessionId, title!.id, "right").expect(
        200,
      );

      expect(answerA.body.data.matched).toBe(false);
      expect(answerB.body.data.matched).toBe(true);
      expect(answerB.body.data.match.title).toBe(title!.title);
      expect(answerB.body.data.match.tmdb_id).toBe(title!.id);
    });

    it("should store one match when both partners swipe right at once", async () => {
      const { first, second, sessionId } = await activeSession();
      const title = await next(first, sessionId);

      const answers = await Promise.all([
        swipe(first, sessionId, title!.id, "right"),
        swipe(second, sessionId, title!.id, "right"),
      ]);

      expect(answers.map(answer => answer.status)).toEqual([200, 200]);
      expect(answers.some(answer => answer.body.data.matched)).toBe(true);
      expect(await countRows("pair_matches", sessionId)).toBe(1);
    });

    it("should delete the deck when the session ends", async () => {
      const { first, pairId, sessionId } = await activeSession();
      await next(first, sessionId);
      expect((await deckRows(sessionId)).length).toBeGreaterThan(0);

      await request(t.app.getHttpServer())
        .post(`/pairs/${pairId}/sessions/${sessionId}/end`)
        .set(bearer(first))
        .expect(200);

      expect(await deckRows(sessionId)).toEqual([]);
    });

    it("should delete only the decks of stale sessions in the daily cleanup", async () => {
      const stale = await activeSession();
      const fresh = await activeSession();
      await next(stale.first, stale.sessionId);
      await next(fresh.first, fresh.sessionId);
      await pool.query(
        "UPDATE pair_sessions SET updated_at = now() - interval '31 days' WHERE id = $1",
        [stale.sessionId],
      );

      await t.app.get(PairsService).cleanupOldSwipes();

      expect(await deckRows(stale.sessionId)).toEqual([]);
      expect((await deckRows(fresh.sessionId)).length).toBeGreaterThan(0);
    });

    it("should delete only the old swipes of completed sessions in the daily cleanup", async () => {
      const completed = await activeSession();
      const open = await activeSession();
      for (const session of [completed, open]) {
        const title = await next(session.first, session.sessionId);
        await swipe(session.first, session.sessionId, title!.id, "left").expect(
          200,
        );
      }
      await pool.query(
        "UPDATE pair_sessions SET status = 'completed' WHERE id = $1",
        [completed.sessionId],
      );
      await pool.query(
        "UPDATE swipes SET created_at = now() - interval '31 days' WHERE session_id = ANY($1)",
        [[completed.sessionId, open.sessionId]],
      );

      await t.app.get(PairsService).cleanupOldSwipes();

      expect(await countRows("swipes", completed.sessionId)).toBe(0);
      expect(await countRows("swipes", open.sessionId)).toBe(1);
    });

    it("should keep the recent swipes of a completed session in the daily cleanup", async () => {
      const completed = await activeSession();
      const title = await next(completed.first, completed.sessionId);
      await swipe(
        completed.first,
        completed.sessionId,
        title!.id,
        "left",
      ).expect(200);
      await pool.query(
        "UPDATE pair_sessions SET status = 'completed' WHERE id = $1",
        [completed.sessionId],
      );

      await t.app.get(PairsService).cleanupOldSwipes();

      expect(await countRows("swipes", completed.sessionId)).toBe(1);
    });

    it("should keep the deck of a stale session in the daily cleanup when it has a recent swipe", async () => {
      const inUse = await activeSession();
      const idle = await activeSession();
      for (const session of [inUse, idle]) {
        const title = await next(session.first, session.sessionId);
        await swipe(session.first, session.sessionId, title!.id, "left").expect(
          200,
        );
        await pool.query(
          "UPDATE pair_sessions SET updated_at = now() - interval '31 days' WHERE id = $1",
          [session.sessionId],
        );
      }
      await pool.query(
        "UPDATE swipes SET created_at = now() - interval '31 days' WHERE session_id = $1",
        [idle.sessionId],
      );

      await t.app.get(PairsService).cleanupOldSwipes();

      expect((await deckRows(inUse.sessionId)).length).toBeGreaterThan(0);
      expect(await deckRows(idle.sessionId)).toEqual([]);
    });
  });
});
