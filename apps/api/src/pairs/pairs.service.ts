import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";

import { User } from "@/auth/schema";
import {
  DiscoverFilters,
  DiscoverPage,
  MAX_TMDB_PAGES,
  TMDBMovie,
  TMDBService,
  TMDBTVShow,
} from "@/common/services/tmdb.service";

import {
  CreateSessionDto,
  GetMatchesDto,
  PairRequestAction,
  ProposeFiltersDto,
  RecordSwipeDto,
  SendPairRequestDto,
  SwipeDirection,
} from "./dto";
import { PairsGateway } from "./pairs.gateway";
import { DeckTitle, PairsRepository } from "./pairs.repository";
import {
  Pair,
  PairMatch,
  PairRequest,
  PairSession,
  SessionDeckRow,
  SessionFilter,
} from "./schema";

/** Pages in one deck extension that may give the user no row before the API gives up. */
const MAX_EMPTY_DECK_PAGES = 5;

/** Days after the last session update when the daily job deletes the deck. */
const STALE_DECK_DAYS = 30;

export type NextContent = {
  id: number;
  title: string;
  posterPath: string | null;
  overview: string;
  voteAverage?: number;
  releaseDate?: string;
  firstAirDate?: string;
};

@Injectable()
export class PairsService {
  private readonly logger = new Logger(PairsService.name);

  constructor(
    private readonly pairsRepository: PairsRepository,
    private readonly tmdbService: TMDBService,
    private readonly pairsGateway: PairsGateway,
  ) {}

  // ==================== Pair Requests ====================

  async sendPairRequest(
    user: User,
    dto: SendPairRequestDto,
  ): Promise<PairRequest> {
    if (!dto.username && !dto.email) {
      throw new BadRequestException(
        "Either username or email must be provided",
      );
    }

    // Find the requested user
    const requestedUser = await this.pairsRepository.findUserByUsernameOrEmail(
      dto.username,
      dto.email,
    );

    if (!requestedUser) {
      throw new NotFoundException("User not found");
    }

    // Check if trying to invite self
    if (requestedUser.id === user.id) {
      throw new BadRequestException("Cannot send pair request to yourself");
    }

    // Check if pair already exists
    const existingPair = await this.pairsRepository.findPair(
      user.id,
      requestedUser.id,
    );

    if (existingPair) {
      throw new BadRequestException("You are already paired with this user");
    }

    // Check if pending request already exists (in either direction)
    const existingRequest1 = await this.pairsRepository.findPendingRequest(
      user.id,
      requestedUser.id,
    );

    if (existingRequest1) {
      throw new BadRequestException(
        "You already have a pending request to this user",
      );
    }

    const existingRequest2 = await this.pairsRepository.findPendingRequest(
      requestedUser.id,
      user.id,
    );

    if (existingRequest2) {
      throw new BadRequestException(
        "This user has already sent you a pair request",
      );
    }

    // Create request with 7 days expiration
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const request = await this.pairsRepository.createPairRequest(
      user.id,
      requestedUser.id,
      expiresAt,
    );

    // Emit real-time notification to requested user
    this.pairsGateway.notifyPairRequest(requestedUser.id, {
      ...request,
      requester: {
        id: user.id,
        name: user.name,
        email: user.email,
        picture: user.picture,
      },
    });

    return request;
  }

  getPendingRequests(user: User): Promise<
    (PairRequest & {
      requester: Pick<User, "id" | "name" | "email" | "picture">;
    })[]
  > {
    return this.pairsRepository.getPendingRequestsForUser(user.id);
  }

