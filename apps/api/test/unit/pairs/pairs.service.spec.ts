import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";

import { User } from "@/auth/schema";
import { TMDBService } from "@/common/services/tmdb.service";
import {
  CreateSessionDto,
  MediaType,
  PairRequestAction,
  ProposeFiltersDto,
  RecordSwipeDto,
  SendPairRequestDto,
  SwipeDirection,
} from "@/pairs/dto";
import { PairsGateway } from "@/pairs/pairs.gateway";
import { DeckTitle, PairsRepository } from "@/pairs/pairs.repository";
import { PairsService } from "@/pairs/pairs.service";
import {
  Pair,
  PairMatch,
  PairRequest,
  PairSession,
  SessionDeckRow,
  SessionFilter,
  Swipe,
} from "@/pairs/schema";

// Mock data
const mockUser1: User = {
  id: "user-1",
  name: "User One",
  email: "user1@example.com",
  password: "hashed_password",
  picture: "https://example.com/avatar1.jpg",
  email_confirmed: true,
  email_confirmed_once: true,
  created_at: new Date("2023-12-01T10:00:00Z"),
  updated_at: new Date("2023-12-01T10:00:00Z"),
};

const mockUser2: User = {
  id: "user-2",
  name: "User Two",
  email: "user2@example.com",
  password: "hashed_password",
  picture: "https://example.com/avatar2.jpg",
  email_confirmed: true,
  email_confirmed_once: true,
  created_at: new Date("2023-12-01T10:00:00Z"),
  updated_at: new Date("2023-12-01T10:00:00Z"),
};

const mockPairRequest: PairRequest = {
  id: "request-1",
  requester_id: mockUser1.id,
  requested_id: mockUser2.id,
  status: "pending",
  expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
  created_at: new Date("2024-01-08T00:00:00Z"),
  updated_at: new Date("2024-01-08T00:00:00Z"),
};

const mockPair: Pair = {
  id: "pair-1",
  user1_id: mockUser1.id,
  user2_id: mockUser2.id,
  created_at: new Date("2024-01-08T00:00:00Z"),
};

const mockSession: PairSession = {
  id: "session-1",
  pair_id: mockPair.id,
  created_by_user_id: mockUser1.id,
  media_type: "movie",
  status: "filter_pending",
  filters_proposed_at: null,
  filters_accepted_at: null,
  ended_at: null,
  created_at: new Date("2024-01-08T00:00:00Z"),
  updated_at: new Date("2024-01-08T00:00:00Z"),
};

const mockFilters: SessionFilter = {
  id: "filter-1",
  session_id: mockSession.id,
  year_min: 2000,
  year_max: 2024,
  genre_ids: [28, 12],
  created_at: new Date("2024-01-08T00:00:00Z"),
  updated_at: new Date("2024-01-08T00:00:00Z"),
};

const mockSwipe: Swipe = {
  id: "swipe-1",
  session_id: mockSession.id,
  user_id: mockUser1.id,
  tmdb_id: 550,
  media_type: "movie",
  direction: "right",
  created_at: new Date("2024-01-08T00:00:00Z"),
};

const mockMatch: PairMatch = {
  id: "match-1",
  pair_id: mockPair.id,
  session_id: mockSession.id,
  tmdb_id: 550,
  media_type: "movie",
  title: "Fight Club",
  poster_path: "/poster.jpg",
  overview: "An overview",
  matched_at: new Date("2024-01-08T00:00:00Z"),
  marked_watched: false,
};

const mockDeckRow: SessionDeckRow = {
  id: "deck-1",
  session_id: mockSession.id,
  position: 0,
  source_page: 3,
  tmdb_id: 550,
  title: "Fight Club",
  poster_path: "/poster.jpg",
  overview: "An overview",
  vote_average: 8.4,
  release_date: "1999-10-15",
  created_at: new Date("2024-01-08T00:00:00Z"),
  updated_at: new Date("2024-01-08T00:00:00Z"),
};

const movie = (id: number) => ({
  id,
  title: `Movie ${id}`,
  poster_path: `/movie-${id}.jpg`,
  overview: `Overview ${id}`,
  vote_average: 7,
  release_date: "2020-01-01",
  genre_ids: [28],
});

const moviePage = (ids: number[], totalPages: number) => ({
  results: ids.map(movie),
  totalPages,
});

// Mock repository
const mockPairsRepository = {
  findUserByUsernameOrEmail: jest.fn(),
  findPair: jest.fn(),
  findPendingRequest: jest.fn(),
  createPairRequest: jest.fn(),
  getPendingRequestsForUser: jest.fn(),
  findPairRequestById: jest.fn(),
  updatePairRequestStatus: jest.fn(),
  createPair: jest.fn(),
  getUserPairs: jest.fn(),
  findPairById: jest.fn(),
  deletePair: jest.fn(),
  createSession: jest.fn(),
  findActiveSession: jest.fn(),
  findSessionById: jest.fn(),
  updateSessionStatus: jest.fn(),
  createOrUpdateSessionFilters: jest.fn(),
  getSessionFilters: jest.fn(),
  createSwipe: jest.fn(),
  findOppositeUserSwipe: jest.fn(),
  findSwipe: jest.fn(),
  createMatch: jest.fn(),
  findMatch: jest.fn(),
  getMatches: jest.fn(),
  findMatchById: jest.fn(),
  updateMatchWatchedStatus: jest.fn(),
  deleteOldSwipesOfCompletedSessions: jest.fn(),
  getNextDeckRowForUser: jest.fn(),
  getDeckState: jest.fn(),
  appendDeckRows: jest.fn(),
  findDeckRow: jest.fn(),
  deleteDeck: jest.fn(),
  deleteStaleDecks: jest.fn(),
};

