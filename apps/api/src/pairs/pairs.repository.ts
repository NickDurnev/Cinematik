import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { NodePgDatabase } from "drizzle-orm/node-postgres";

import { User, users } from "@/auth/schema";
import { DATABASE_CONNECTION } from "@/database/database.connection";

import {
  Pair,
  PairMatch,
  PairRequest,
  PairSession,
  pairMatches,
  pairRequests,
  pairSessions,
  pairs,
  SessionDeckRow,
  SessionFilter,
  Swipe,
  sessionDeck,
  sessionFilters,
  swipes,
} from "./schema";

/** One TMDB title as the session deck stores it. */
export interface DeckTitle {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  overview: string | null;
  vote_average: number | null;
  release_date: string | null;
}

export interface DeckState {
  firstPage: number | null;
  lastPage: number | null;
  count: number;
}

const DECK_TITLE_MAX_LENGTH = 255;
const DECK_OVERVIEW_MAX_LENGTH = 1000;
const DECK_DATE_MAX_LENGTH = 10;

@Injectable()
export class PairsRepository {
  private logger = new Logger(PairsRepository.name);

  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly database: NodePgDatabase,
  ) {}

  // ==================== Pair Requests ====================

  async createPairRequest(
    requesterId: string,
    requestedId: string,
    expiresAt: Date,
  ): Promise<PairRequest> {
    try {
      const [request] = await this.database
        .insert(pairRequests)
        .values({
          requester_id: requesterId,
          requested_id: requestedId,
          expires_at: expiresAt,
        })
        .returning();

      return request;
    } catch (error) {
      this.logger.error("Failed to create pair request", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findPendingRequest(
    requesterId: string,
    requestedId: string,
  ): Promise<PairRequest | null> {
    try {
      const [request] = await this.database
        .select()
        .from(pairRequests)
        .where(
          and(
            eq(pairRequests.requester_id, requesterId),
            eq(pairRequests.requested_id, requestedId),
            eq(pairRequests.status, "pending"),
            gt(pairRequests.expires_at, new Date()),
          ),
        )
        .limit(1);

      return request || null;
    } catch (error) {
      this.logger.error("Failed to find pending request", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async getPendingRequestsForUser(userId: string): Promise<
    (PairRequest & {
      requester: Pick<User, "id" | "name" | "email" | "picture">;
    })[]
  > {
    try {
      const requests = await this.database
        .select({
          id: pairRequests.id,
          requester_id: pairRequests.requester_id,
          requested_id: pairRequests.requested_id,
          status: pairRequests.status,
          expires_at: pairRequests.expires_at,
          created_at: pairRequests.created_at,
          updated_at: pairRequests.updated_at,
          requester: {
            id: users.id,
            name: users.name,
            email: users.email,
            picture: users.picture,
          },
        })
        .from(pairRequests)
        .innerJoin(users, eq(pairRequests.requester_id, users.id))
        .where(
          and(
            eq(pairRequests.requested_id, userId),
            eq(pairRequests.status, "pending"),
            gt(pairRequests.expires_at, new Date()),
          ),
        );

      return requests;
    } catch (error) {
      this.logger.error("Failed to get pending requests", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findPairRequestById(requestId: string): Promise<PairRequest | null> {
    try {
      const [request] = await this.database
        .select()
        .from(pairRequests)
        .where(eq(pairRequests.id, requestId))
        .limit(1);

      return request || null;
    } catch (error) {
      this.logger.error("Failed to find pair request by id", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async updatePairRequestStatus(
    requestId: string,
    status: "accepted" | "rejected",
  ): Promise<PairRequest> {
    try {
      const [updated] = await this.database
        .update(pairRequests)
        .set({ status })
        .where(eq(pairRequests.id, requestId))
        .returning();

      return updated;
    } catch (error) {
      this.logger.error("Failed to update pair request status", error.stack);
      throw new InternalServerErrorException();
    }
  }

  // ==================== Pairs ====================

  async createPair(user1Id: string, user2Id: string): Promise<Pair> {
    try {
      // Always store with smaller UUID first to ensure uniqueness
      const [userId1, userId2] =
        user1Id < user2Id ? [user1Id, user2Id] : [user2Id, user1Id];

      const [pair] = await this.database
        .insert(pairs)
        .values({
          user1_id: userId1,
          user2_id: userId2,
        })
        .returning();

      return pair;
    } catch (error) {
      this.logger.error("Failed to create pair", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findPair(user1Id: string, user2Id: string): Promise<Pair | null> {
    try {
      const [pair] = await this.database
        .select()
        .from(pairs)
        .where(
          or(
            and(eq(pairs.user1_id, user1Id), eq(pairs.user2_id, user2Id)),
            and(eq(pairs.user1_id, user2Id), eq(pairs.user2_id, user1Id)),
          ),
        )
        .limit(1);

      return pair || null;
    } catch (error) {
      this.logger.error("Failed to find pair", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findPairById(pairId: string): Promise<Pair | null> {
    try {
      const [pair] = await this.database
        .select()
        .from(pairs)
        .where(eq(pairs.id, pairId))
        .limit(1);

      return pair || null;
    } catch (error) {
      this.logger.error("Failed to find pair by id", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async getUserPairs(userId: string): Promise<
    (Pair & {
      otherUser: Pick<User, "id" | "name" | "email" | "picture">;
    })[]
  > {
    try {
      // Get pairs where user is user1
      const pairsAsUser1 = await this.database
        .select({
          id: pairs.id,
          user1_id: pairs.user1_id,
          user2_id: pairs.user2_id,
          created_at: pairs.created_at,
          otherUser: {
            id: users.id,
            name: users.name,
            email: users.email,
            picture: users.picture,
          },
        })
        .from(pairs)
        .innerJoin(users, eq(pairs.user2_id, users.id))
        .where(eq(pairs.user1_id, userId));

      // Get pairs where user is user2
      const pairsAsUser2 = await this.database
        .select({
          id: pairs.id,
          user1_id: pairs.user1_id,
          user2_id: pairs.user2_id,
          created_at: pairs.created_at,
          otherUser: {
            id: users.id,
            name: users.name,
            email: users.email,
            picture: users.picture,
          },
        })
        .from(pairs)
        .innerJoin(users, eq(pairs.user1_id, users.id))
        .where(eq(pairs.user2_id, userId));

      return [...pairsAsUser1, ...pairsAsUser2];
    } catch (error) {
      this.logger.error("Failed to get user pairs", error.stack);
      throw new InternalServerErrorException();
    }
  }

  /** The other member of every pair of the user, once each. */
  async getPartnerIds(userId: string): Promise<string[]> {
    try {
      const rows = await this.database
        .select({ user1_id: pairs.user1_id, user2_id: pairs.user2_id })
        .from(pairs)
        .where(or(eq(pairs.user1_id, userId), eq(pairs.user2_id, userId)));

      const partnerIds = new Set<string>();
      for (const row of rows) {
        const partnerId = row.user1_id === userId ? row.user2_id : row.user1_id;
        if (partnerId !== userId) {
          partnerIds.add(partnerId);
        }
      }
      return [...partnerIds];
    } catch (error) {
      this.logger.error("Failed to get partner ids", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async deletePair(pairId: string): Promise<Pair> {
    try {
      const [deleted] = await this.database
        .delete(pairs)
        .where(eq(pairs.id, pairId))
        .returning();

      return deleted;
    } catch (error) {
      this.logger.error("Failed to delete pair", error.stack);
      throw new InternalServerErrorException();
    }
  }

  // ==================== Sessions ====================

  async createSession(
    pairId: string,
    createdByUserId: string,
    mediaType: "movie" | "tv",
  ): Promise<PairSession> {
    try {
      const [session] = await this.database
        .insert(pairSessions)
        .values({
          pair_id: pairId,
          created_by_user_id: createdByUserId,
          media_type: mediaType,
        })
        .returning();

      return session;
    } catch (error) {
      this.logger.error("Failed to create session", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findActiveSession(pairId: string): Promise<PairSession | null> {
    try {
      const [session] = await this.database
        .select()
        .from(pairSessions)
        .where(
          and(
            eq(pairSessions.pair_id, pairId),
            or(
              eq(pairSessions.status, "filter_pending"),
              eq(pairSessions.status, "active"),
            ),
          ),
        )
        .limit(1);

      return session || null;
    } catch (error) {
      this.logger.error("Failed to find active session", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findSessionById(sessionId: string): Promise<PairSession | null> {
    try {
      const [session] = await this.database
        .select()
        .from(pairSessions)
        .where(eq(pairSessions.id, sessionId))
        .limit(1);

      return session || null;
    } catch (error) {
      this.logger.error("Failed to find session by id", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async updateSessionStatus(
    sessionId: string,
    status: "filter_pending" | "active" | "completed",
    additionalFields?: {
      filters_proposed_at?: Date;
      filters_accepted_at?: Date;
      ended_at?: Date;
    },
  ): Promise<PairSession> {
    try {
      const [updated] = await this.database
        .update(pairSessions)
        .set({ status, ...additionalFields })
        .where(eq(pairSessions.id, sessionId))
        .returning();

      return updated;
    } catch (error) {
      this.logger.error("Failed to update session status", error.stack);
      throw new InternalServerErrorException();
    }
  }

  // ==================== Session Filters ====================

  async createOrUpdateSessionFilters(
    sessionId: string,
    filters: {
      yearMin?: number;
      yearMax?: number;
      genreIds?: number[];
    },
  ): Promise<SessionFilter> {
    try {
      // Try to insert, on conflict update
      const [filter] = await this.database
        .insert(sessionFilters)
        .values({
          session_id: sessionId,
          year_min: filters.yearMin,
          year_max: filters.yearMax,
          genre_ids: filters.genreIds,
        })
        .onConflictDoUpdate({
          target: sessionFilters.session_id,
          set: {
            year_min: filters.yearMin,
            year_max: filters.yearMax,
            genre_ids: filters.genreIds,
            updated_at: new Date(),
          },
        })
        .returning();

      return filter;
    } catch (error) {
      this.logger.error("Failed to create/update session filters", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async getSessionFilters(sessionId: string): Promise<SessionFilter | null> {
    try {
      const [filter] = await this.database
        .select()
        .from(sessionFilters)
        .where(eq(sessionFilters.session_id, sessionId))
        .limit(1);

      return filter || null;
    } catch (error) {
      this.logger.error("Failed to get session filters", error.stack);
      throw new InternalServerErrorException();
    }
  }

  // ==================== Swipes ====================

  async createSwipe(
    sessionId: string,
    userId: string,
    tmdbId: number,
    mediaType: "movie" | "tv",
    direction: "left" | "right",
  ): Promise<Swipe | null> {
    try {
      // null when the user already has a swipe on this title in this session
      const [swipe] = await this.database
        .insert(swipes)
        .values({
          session_id: sessionId,
          user_id: userId,
          tmdb_id: tmdbId,
          media_type: mediaType,
          direction,
        })
        .onConflictDoNothing({
          target: [swipes.session_id, swipes.user_id, swipes.tmdb_id],
        })
        .returning();

      return swipe ?? null;
    } catch (error) {
      this.logger.error("Failed to create swipe", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findOppositeUserSwipe(
    sessionId: string,
    tmdbId: number,
    excludeUserId: string,
  ): Promise<Swipe | null> {
    try {
      const [swipe] = await this.database
        .select()
        .from(swipes)
        .where(
          and(
            eq(swipes.session_id, sessionId),
            eq(swipes.tmdb_id, tmdbId),
            sql`${swipes.user_id} != ${excludeUserId}`,
          ),
        )
        .limit(1);

      return swipe || null;
    } catch (error) {
      this.logger.error("Failed to find opposite user swipe", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findSwipe(
    sessionId: string,
    userId: string,
    tmdbId: number,
  ): Promise<Swipe | null> {
    try {
      const [swipe] = await this.database
        .select()
        .from(swipes)
        .where(
          and(
            eq(swipes.session_id, sessionId),
            eq(swipes.user_id, userId),
            eq(swipes.tmdb_id, tmdbId),
          ),
        )
        .limit(1);

      return swipe || null;
    } catch (error) {
      this.logger.error("Failed to find swipe", error.stack);
      throw new InternalServerErrorException();
    }
  }

  /**
   * Deletes the swipes older than `daysOld` days that belong to a completed
   * session. The swipes of a session that is not completed are kept.
   */
  async deleteOldSwipesOfCompletedSessions(daysOld: number): Promise<number> {
    try {
      const result = await this.database
        .delete(swipes)
        .where(
          and(
            sql`${swipes.created_at} < NOW() - make_interval(days => ${daysOld})`,
            inArray(
              swipes.session_id,
              this.database
                .select({ id: pairSessions.id })
                .from(pairSessions)
                .where(eq(pairSessions.status, "completed")),
            ),
          ),
        );

      return result.rowCount || 0;
    } catch (error) {
      this.logger.error("Failed to delete old swipes", error.stack);
      throw new InternalServerErrorException();
    }
  }

  // ==================== Matches ====================

  async createMatch(
    pairId: string,
    sessionId: string,
    tmdbId: number,
    mediaType: "movie" | "tv",
    title: string,
    posterPath: string | null,
    overview: string | null,
  ): Promise<PairMatch | null> {
    try {
      // null when the session already has a match on this title
      const [match] = await this.database
        .insert(pairMatches)
        .values({
          pair_id: pairId,
          session_id: sessionId,
          tmdb_id: tmdbId,
          media_type: mediaType,
          title,
          poster_path: posterPath,
          overview,
        })
        .onConflictDoNothing({
          target: [pairMatches.session_id, pairMatches.tmdb_id],
        })
        .returning();

      return match ?? null;
    } catch (error) {
      this.logger.error("Failed to create match", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findMatch(
    sessionId: string,
    tmdbId: number,
  ): Promise<PairMatch | null> {
    try {
      const [match] = await this.database
        .select()
        .from(pairMatches)
        .where(
          and(
            eq(pairMatches.session_id, sessionId),
            eq(pairMatches.tmdb_id, tmdbId),
          ),
        )
        .limit(1);

      return match || null;
    } catch (error) {
      this.logger.error("Failed to find match", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async getMatches(
    pairId: string,
    filters?: {
      mediaType?: "movie" | "tv";
      markedWatched?: boolean;
    },
  ): Promise<PairMatch[]> {
    try {
      const conditions = [eq(pairMatches.pair_id, pairId)];

      if (filters?.mediaType) {
        conditions.push(eq(pairMatches.media_type, filters.mediaType));
      }

      if (filters?.markedWatched !== undefined) {
        conditions.push(eq(pairMatches.marked_watched, filters.markedWatched));
      }

      const matches = await this.database
        .select()
        .from(pairMatches)
        .where(and(...conditions))
        .orderBy(sql`${pairMatches.matched_at} DESC`);

      return matches;
    } catch (error) {
      this.logger.error("Failed to get matches", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findMatchById(matchId: string): Promise<PairMatch | null> {
    try {
      const [match] = await this.database
        .select()
        .from(pairMatches)
        .where(eq(pairMatches.id, matchId))
        .limit(1);

      return match || null;
    } catch (error) {
      this.logger.error("Failed to find match by id", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async updateMatchWatchedStatus(
    matchId: string,
    markedWatched: boolean,
  ): Promise<PairMatch> {
    try {
      const [updated] = await this.database
        .update(pairMatches)
        .set({ marked_watched: markedWatched })
        .where(eq(pairMatches.id, matchId))
        .returning();

      return updated;
    } catch (error) {
      this.logger.error("Failed to update match watched status", error.stack);
      throw new InternalServerErrorException();
    }
  }

  // ==================== Session Deck ====================

  /** The lowest deck position that this user has not swiped yet. */
  async getNextDeckRowForUser(
    sessionId: string,
    userId: string,
  ): Promise<SessionDeckRow | null> {
    try {
      const [row] = await this.database
        .select()
        .from(sessionDeck)
        .where(
          and(
            eq(sessionDeck.session_id, sessionId),
            notExists(
              this.database
                .select({ one: sql`1` })
                .from(swipes)
                .where(
                  and(
                    eq(swipes.session_id, sessionDeck.session_id),
                    eq(swipes.user_id, userId),
                    eq(swipes.tmdb_id, sessionDeck.tmdb_id),
                  ),
                ),
            ),
          ),
        )
        .orderBy(asc(sessionDeck.position))
        .limit(1);

      return row || null;
    } catch (error) {
      this.logger.error("Failed to get next deck row", error.stack);
      throw new InternalServerErrorException();
    }
  }

  /** The source page of the first and the last deck row, and the row count. */
  async getDeckState(sessionId: string): Promise<DeckState> {
    try {
      const [state] = await this.database
        .select({
          count: sql<number>`count(*)::int`,
          firstPage: sql<
            number | null
          >`(array_agg(${sessionDeck.source_page} ORDER BY ${sessionDeck.position} ASC))[1]`,
          lastPage: sql<
            number | null
          >`(array_agg(${sessionDeck.source_page} ORDER BY ${sessionDeck.position} DESC))[1]`,
        })
        .from(sessionDeck)
        .where(eq(sessionDeck.session_id, sessionId));

      return {
        firstPage: state?.firstPage ?? null,
        lastPage: state?.lastPage ?? null,
        count: state?.count ?? 0,
      };
    } catch (error) {
      this.logger.error("Failed to get deck state", error.stack);
      throw new InternalServerErrorException();
    }
  }

  /**
   * Appends the titles that are not in the deck yet, after the last position.
   * The session row lock makes parallel appends to one deck run one after
   * the other. Inserts nothing when the session is not active, or when the
   * source page of the last deck row is not `expectedLastPage` (null: the
   * deck must be empty). Returns the number of rows inserted.
   */
  async appendDeckRows(
    sessionId: string,
    sourcePage: number,
    titles: DeckTitle[],
    expectedLastPage: number | null,
  ): Promise<number> {
    if (titles.length === 0) {
      return 0;
    }

    try {
      return await this.database.transaction(async tx => {
        const [session] = await tx
          .select({ status: pairSessions.status })
          .from(pairSessions)
          .where(eq(pairSessions.id, sessionId))
          .for("update");

        // An ended session gets no new deck rows
        if (session?.status !== "active") {
          return 0;
        }

        const [last] = await tx
          .select({
            position: sessionDeck.position,
            sourcePage: sessionDeck.source_page,
          })
          .from(sessionDeck)
          .where(eq(sessionDeck.session_id, sessionId))
          .orderBy(desc(sessionDeck.position))
          .limit(1);

        // Another request extended the deck since the caller read it
        if ((last?.sourcePage ?? null) !== expectedLastPage) {
          return 0;
        }
        const maxPosition = last?.position ?? -1;

        const present = await tx
          .select({ tmdb_id: sessionDeck.tmdb_id })
          .from(sessionDeck)
          .where(
            and(
              eq(sessionDeck.session_id, sessionId),
              inArray(
                sessionDeck.tmdb_id,
                titles.map(title => title.tmdb_id),
              ),
            ),
          );

        const seen = new Set(present.map(row => row.tmdb_id));
        const fresh = titles.filter(title => {
          if (seen.has(title.tmdb_id)) {
            return false;
          }
          seen.add(title.tmdb_id);
          return true;
        });

        if (fresh.length === 0) {
          return 0;
        }

        await tx.insert(sessionDeck).values(
          fresh.map((title, index) => ({
            session_id: sessionId,
            position: maxPosition + 1 + index,
            source_page: sourcePage,
            tmdb_id: title.tmdb_id,
            title: title.title.slice(0, DECK_TITLE_MAX_LENGTH),
            poster_path: title.poster_path,
            overview:
              title.overview?.slice(0, DECK_OVERVIEW_MAX_LENGTH) ?? null,
            vote_average: title.vote_average,
            release_date:
              title.release_date?.slice(0, DECK_DATE_MAX_LENGTH) ?? null,
          })),
        );

        return fresh.length;
      });
    } catch (error) {
      this.logger.error("Failed to append deck rows", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findDeckRow(
    sessionId: string,
    tmdbId: number,
  ): Promise<SessionDeckRow | null> {
    try {
      const [row] = await this.database
        .select()
        .from(sessionDeck)
        .where(
          and(
            eq(sessionDeck.session_id, sessionId),
            eq(sessionDeck.tmdb_id, tmdbId),
          ),
        )
        .limit(1);

      return row || null;
    } catch (error) {
      this.logger.error("Failed to find deck row", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async deleteDeck(sessionId: string): Promise<number> {
    try {
      const result = await this.database
        .delete(sessionDeck)
        .where(eq(sessionDeck.session_id, sessionId));

      return result.rowCount || 0;
    } catch (error) {
      this.logger.error("Failed to delete deck", error.stack);
      throw new InternalServerErrorException();
    }
  }

  /**
   * Deletes the decks of sessions not updated for `daysOld` days that also
   * have no swipe from the last `daysOld` days.
   */
  async deleteStaleDecks(daysOld: number): Promise<number> {
    try {
      const cutoff = sql`NOW() - make_interval(days => ${daysOld})`;
      const result = await this.database.delete(sessionDeck).where(
        inArray(
          sessionDeck.session_id,
          this.database
            .select({ id: pairSessions.id })
            .from(pairSessions)
            .where(
              and(
                sql`${pairSessions.updated_at} < ${cutoff}`,
                notExists(
                  this.database
                    .select({ one: sql`1` })
                    .from(swipes)
                    .where(
                      and(
                        eq(swipes.session_id, pairSessions.id),
                        sql`${swipes.created_at} >= ${cutoff}`,
                      ),
                    ),
                ),
              ),
            ),
        ),
      );

      return result.rowCount || 0;
    } catch (error) {
      this.logger.error("Failed to delete stale decks", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async findUserByUsernameOrEmail(
    username?: string,
    email?: string,
  ): Promise<User | null> {
    try {
      const conditions = [];
      if (username) {
        conditions.push(eq(users.name, username));
      }
      if (email) {
        conditions.push(eq(users.email, email));
      }

      if (conditions.length === 0) {
        return null;
      }

      const [user] = await this.database
        .select()
        .from(users)
        .where(or(...conditions))
        .limit(1);

      return user || null;
    } catch (error) {
      this.logger.error(
        "Failed to find user by username or email",
        error.stack,
      );
      throw new InternalServerErrorException();
    }
  }
}