  async respondToPairRequest(
    user: User,
    requestId: string,
    action: PairRequestAction,
  ): Promise<{ request: PairRequest; pair?: Pair }> {
    const request = await this.pairsRepository.findPairRequestById(requestId);

    if (!request) {
      throw new NotFoundException("Pair request not found");
    }

    // Verify the user is the requested user
    if (request.requested_id !== user.id) {
      throw new ForbiddenException(
        "You are not authorized to respond to this request",
      );
    }

    // Check if request is still pending
    if (request.status !== "pending") {
      throw new BadRequestException(
        "This request has already been responded to",
      );
    }

    // Check if request has expired
    if (new Date(request.expires_at) < new Date()) {
      throw new BadRequestException("This request has expired");
    }

    // Update request status
    const updatedRequest = await this.pairsRepository.updatePairRequestStatus(
      requestId,
      action === PairRequestAction.ACCEPT ? "accepted" : "rejected",
    );

    // If accepted, create the pair
    let pair: Pair | undefined;
    if (action === PairRequestAction.ACCEPT) {
      pair = await this.pairsRepository.createPair(
        request.requester_id,
        request.requested_id,
      );
    }

    // Emit real-time notification to requester
    this.pairsGateway.notifyPairRequestResponse(request.requester_id, {
      request: updatedRequest,
      pair,
      accepted: action === PairRequestAction.ACCEPT,
    });

    // The new partners learn whether the other is online.
    if (pair) {
      this.pairsGateway.notifyPairPresence(
        request.requester_id,
        request.requested_id,
      );
    }

    return { request: updatedRequest, pair };
  }

  // ==================== Pairs ====================

  getUserPairs(user: User): Promise<
    (Pair & {
      otherUser: Pick<User, "id" | "name" | "email" | "picture">;
    })[]
  > {
    return this.pairsRepository.getUserPairs(user.id);
  }

  async deletePair(user: User, pairId: string): Promise<Pair> {
    const pair = await this.pairsRepository.findPairById(pairId);

    if (!pair) {
      throw new NotFoundException("Pair not found");
    }

    // Verify user is part of this pair
    if (pair.user1_id !== user.id && pair.user2_id !== user.id) {
      throw new ForbiddenException("You are not part of this pair");
    }

    const deleted = await this.pairsRepository.deletePair(pairId);

    // The former partners no longer see each other online, and no socket
    // stays in the room of the deleted pair.
    this.pairsGateway.notifyPairEnded(pairId, pair.user1_id, pair.user2_id);

    return deleted;
  }

  // ==================== Sessions ====================

  async createSession(
    user: User,
    pairId: string,
    dto: CreateSessionDto,
  ): Promise<PairSession> {
    const pair = await this.pairsRepository.findPairById(pairId);

    if (!pair) {
      throw new NotFoundException("Pair not found");
    }

    // Verify user is part of this pair
    if (pair.user1_id !== user.id && pair.user2_id !== user.id) {
      throw new ForbiddenException("You are not part of this pair");
    }

    // Check if there's already an active session
    const activeSession = await this.pairsRepository.findActiveSession(pairId);

    if (activeSession) {
      throw new BadRequestException(
        "There is already an active session for this pair",
      );
    }

    const session = await this.pairsRepository.createSession(
      pairId,
      user.id,
      dto.mediaType,
    );

    // Emit real-time notification (pair room + each member's user room so partner gets it even when not on pair page)
    this.pairsGateway.notifySessionCreated(pairId, session, [
      pair.user1_id,
      pair.user2_id,
    ]);

    return session;
  }

  async getActiveSession(
    user: User,
    pairId: string,
  ): Promise<
    | (PairSession & {
        filters?: SessionFilter | null;
      })
    | null
  > {
    const pair = await this.pairsRepository.findPairById(pairId);

    if (!pair) {
      throw new NotFoundException("Pair not found");
    }

    // Verify user is part of this pair
    if (pair.user1_id !== user.id && pair.user2_id !== user.id) {
      throw new ForbiddenException("You are not part of this pair");
    }

    const session = await this.pairsRepository.findActiveSession(pairId);

    if (!session) {
      return null;
    }

    // Get filters if they exist
    const filters = await this.pairsRepository.getSessionFilters(session.id);

    return { ...session, filters };
  }