// Mock TMDB service
const mockTMDBService = {
  discoverMoviesPage: jest.fn(),
  discoverTVShowsPage: jest.fn(),
  getMovieGenres: jest.fn(),
  getTVGenres: jest.fn(),
};

// Mock WebSocket Gateway
const mockPairsGateway = {
  notifyPairRequest: jest.fn(),
  notifyPairRequestResponse: jest.fn(),
  notifyPairPresence: jest.fn(),
  notifyPairEnded: jest.fn(),
  notifySessionCreated: jest.fn(),
  notifyFiltersProposed: jest.fn(),
  notifyFiltersAccepted: jest.fn(),
  notifySessionEnded: jest.fn(),
  notifyPartnerSwiped: jest.fn(),
  notifyMatch: jest.fn(),
  notifyMatchWatchedUpdate: jest.fn(),
};

describe("PairsService", () => {
  let service: PairsService;
  let repository: PairsRepository;
  let tmdbService: TMDBService;
  let gateway: PairsGateway;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PairsService,
        {
          provide: PairsRepository,
          useValue: mockPairsRepository,
        },
        {
          provide: TMDBService,
          useValue: mockTMDBService,
        },
        {
          provide: PairsGateway,
          useValue: mockPairsGateway,
        },
      ],
    }).compile();

    service = module.get<PairsService>(PairsService);
    repository = module.get<PairsRepository>(PairsRepository);
    tmdbService = module.get<TMDBService>(TMDBService);
    gateway = module.get<PairsGateway>(PairsGateway);
  });

  afterEach(() => {
    jest.resetAllMocks();
    jest.restoreAllMocks();
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("sendPairRequest", () => {
    it("should send a pair request successfully", async () => {
      const dto: SendPairRequestDto = { username: "User Two" };

      mockPairsRepository.findUserByUsernameOrEmail.mockResolvedValue(
        mockUser2,
      );
      mockPairsRepository.findPair.mockResolvedValue(null);
      mockPairsRepository.findPendingRequest.mockResolvedValue(null);
      mockPairsRepository.createPairRequest.mockResolvedValue(mockPairRequest);

      const result = await service.sendPairRequest(mockUser1, dto);

      expect(repository.findUserByUsernameOrEmail).toHaveBeenCalledWith(
        "User Two",
        undefined,
      );
      expect(repository.createPairRequest).toHaveBeenCalled();
      expect(result).toEqual(mockPairRequest);
    });

    it("should throw error if user not found", async () => {
      const dto: SendPairRequestDto = { username: "NonExistent" };

      mockPairsRepository.findUserByUsernameOrEmail.mockResolvedValue(null);

      await expect(service.sendPairRequest(mockUser1, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it("should throw error if trying to invite self", async () => {
      const dto: SendPairRequestDto = { username: "User One" };

      mockPairsRepository.findUserByUsernameOrEmail.mockResolvedValue(
        mockUser1,
      );

      await expect(service.sendPairRequest(mockUser1, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw error if pair already exists", async () => {
      const dto: SendPairRequestDto = { username: "User Two" };

      mockPairsRepository.findUserByUsernameOrEmail.mockResolvedValue(
        mockUser2,
      );
      mockPairsRepository.findPair.mockResolvedValue(mockPair);

      await expect(service.sendPairRequest(mockUser1, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("should throw error if pending request already exists", async () => {
      const dto: SendPairRequestDto = { username: "User Two" };

      mockPairsRepository.findUserByUsernameOrEmail.mockResolvedValue(
        mockUser2,
      );
      mockPairsRepository.findPair.mockResolvedValue(null);
      mockPairsRepository.findPendingRequest.mockResolvedValueOnce(
        mockPairRequest,
      );

      await expect(service.sendPairRequest(mockUser1, dto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe("respondToPairRequest", () => {
    it("should accept a pair request and create pair", async () => {
      mockPairsRepository.findPairRequestById.mockResolvedValue(
        mockPairRequest,
      );
      mockPairsRepository.updatePairRequestStatus.mockResolvedValue({
        ...mockPairRequest,
        status: "accepted",
      });
      mockPairsRepository.createPair.mockResolvedValue(mockPair);

      const result = await service.respondToPairRequest(
        mockUser2,
        mockPairRequest.id,
        PairRequestAction.ACCEPT,
      );

      expect(repository.updatePairRequestStatus).toHaveBeenCalledWith(
        mockPairRequest.id,
        "accepted",
      );
      expect(repository.createPair).toHaveBeenCalled();
      expect(result.pair).toEqual(mockPair);
    });

    it("should send presence to both members after the pair is created", async () => {
      mockPairsRepository.findPairRequestById.mockResolvedValue(
        mockPairRequest,
      );
      mockPairsRepository.updatePairRequestStatus.mockResolvedValue({
        ...mockPairRequest,
        status: "accepted",
      });
      mockPairsRepository.createPair.mockResolvedValue(mockPair);

      await service.respondToPairRequest(
        mockUser2,
        mockPairRequest.id,
        PairRequestAction.ACCEPT,
      );

      expect(gateway.notifyPairPresence).toHaveBeenCalledWith(
        mockUser1.id,
        mockUser2.id,
      );
      expect(
        mockPairsGateway.notifyPairPresence.mock.invocationCallOrder[0],
      ).toBeGreaterThan(
        mockPairsRepository.createPair.mock.invocationCallOrder[0],
      );
    });

    it("should reject a pair request without creating pair", async () => {
      mockPairsRepository.findPairRequestById.mockResolvedValue(
        mockPairRequest,
      );
      mockPairsRepository.updatePairRequestStatus.mockResolvedValue({
        ...mockPairRequest,
        status: "rejected",
      });

      const result = await service.respondToPairRequest(
        mockUser2,
        mockPairRequest.id,
        PairRequestAction.REJECT,
      );

      expect(repository.updatePairRequestStatus).toHaveBeenCalledWith(
        mockPairRequest.id,
        "rejected",
      );
      expect(repository.createPair).not.toHaveBeenCalled();
      expect(result.pair).toBeUndefined();
      expect(gateway.notifyPairPresence).not.toHaveBeenCalled();
    });

    it("should throw error if not the requested user", async () => {
      mockPairsRepository.findPairRequestById.mockResolvedValue(
        mockPairRequest,
      );

      await expect(
        service.respondToPairRequest(
          mockUser1,
          mockPairRequest.id,
          PairRequestAction.ACCEPT,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it("should throw error if request already responded to", async () => {
      mockPairsRepository.findPairRequestById.mockResolvedValue({
        ...mockPairRequest,
        status: "accepted",
      });

      await expect(
        service.respondToPairRequest(
          mockUser2,
          mockPairRequest.id,
          PairRequestAction.ACCEPT,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("deletePair", () => {
    it("should delete the pair, then end the pair presence and room with the pair id", async () => {
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      mockPairsRepository.deletePair.mockResolvedValue(mockPair);

      const result = await service.deletePair(mockUser2, mockPair.id);

      expect(repository.deletePair).toHaveBeenCalledWith(mockPair.id);
      expect(result).toEqual(mockPair);
      expect(gateway.notifyPairEnded).toHaveBeenCalledWith(
        mockPair.id,
        mockUser1.id,
        mockUser2.id,
      );
      expect(
        mockPairsGateway.notifyPairEnded.mock.invocationCallOrder[0],
      ).toBeGreaterThan(
        mockPairsRepository.deletePair.mock.invocationCallOrder[0],
      );
    });

    it("should send nothing when the user is not a member", async () => {
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      const otherUser: User = { ...mockUser1, id: "user-3" };

      await expect(service.deletePair(otherUser, mockPair.id)).rejects.toThrow(
        ForbiddenException,
      );
      expect(repository.deletePair).not.toHaveBeenCalled();
      expect(gateway.notifyPairEnded).not.toHaveBeenCalled();
    });

    it("should send nothing when the delete fails", async () => {
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      mockPairsRepository.deletePair.mockRejectedValue(new Error("db down"));

      await expect(service.deletePair(mockUser1, mockPair.id)).rejects.toThrow(
        "db down",
      );
      expect(gateway.notifyPairEnded).not.toHaveBeenCalled();
    });
  });

  describe("createSession", () => {
    it("should create a session successfully", async () => {
      const dto: CreateSessionDto = { mediaType: MediaType.MOVIE };

      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      mockPairsRepository.findActiveSession.mockResolvedValue(null);
      mockPairsRepository.createSession.mockResolvedValue(mockSession);

      const result = await service.createSession(mockUser1, mockPair.id, dto);

      expect(repository.createSession).toHaveBeenCalledWith(
        mockPair.id,
        mockUser1.id,
        "movie",
      );
      expect(result).toEqual(mockSession);
    });

    it("should throw error if pair not found", async () => {
      const dto: CreateSessionDto = { mediaType: MediaType.MOVIE };

      mockPairsRepository.findPairById.mockResolvedValue(null);

      await expect(
        service.createSession(mockUser1, "invalid-pair", dto),
      ).rejects.toThrow(NotFoundException);
    });

    it("should throw error if active session exists", async () => {
      const dto: CreateSessionDto = { mediaType: MediaType.MOVIE };

      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      mockPairsRepository.findActiveSession.mockResolvedValue(mockSession);

      await expect(
        service.createSession(mockUser1, mockPair.id, dto),
      ).rejects.toThrow(BadRequestException);
    });

    it("should throw error if user not part of pair", async () => {
      const dto: CreateSessionDto = { mediaType: MediaType.MOVIE };
      const otherUser: User = { ...mockUser1, id: "user-3" };

      mockPairsRepository.findPairById.mockResolvedValue(mockPair);

      await expect(
        service.createSession(otherUser, mockPair.id, dto),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe("proposeFilters", () => {
    it("should propose filters successfully", async () => {
      const dto: ProposeFiltersDto = {
        yearMin: 2000,
        yearMax: 2024,
        genreIds: [28, 12],
      };

      mockPairsRepository.findSessionById.mockResolvedValue(mockSession);
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      mockPairsRepository.createOrUpdateSessionFilters.mockResolvedValue(
        mockFilters,
      );
      mockPairsRepository.updateSessionStatus.mockResolvedValue({
        ...mockSession,
        filters_proposed_at: new Date(),
      });

      const result = await service.proposeFilters(
        mockUser1,
        mockSession.id,
        dto,
      );

      expect(repository.createOrUpdateSessionFilters).toHaveBeenCalled();
      expect(result.filters).toEqual(mockFilters);
    });

    it("should throw error if yearMin > yearMax", async () => {
      const dto: ProposeFiltersDto = {
        yearMin: 2024,
        yearMax: 2000,
      };

      mockPairsRepository.findSessionById.mockResolvedValue(mockSession);
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);

      await expect(
        service.proposeFilters(mockUser1, mockSession.id, dto),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("endSession", () => {
    it("should delete the deck when the session ends", async () => {
      const activeSession = { ...mockSession, status: "active" as const };
      const completed = { ...activeSession, status: "completed" as const };

      mockPairsRepository.findSessionById.mockResolvedValue(activeSession);
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      mockPairsRepository.updateSessionStatus.mockResolvedValue(completed);
      mockPairsRepository.deleteDeck.mockResolvedValue(20);

      const result = await service.endSession(mockUser1, mockSession.id);

      expect(repository.deleteDeck).toHaveBeenCalledWith(mockSession.id);
      expect(gateway.notifySessionEnded).toHaveBeenCalledWith(
        mockPair.id,
        completed,
      );
      expect(result).toEqual(completed);
    });

    it("should end the session and notify when the deck delete fails", async () => {
      const activeSession = { ...mockSession, status: "active" as const };
      const completed = { ...activeSession, status: "completed" as const };

      mockPairsRepository.findSessionById.mockResolvedValue(activeSession);
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      mockPairsRepository.updateSessionStatus.mockResolvedValue(completed);
      mockPairsRepository.deleteDeck.mockRejectedValue(
        new InternalServerErrorException(),
      );

      const result = await service.endSession(mockUser1, mockSession.id);

      expect(result).toEqual(completed);
      expect(gateway.notifySessionEnded).toHaveBeenCalledWith(
        mockPair.id,
        completed,
      );
    });

    it("should throw error and keep the deck when the session is already completed", async () => {
      mockPairsRepository.findSessionById.mockResolvedValue({
        ...mockSession,
        status: "completed",
      });
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);

      await expect(
        service.endSession(mockUser1, mockSession.id),
      ).rejects.toThrow(BadRequestException);
      expect(repository.deleteDeck).not.toHaveBeenCalled();
    });
  });

  describe("getNextContent", () => {
    const activeSession = { ...mockSession, status: "active" as const };

    beforeEach(() => {
      mockPairsRepository.findSessionById.mockResolvedValue(activeSession);
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      mockPairsRepository.getSessionFilters.mockResolvedValue(mockFilters);
    });

    it("should answer the next deck row without calling TMDB when the user has one", async () => {
      mockPairsRepository.getNextDeckRowForUser.mockResolvedValue(mockDeckRow);

      const result = await service.getNextContent(mockUser1, mockSession.id);

      expect(repository.getNextDeckRowForUser).toHaveBeenCalledWith(
        mockSession.id,
        mockUser1.id,
      );
      expect(tmdbService.discoverMoviesPage).not.toHaveBeenCalled();
      expect(result).toEqual({
        id: 550,
        title: "Fight Club",
        posterPath: "/poster.jpg",
        overview: "An overview",
        voteAverage: 8.4,
        releaseDate: "1999-10-15",
        firstAirDate: undefined,
      });
    });

    it("should map the stored date to firstAirDate when the session is for TV", async () => {
      mockPairsRepository.findSessionById.mockResolvedValue({
        ...activeSession,
        media_type: "tv",
      });
      mockPairsRepository.getNextDeckRowForUser.mockResolvedValue(mockDeckRow);

      const result = await service.getNextContent(mockUser1, mockSession.id);

      expect(result).toEqual(
        expect.objectContaining({
          releaseDate: undefined,
          firstAirDate: "1999-10-15",
        }),
      );
    });

    it("should start an empty deck at a random page when the deck is empty", async () => {
      jest.spyOn(Math, "random").mockReturnValue(0.6);
      mockPairsRepository.getNextDeckRowForUser
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockDeckRow);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: null,
        lastPage: null,
        count: 0,
      });
      mockTMDBService.discoverMoviesPage
        .mockResolvedValueOnce(moviePage([1, 2], 4))
        .mockResolvedValueOnce(moviePage([31, 32], 4));
      mockPairsRepository.appendDeckRows.mockResolvedValue(2);

      const result = await service.getNextContent(mockUser1, mockSession.id);

      expect(tmdbService.discoverMoviesPage).toHaveBeenNthCalledWith(
        1,
        { yearMin: 2000, yearMax: 2024, genreIds: [28, 12] },
        1,
      );
      expect(tmdbService.discoverMoviesPage).toHaveBeenNthCalledWith(
        2,
        { yearMin: 2000, yearMax: 2024, genreIds: [28, 12] },
        3,
      );
      expect(repository.appendDeckRows).toHaveBeenCalledTimes(1);
      expect(repository.appendDeckRows).toHaveBeenCalledWith(
        mockSession.id,
        3,
        [
          {
            tmdb_id: 31,
            title: "Movie 31",
            poster_path: "/movie-31.jpg",
            overview: "Overview 31",
            vote_average: 7,
            release_date: "2020-01-01",
          },
          expect.objectContaining({ tmdb_id: 32 }),
        ],
        null,
      );
      expect(result?.id).toBe(550);
    });

    it("should reuse the page 1 answer when the random start page is 1", async () => {
      jest.spyOn(Math, "random").mockReturnValue(0);
      mockPairsRepository.getNextDeckRowForUser
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockDeckRow);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: null,
        lastPage: null,
        count: 0,
      });
      mockTMDBService.discoverMoviesPage.mockResolvedValue(
        moviePage([1, 2], 4),
      );
      mockPairsRepository.appendDeckRows.mockResolvedValue(2);

      await service.getNextContent(mockUser1, mockSession.id);

      expect(tmdbService.discoverMoviesPage).toHaveBeenCalledTimes(1);
      expect(repository.appendDeckRows).toHaveBeenCalledWith(
        mockSession.id,
        1,
        expect.arrayContaining([expect.objectContaining({ tmdb_id: 1 })]),
        null,
      );
    });

    it("should map TV titles to deck titles when the session is for TV", async () => {
      jest.spyOn(Math, "random").mockReturnValue(0);
      mockPairsRepository.findSessionById.mockResolvedValue({
        ...activeSession,
        media_type: "tv",
      });
      mockPairsRepository.getNextDeckRowForUser
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockDeckRow);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: null,
        lastPage: null,
        count: 0,
      });
      mockTMDBService.discoverTVShowsPage.mockResolvedValue({
        results: [
          {
            id: 77,
            name: "Show 77",
            poster_path: null,
            overview: "",
            vote_average: 6.5,
            first_air_date: "",
            genre_ids: [18],
          },
        ],
        totalPages: 1,
      });
      mockPairsRepository.appendDeckRows.mockResolvedValue(1);

      await service.getNextContent(mockUser1, mockSession.id);

      expect(tmdbService.discoverMoviesPage).not.toHaveBeenCalled();
      expect(repository.appendDeckRows).toHaveBeenCalledWith(
        mockSession.id,
        1,
        [
          {
            tmdb_id: 77,
            title: "Show 77",
            poster_path: null,
            overview: null,
            vote_average: 6.5,
            release_date: null,
          },
        ],
        null,
      );
    });

    it("should skip movies without a title when it appends a page", async () => {
      jest.spyOn(Math, "random").mockReturnValue(0);
      mockPairsRepository.getNextDeckRowForUser
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockDeckRow);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: null,
        lastPage: null,
        count: 0,
      });
      const { title: _title, ...untitled } = movie(2);
      mockTMDBService.discoverMoviesPage.mockResolvedValue({
        results: [movie(1), untitled, { ...movie(3), title: "" }, movie(4)],
        totalPages: 1,
      });
      mockPairsRepository.appendDeckRows.mockResolvedValue(2);

      await service.getNextContent(mockUser1, mockSession.id);

      expect(
        mockPairsRepository.appendDeckRows.mock.calls[0][2].map(
          (title: DeckTitle) => title.tmdb_id,
        ),
      ).toEqual([1, 4]);
    });

    it("should skip TV shows without a name when it appends a page", async () => {
      jest.spyOn(Math, "random").mockReturnValue(0);
      mockPairsRepository.findSessionById.mockResolvedValue({
        ...activeSession,
        media_type: "tv",
      });
      mockPairsRepository.getNextDeckRowForUser
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockDeckRow);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: null,
        lastPage: null,
        count: 0,
      });
      const show = (id: number, name?: string) => ({
        id,
        name,
        poster_path: null,
        overview: "",
        vote_average: 6,
        first_air_date: "2020-01-01",
        genre_ids: [18],
      });
      mockTMDBService.discoverTVShowsPage.mockResolvedValue({
        results: [show(7, "Show 7"), show(8), show(9, "")],
        totalPages: 1,
      });
      mockPairsRepository.appendDeckRows.mockResolvedValue(1);

      await service.getNextContent(mockUser1, mockSession.id);

      expect(
        mockPairsRepository.appendDeckRows.mock.calls[0][2].map(
          (title: DeckTitle) => title.tmdb_id,
        ),
      ).toEqual([7]);
    });

    it("should fetch the page after the last deck page when the user has swiped the deck", async () => {
      mockPairsRepository.getNextDeckRowForUser
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockDeckRow);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: 2,
        lastPage: 3,
        count: 20,
      });
      mockTMDBService.discoverMoviesPage.mockResolvedValue(
        moviePage([41, 42], 10),
      );
      mockPairsRepository.appendDeckRows.mockResolvedValue(2);

      await service.getNextContent(mockUser1, mockSession.id);

      expect(tmdbService.discoverMoviesPage).toHaveBeenCalledTimes(1);
      expect(tmdbService.discoverMoviesPage).toHaveBeenCalledWith(
        expect.anything(),
        4,
      );
      expect(repository.appendDeckRows).toHaveBeenCalledWith(
        mockSession.id,
        4,
        expect.any(Array),
        3,
      );
    });

    it("should wrap to page 1 when the next page is past the last TMDB page", async () => {
      mockPairsRepository.getNextDeckRowForUser
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockDeckRow);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: 2,
        lastPage: 3,
        count: 20,
      });
      mockTMDBService.discoverMoviesPage
        .mockResolvedValueOnce(moviePage([], 3))
        .mockResolvedValueOnce(moviePage([1, 2], 3));
      mockPairsRepository.appendDeckRows.mockResolvedValue(2);

      const result = await service.getNextContent(mockUser1, mockSession.id);

      expect(tmdbService.discoverMoviesPage).toHaveBeenNthCalledWith(
        1,
        expect.anything(),
        4,
      );
      expect(tmdbService.discoverMoviesPage).toHaveBeenNthCalledWith(
        2,
        expect.anything(),
        1,
      );
      expect(repository.appendDeckRows).toHaveBeenCalledTimes(1);
      expect(repository.appendDeckRows).toHaveBeenCalledWith(
        mockSession.id,
        1,
        expect.any(Array),
        3,
      );
      expect(result?.id).toBe(550);
    });

    it("should answer null when the wrap reaches the first deck page", async () => {
      mockPairsRepository.getNextDeckRowForUser.mockResolvedValue(null);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: 1,
        lastPage: 3,
        count: 25,
      });
      mockTMDBService.discoverMoviesPage.mockResolvedValue(moviePage([], 3));

      const result = await service.getNextContent(mockUser1, mockSession.id);

      expect(result).toBeNull();
      expect(tmdbService.discoverMoviesPage).toHaveBeenCalledTimes(1);
      expect(repository.appendDeckRows).not.toHaveBeenCalled();
    });

    it("should answer null without calling TMDB when the next page is the first deck page", async () => {
      mockPairsRepository.getNextDeckRowForUser.mockResolvedValue(null);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: 3,
        lastPage: 2,
        count: 25,
      });

      const result = await service.getNextContent(mockUser1, mockSession.id);

      expect(result).toBeNull();
      expect(tmdbService.discoverMoviesPage).not.toHaveBeenCalled();
      expect(repository.appendDeckRows).not.toHaveBeenCalled();
    });

    it("should answer null when TMDB reports no pages", async () => {
      mockPairsRepository.getNextDeckRowForUser.mockResolvedValue(null);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: null,
        lastPage: null,
        count: 0,
      });
      mockTMDBService.discoverMoviesPage.mockResolvedValue(moviePage([], 0));

      const result = await service.getNextContent(mockUser1, mockSession.id);

      expect(result).toBeNull();
      expect(tmdbService.discoverMoviesPage).toHaveBeenCalledTimes(1);
      expect(repository.appendDeckRows).not.toHaveBeenCalled();
    });

    it("should serve the row of a parallel request when the deck changed before the start append", async () => {
      jest.spyOn(Math, "random").mockReturnValue(0.6);
      mockPairsRepository.getNextDeckRowForUser
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockDeckRow);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: null,
        lastPage: null,
        count: 0,
      });
      mockTMDBService.discoverMoviesPage
        .mockResolvedValueOnce(moviePage([1, 2], 4))
        .mockResolvedValueOnce(moviePage([31, 32], 4));
      mockPairsRepository.appendDeckRows.mockResolvedValue(0);

      const result = await service.getNextContent(mockUser1, mockSession.id);

      expect(repository.appendDeckRows).toHaveBeenCalledTimes(1);
      expect(repository.appendDeckRows).toHaveBeenCalledWith(
        mockSession.id,
        3,
        expect.any(Array),
        null,
      );
      expect(result?.id).toBe(550);
    });

    it("should continue after the last page of a parallel request when the deck changed", async () => {
      mockPairsRepository.getNextDeckRowForUser.mockResolvedValueOnce(null);
      mockPairsRepository.getNextDeckRowForUser.mockResolvedValueOnce(null);
      mockPairsRepository.getNextDeckRowForUser.mockResolvedValueOnce(
        mockDeckRow,
      );
      mockPairsRepository.getDeckState
        .mockResolvedValueOnce({ firstPage: 1, lastPage: 1, count: 10 })
        .mockResolvedValueOnce({ firstPage: 1, lastPage: 2, count: 20 });
      mockTMDBService.discoverMoviesPage.mockResolvedValue(
        moviePage([1, 2], 10),
      );
      mockPairsRepository.appendDeckRows
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(2);

      const result = await service.getNextContent(mockUser1, mockSession.id);

      expect(
        mockPairsRepository.appendDeckRows.mock.calls.map(call => [
          call[1],
          call[3],
        ]),
      ).toEqual([
        [2, 1],
        [3, 2],
      ]);
      expect(result?.id).toBe(550);
    });

    it("should throw error when the session ended while the deck was extended", async () => {
      jest.spyOn(Math, "random").mockReturnValue(0);
      mockPairsRepository.findSessionById
        .mockResolvedValueOnce(activeSession)
        .mockResolvedValueOnce({ ...activeSession, status: "completed" });
      mockPairsRepository.getNextDeckRowForUser.mockResolvedValue(null);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: null,
        lastPage: null,
        count: 0,
      });
      mockTMDBService.discoverMoviesPage.mockResolvedValue(
        moviePage([1, 2], 4),
      );
      mockPairsRepository.appendDeckRows.mockResolvedValue(0);

      await expect(
        service.getNextContent(mockUser1, mockSession.id),
      ).rejects.toThrow("Session must be active to get next content");
      expect(repository.appendDeckRows).toHaveBeenCalledTimes(1);
    });

    it("should stop after 5 pages when the added rows are all swiped by the user", async () => {
      mockPairsRepository.getNextDeckRowForUser.mockResolvedValue(null);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: 1,
        lastPage: 1,
        count: 10,
      });
      mockTMDBService.discoverMoviesPage.mockResolvedValue(
        moviePage([1, 2], 100),
      );
      mockPairsRepository.appendDeckRows.mockResolvedValue(2);

      const result = await service.getNextContent(mockUser1, mockSession.id);

      expect(result).toBeNull();
      expect(
        mockTMDBService.discoverMoviesPage.mock.calls.map(call => call[1]),
      ).toEqual([2, 3, 4, 5, 6]);
    });

    it("should stop after 5 pages when no page adds a row", async () => {
      mockPairsRepository.getNextDeckRowForUser.mockResolvedValue(null);
      mockPairsRepository.getDeckState.mockResolvedValue({
        firstPage: 1,
        lastPage: 1,
        count: 20,
      });
      mockTMDBService.discoverMoviesPage.mockResolvedValue(
        moviePage([1, 2], 100),
      );
      mockPairsRepository.appendDeckRows.mockResolvedValue(0);

      const result = await service.getNextContent(mockUser1, mockSession.id);

      expect(result).toBeNull();
      expect(repository.appendDeckRows).toHaveBeenCalledTimes(5);
      expect(
        mockTMDBService.discoverMoviesPage.mock.calls.map(call => call[1]),
      ).toEqual([2, 3, 4, 5, 6]);
    });

    it("should throw error if session not active", async () => {
      mockPairsRepository.findSessionById.mockResolvedValue(mockSession);

      await expect(
        service.getNextContent(mockUser1, mockSession.id),
      ).rejects.toThrow(BadRequestException);
      expect(repository.getNextDeckRowForUser).not.toHaveBeenCalled();
    });

    it("should throw error if user not part of pair", async () => {
      const otherUser: User = { ...mockUser1, id: "user-3" };

      await expect(
        service.getNextContent(otherUser, mockSession.id),
      ).rejects.toThrow(ForbiddenException);
    });

    it("should throw error if session not found", async () => {
      mockPairsRepository.findSessionById.mockResolvedValue(null);

      await expect(
        service.getNextContent(mockUser1, mockSession.id),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("recordSwipe", () => {
    const activeSession = { ...mockSession, status: "active" as const };
    const rightSwipe: RecordSwipeDto = {
      tmdbId: 550,
      direction: SwipeDirection.RIGHT,
    };

    beforeEach(() => {
      mockPairsRepository.findSessionById.mockResolvedValue(activeSession);
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      mockPairsRepository.findDeckRow.mockResolvedValue(mockDeckRow);
      mockPairsRepository.findSwipe.mockResolvedValue(null);
      mockPairsRepository.findMatch.mockResolvedValue(null);
    });

    it("should record swipe and create the match from the deck row when both swiped right", async () => {
      mockPairsRepository.createSwipe.mockResolvedValue(mockSwipe);
      mockPairsRepository.findOppositeUserSwipe.mockResolvedValue({
        ...mockSwipe,
        user_id: mockUser2.id,
        direction: "right",
      });
      mockPairsRepository.createMatch.mockResolvedValue(mockMatch);

      const result = await service.recordSwipe(
        mockUser1,
        mockSession.id,
        rightSwipe,
      );

      expect(repository.findDeckRow).toHaveBeenCalledWith(mockSession.id, 550);
      expect(repository.createMatch).toHaveBeenCalledWith(
        mockPair.id,
        mockSession.id,
        550,
        "movie",
        mockDeckRow.title,
        mockDeckRow.poster_path,
        mockDeckRow.overview,
      );
      expect(gateway.notifyPartnerSwiped).toHaveBeenCalledTimes(1);
      expect(gateway.notifyMatch).toHaveBeenCalledTimes(1);
      expect(gateway.notifyMatch).toHaveBeenCalledWith(mockPair.id, mockMatch);
      expect(result).toEqual({ matched: true, match: mockMatch });
    });

    it("should store an empty overview in the match when the deck row has none", async () => {
      mockPairsRepository.findDeckRow.mockResolvedValue({
        ...mockDeckRow,
        overview: null,
      });
      mockPairsRepository.createSwipe.mockResolvedValue(mockSwipe);
      mockPairsRepository.findOppositeUserSwipe.mockResolvedValue({
        ...mockSwipe,
        user_id: mockUser2.id,
        direction: "right",
      });
      mockPairsRepository.createMatch.mockResolvedValue(mockMatch);

      await service.recordSwipe(mockUser1, mockSession.id, rightSwipe);

      expect(repository.createMatch).toHaveBeenCalledWith(
        mockPair.id,
        mockSession.id,
        550,
        "movie",
        mockDeckRow.title,
        mockDeckRow.poster_path,
        "",
      );
    });

    it("should record swipe without match if opposite user swiped left", async () => {
      mockPairsRepository.createSwipe.mockResolvedValue(mockSwipe);
      mockPairsRepository.findOppositeUserSwipe.mockResolvedValue({
        ...mockSwipe,
        user_id: mockUser2.id,
        direction: "left",
      });

      const result = await service.recordSwipe(
        mockUser1,
        mockSession.id,
        rightSwipe,
      );

      expect(result).toEqual({ matched: false });
      expect(repository.createMatch).not.toHaveBeenCalled();
      expect(gateway.notifyPartnerSwiped).toHaveBeenCalledTimes(1);
    });

    it("should answer the existing match without a second event when the match already exists", async () => {
      mockPairsRepository.createSwipe.mockResolvedValue(mockSwipe);
      mockPairsRepository.findOppositeUserSwipe.mockResolvedValue({
        ...mockSwipe,
        user_id: mockUser2.id,
        direction: "right",
      });
      mockPairsRepository.createMatch.mockResolvedValue(null);
      mockPairsRepository.findMatch.mockResolvedValue(mockMatch);

      const result = await service.recordSwipe(
        mockUser1,
        mockSession.id,
        rightSwipe,
      );

      expect(repository.findMatch).toHaveBeenCalledWith(mockSession.id, 550);
      expect(gateway.notifyMatch).not.toHaveBeenCalled();
      expect(result).toEqual({ matched: true, match: mockMatch });
    });

    it("should throw error when the title is not in the deck", async () => {
      mockPairsRepository.findDeckRow.mockResolvedValue(null);

      await expect(
        service.recordSwipe(mockUser1, mockSession.id, rightSwipe),
      ).rejects.toThrow(BadRequestException);
      expect(repository.createSwipe).not.toHaveBeenCalled();
      expect(gateway.notifyPartnerSwiped).not.toHaveBeenCalled();
    });

    it("should write nothing and send no event when the user already swiped the title", async () => {
      mockPairsRepository.findSwipe.mockResolvedValue(mockSwipe);

      const result = await service.recordSwipe(
        mockUser1,
        mockSession.id,
        rightSwipe,
      );

      expect(repository.findSwipe).toHaveBeenCalledWith(
        mockSession.id,
        mockUser1.id,
        550,
      );
      expect(repository.createSwipe).not.toHaveBeenCalled();
      expect(gateway.notifyPartnerSwiped).not.toHaveBeenCalled();
      expect(gateway.notifyMatch).not.toHaveBeenCalled();
      expect(result).toEqual({ matched: false });
    });

    it("should answer the stored match when the user repeats a swipe that matched", async () => {
      mockPairsRepository.findSwipe.mockResolvedValue(mockSwipe);
      mockPairsRepository.findMatch.mockResolvedValue(mockMatch);

      const result = await service.recordSwipe(
        mockUser1,
        mockSession.id,
        rightSwipe,
      );

      expect(result).toEqual({ matched: true, match: mockMatch });
      expect(gateway.notifyMatch).not.toHaveBeenCalled();
    });

    it("should send no event when a parallel request stored the same swipe first", async () => {
      mockPairsRepository.createSwipe.mockResolvedValue(null);

      const result = await service.recordSwipe(
        mockUser1,
        mockSession.id,
        rightSwipe,
      );

      expect(gateway.notifyPartnerSwiped).not.toHaveBeenCalled();
      expect(repository.findOppositeUserSwipe).not.toHaveBeenCalled();
      expect(result).toEqual({ matched: false });
    });

    it("should throw error if session not active", async () => {
      mockPairsRepository.findSessionById.mockResolvedValue(mockSession);

      await expect(
        service.recordSwipe(mockUser1, mockSession.id, rightSwipe),
      ).rejects.toThrow(BadRequestException);
      expect(repository.createSwipe).not.toHaveBeenCalled();
    });
  });

  describe("getMatches", () => {
    it("should return matches for a pair", async () => {
      const dto = { mediaType: MediaType.MOVIE };

      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      mockPairsRepository.getMatches.mockResolvedValue([mockMatch]);

      const result = await service.getMatches(mockUser1, mockPair.id, dto);

      expect(repository.getMatches).toHaveBeenCalledWith(mockPair.id, {
        mediaType: "movie",
        markedWatched: undefined,
      });
      expect(result).toEqual([mockMatch]);
    });

    it("should throw error if user not part of pair", async () => {
      const dto = {};
      const otherUser: User = { ...mockUser1, id: "user-3" };

      mockPairsRepository.findPairById.mockResolvedValue(mockPair);

      await expect(
        service.getMatches(otherUser, mockPair.id, dto),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe("cleanupOldSwipes", () => {
    it("should delete the old swipes of completed sessions", async () => {
      mockPairsRepository.deleteOldSwipesOfCompletedSessions.mockResolvedValue(
        100,
      );

      await service.cleanupOldSwipes();

      expect(
        repository.deleteOldSwipesOfCompletedSessions,
      ).toHaveBeenCalledWith(30);
    });

    it("should delete the decks of stale sessions when the job runs", async () => {
      mockPairsRepository.deleteOldSwipesOfCompletedSessions.mockResolvedValue(
        0,
      );
      mockPairsRepository.deleteStaleDecks.mockResolvedValue(40);

      await service.cleanupOldSwipes();

      expect(repository.deleteStaleDecks).toHaveBeenCalledWith(30);
    });
  });
});