  async proposeFilters(
    user: User,
    sessionId: string,
    dto: ProposeFiltersDto,
  ): Promise<{ session: PairSession; filters: SessionFilter }> {
    const session = await this.pairsRepository.findSessionById(sessionId);

    if (!session) {
      throw new NotFoundException("Session not found");
    }

    const pair = await this.pairsRepository.findPairById(session.pair_id);

    if (!pair) {
      throw new NotFoundException("Pair not found");
    }

    // Verify user is part of this pair
    if (pair.user1_id !== user.id && pair.user2_id !== user.id) {
      throw new ForbiddenException("You are not part of this pair");
    }

    // Verify session is in filter_pending status
    if (session.status !== "filter_pending") {
      throw new BadRequestException(
        "Filters can only be proposed for sessions in filter_pending status",
      );
    }

    // Validate year range
    if (dto.yearMin && dto.yearMax && dto.yearMin > dto.yearMax) {
      throw new BadRequestException("yearMin cannot be greater than yearMax");
    }

    // Create or update filters
    const filters = await this.pairsRepository.createOrUpdateSessionFilters(
      sessionId,
      {
        yearMin: dto.yearMin,
        yearMax: dto.yearMax,
        genreIds: dto.genreIds,
      },
    );

    // Update session to mark filters as proposed
    const updatedSession = await this.pairsRepository.updateSessionStatus(
      sessionId,
      "filter_pending",
      {
        filters_proposed_at: new Date(),
      },
    );

    // Emit real-time notification
    this.pairsGateway.notifyFiltersProposed(session.pair_id, {
      session: updatedSession,
    });

    return { session: updatedSession, filters };
  }

  async acceptFilters(
    user: User,
    sessionId: string,
  ): Promise<{ session: PairSession; filters: SessionFilter }> {
    const session = await this.pairsRepository.findSessionById(sessionId);

    if (!session) {
      throw new NotFoundException("Session not found");
    }

    const pair = await this.pairsRepository.findPairById(session.pair_id);

    if (!pair) {
      throw new NotFoundException("Pair not found");
    }

    // Verify user is part of this pair
    if (pair.user1_id !== user.id && pair.user2_id !== user.id) {
      throw new ForbiddenException("You are not part of this pair");
    }

    // Verify user is not the one who created the session
    if (session.created_by_user_id === user.id) {
      throw new BadRequestException(
        "You cannot accept filters for a session you created",
      );
    }

    // Verify session is in filter_pending status with proposed filters
    if (session.status !== "filter_pending" || !session.filters_proposed_at) {
      throw new BadRequestException(
        "Filters must be proposed before they can be accepted",
      );
    }

    // Get filters
    const filters = await this.pairsRepository.getSessionFilters(sessionId);

    if (!filters) {
      throw new NotFoundException("Filters not found");
    }

    // Update session to active
    const updatedSession = await this.pairsRepository.updateSessionStatus(
      sessionId,
      "active",
      {
        filters_accepted_at: new Date(),
      },
    );

    // Emit real-time notification
    this.pairsGateway.notifyFiltersAccepted(session.pair_id, {
      session: updatedSession,
    });

    return { session: updatedSession, filters };
  }

  async endSession(user: User, sessionId: string): Promise<PairSession> {
    const session = await this.pairsRepository.findSessionById(sessionId);

    if (!session) {
      throw new NotFoundException("Session not found");
    }

    const pair = await this.pairsRepository.findPairById(session.pair_id);

    if (!pair) {
      throw new NotFoundException("Pair not found");
    }

    // Verify user is part of this pair
    if (pair.user1_id !== user.id && pair.user2_id !== user.id) {
      throw new ForbiddenException("You are not part of this pair");
    }

    // Verify session is not already completed
    if (session.status === "completed") {
      throw new BadRequestException("Session is already completed");
    }

    // Update session to completed
    const completedSession = await this.pairsRepository.updateSessionStatus(
      sessionId,
      "completed",
      {
        ended_at: new Date(),
      },
    );

    // The deck is not needed any more; the daily job removes what a failed delete leaves
    try {
      await this.pairsRepository.deleteDeck(sessionId);
    } catch (error) {
      this.logger.error(
        `Failed to delete the deck of session ${sessionId}`,
        error.stack,
      );
    }

    // Emit real-time notification
    this.pairsGateway.notifySessionEnded(session.pair_id, completedSession);

    return completedSession;
  }

  // ==================== Swiping ====================

  async getNextContent(
    user: User,
    sessionId: string,
  ): Promise<NextContent | null> {
    const session = await this.pairsRepository.findSessionById(sessionId);

    if (!session) {
      throw new NotFoundException("Session not found");
    }

    const pair = await this.pairsRepository.findPairById(session.pair_id);

    if (!pair) {
      throw new NotFoundException("Pair not found");
    }

    // Verify user is part of this pair
    if (pair.user1_id !== user.id && pair.user2_id !== user.id) {
      throw new ForbiddenException("You are not part of this pair");
    }

    // Verify session is active
    if (session.status !== "active") {
      throw new BadRequestException(
        "Session must be active to get next content",
      );
    }

    // Both members read the same deck, so both get the same titles in the same order
    const row =
      (await this.pairsRepository.getNextDeckRowForUser(sessionId, user.id)) ??
      (await this.extendDeck(session, user.id));

    if (!row) {
      return null;
    }

    return {
      id: row.tmdb_id,
      title: row.title,
      posterPath: row.poster_path,
      overview: row.overview ?? "",
      voteAverage: row.vote_average ?? undefined,
      releaseDate:
        session.media_type === "movie"
          ? (row.release_date ?? undefined)
          : undefined,
      firstAirDate:
        session.media_type === "tv"
          ? (row.release_date ?? undefined)
          : undefined,
    };
  }

  /**
   * Appends TMDB discover pages to the deck until the user has a title to
   * swipe. An empty deck starts at a random page; later pages follow in
   * order and wrap to page 1 after the last one. Answers null when the deck
   * is back at its first page, TMDB reports no pages, or
   * MAX_EMPTY_DECK_PAGES pages gave the user no row.
   */
  private async extendDeck(
    session: PairSession,
    userId: string,
  ): Promise<SessionDeckRow | null> {
    const filters = await this.pairsRepository.getSessionFilters(session.id);
    const discoverFilters: DiscoverFilters = {
      yearMin: filters?.year_min || undefined,
      yearMax: filters?.year_max || undefined,
      genreIds: filters?.genre_ids || undefined,
    };
    const fetchPage = (page: number) =>
      this.fetchDeckPage(session.media_type, discoverFilters, page);

    const state = await this.pairsRepository.getDeckState(session.id);
    let firstPage: number;
    let page: number;
    // The source page of the last deck row as this request knows it; null: empty deck
    let expectedLastPage: number | null = null;
    let prefetched: DiscoverPage<DeckTitle> | null = null;

    if (
      state.count === 0 ||
      state.firstPage === null ||
      state.lastPage === null
    ) {
      const pageOne = await fetchPage(1);
      if (pageOne.totalPages === 0) {
        return null;
      }
      page = Math.floor(Math.random() * pageOne.totalPages) + 1;
      firstPage = page;
      if (page === 1) {
        prefetched = pageOne;
      }
    } else {
      firstPage = state.firstPage;
      expectedLastPage = state.lastPage;
      page = this.pageAfter(state.lastPage, null);
      if (page === firstPage) {
        return null;
      }
    }

    let emptyPages = 0;
    while (emptyPages < MAX_EMPTY_DECK_PAGES) {
      const result = prefetched ?? (await fetchPage(page));
      prefetched = null;

      if (result.totalPages === 0) {
        return null;
      }

      let inserted = 0;
      if (page <= result.totalPages) {
        inserted = await this.pairsRepository.appendDeckRows(
          session.id,
          page,
          result.results,
          expectedLastPage,
        );
        if (inserted === 0) {
          await this.assertSessionStillActive(session.id);
        }
        // Read again even when nothing was added: a parallel request may have extended the deck
        const row = await this.pairsRepository.getNextDeckRowForUser(
          session.id,
          userId,
        );
        if (row) {
          return row;
        }
      }

      // The page gave this user no row (also when it added rows the user already swiped)
      emptyPages++;

      if (inserted > 0) {
        expectedLastPage = page;
      } else {
        const current = await this.pairsRepository.getDeckState(session.id);
        if (
          current.lastPage !== expectedLastPage &&
          current.firstPage !== null &&
          current.lastPage !== null
        ) {
          // A parallel request extended the deck: continue after its last page
          firstPage = current.firstPage;
          expectedLastPage = current.lastPage;
          page = this.pageAfter(current.lastPage, result.totalPages);
          if (page === firstPage) {
            return null;
          }
          continue;
        }
      }

      page = this.pageAfter(page, result.totalPages);
      if (page === firstPage) {
        return null;
      }
    }

    return null;
  }

  /** The same answer as the status check of getNextContent, for a session that ended meanwhile. */
  private async assertSessionStillActive(sessionId: string): Promise<void> {
    const current = await this.pairsRepository.findSessionById(sessionId);
    if (current?.status !== "active") {
      throw new BadRequestException(
        "Session must be active to get next content",
      );
    }
  }

  /** The page after `page`, wrapping to 1 after the last TMDB page. */
  private pageAfter(page: number, totalPages: number | null): number {
    const lastPage = Math.min(totalPages ?? MAX_TMDB_PAGES, MAX_TMDB_PAGES);
    return page >= lastPage ? 1 : page + 1;
  }

  private async fetchDeckPage(
    mediaType: "movie" | "tv",
    filters: DiscoverFilters,
    page: number,
  ): Promise<DiscoverPage<DeckTitle>> {
    if (mediaType === "movie") {
      const result = await this.tmdbService.discoverMoviesPage(filters, page);
      return {
        totalPages: result.totalPages,
        results: result.results
          // A title is required for the deck and the match
          .filter((movie: TMDBMovie) => Boolean(movie.title))
          .map((movie: TMDBMovie) => ({
            tmdb_id: movie.id,
            title: movie.title,
            poster_path: movie.poster_path || null,
            overview: movie.overview || null,
            vote_average: movie.vote_average ?? null,
            release_date: movie.release_date || null,
          })),
      };
    }

    const result = await this.tmdbService.discoverTVShowsPage(filters, page);
    return {
      totalPages: result.totalPages,
      results: result.results
        .filter((show: TMDBTVShow) => Boolean(show.name))
        .map((show: TMDBTVShow) => ({
          tmdb_id: show.id,
          title: show.name,
          poster_path: show.poster_path || null,
          overview: show.overview || null,
          vote_average: show.vote_average ?? null,
          release_date: show.first_air_date || null,
        })),
    };
  }

  async recordSwipe(
    user: User,
    sessionId: string,
    dto: RecordSwipeDto,
  ): Promise<{ matched: boolean; match?: PairMatch }> {
    const session = await this.pairsRepository.findSessionById(sessionId);

    if (!session) {
      throw new NotFoundException("Session not found");
    }

    const pair = await this.pairsRepository.findPairById(session.pair_id);

    if (!pair) {
      throw new NotFoundException("Pair not found");
    }

    // Verify user is part of this pair
    if (pair.user1_id !== user.id && pair.user2_id !== user.id) {
      throw new ForbiddenException("You are not part of this pair");
    }

    // Verify session is active
    if (session.status !== "active") {
      throw new BadRequestException("Session must be active to record swipes");
    }

    const deckRow = await this.pairsRepository.findDeckRow(
      sessionId,
      dto.tmdbId,
    );

    if (!deckRow) {
      throw new BadRequestException("This title is not in the session deck");
    }

    // A repeated swipe changes nothing: answer the stored state
    const existingSwipe = await this.pairsRepository.findSwipe(
      sessionId,
      user.id,
      dto.tmdbId,
    );

    if (existingSwipe) {
      return this.storedSwipeResult(sessionId, dto.tmdbId);
    }

    const swipe = await this.pairsRepository.createSwipe(
      sessionId,
      user.id,
      dto.tmdbId,
      session.media_type,
      dto.direction,
    );

    // null: a parallel request of the same user stored this swipe first
    if (!swipe) {
      return this.storedSwipeResult(sessionId, dto.tmdbId);
    }

    // Emit real-time notification to partner
    this.pairsGateway.notifyPartnerSwiped(session.pair_id, user.id, {
      tmdbId: dto.tmdbId,
      direction: dto.direction,
      userId: user.id,
    });

    // If swipe is right, check for match
    if (dto.direction === SwipeDirection.RIGHT) {
      const oppositeSwipe = await this.pairsRepository.findOppositeUserSwipe(
        sessionId,
        dto.tmdbId,
        user.id,
      );

      // If opposite user also swiped right, create a match
      if (oppositeSwipe && oppositeSwipe.direction === "right") {
        const match = await this.pairsRepository.createMatch(
          pair.id,
          sessionId,
          dto.tmdbId,
          session.media_type,
          deckRow.title,
          deckRow.poster_path,
          // The match payload carries overview as a string
          deckRow.overview ?? "",
        );

        // null: the partner's parallel request created the match and notified
        if (!match) {
          return this.storedSwipeResult(sessionId, dto.tmdbId);
        }

        // Emit real-time notification for match
        this.pairsGateway.notifyMatch(pair.id, match);

        return { matched: true, match };
      }
    }

    return { matched: false };
  }

  private async storedSwipeResult(
    sessionId: string,
    tmdbId: number,
  ): Promise<{ matched: boolean; match?: PairMatch }> {
    const match = await this.pairsRepository.findMatch(sessionId, tmdbId);
    return match ? { matched: true, match } : { matched: false };
  }

  // ==================== Matches ====================

  async getMatches(
    user: User,
    pairId: string,
    dto: GetMatchesDto,
  ): Promise<PairMatch[]> {
    const pair = await this.pairsRepository.findPairById(pairId);

    if (!pair) {
      throw new NotFoundException("Pair not found");
    }

    // Verify user is part of this pair
    if (pair.user1_id !== user.id && pair.user2_id !== user.id) {
      throw new ForbiddenException("You are not part of this pair");
    }

    return this.pairsRepository.getMatches(pairId, {
      mediaType: dto.mediaType,
      markedWatched: dto.markedWatched,
    });
  }

  async markMatchAsWatched(
    user: User,
    matchId: string,
    watched: boolean,
  ): Promise<PairMatch> {
    const match = await this.pairsRepository.findMatchById(matchId);

    if (!match) {
      throw new NotFoundException("Match not found");
    }

    const pair = await this.pairsRepository.findPairById(match.pair_id);

    if (!pair) {
      throw new NotFoundException("Pair not found");
    }

    // Verify user is part of this pair
    if (pair.user1_id !== user.id && pair.user2_id !== user.id) {
      throw new ForbiddenException("You are not part of this pair");
    }

    const updatedMatch = await this.pairsRepository.updateMatchWatchedStatus(
      matchId,
      watched,
    );

    // Emit real-time notification
    this.pairsGateway.notifyMatchWatchedUpdate(match.pair_id, {
      matchId,
      markedWatched: watched,
    });

    return updatedMatch;
  }

  // ==================== Scheduled Jobs ====================

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async cleanupOldSwipes() {
    this.logger.log("Running scheduled cleanup of old swipes...");

    try {
      const deletedCount =
        await this.pairsRepository.deleteOldSwipesOfCompletedSessions(30);
      this.logger.log(
        `Deleted ${deletedCount} swipes older than 30 days of completed sessions`,
      );
    } catch (error) {
      this.logger.error("Failed to cleanup old swipes", error.stack);
    }

    try {
      const deletedRows =
        await this.pairsRepository.deleteStaleDecks(STALE_DECK_DAYS);
      this.logger.log(
        `Deleted ${deletedRows} deck rows of sessions not updated for ${STALE_DECK_DAYS} days`,
      );
    } catch (error) {
      this.logger.error("Failed to cleanup stale decks", error.stack);
    }
  }
}
