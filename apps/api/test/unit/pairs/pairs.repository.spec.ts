import { InternalServerErrorException, Logger } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { NodePgDatabase } from "drizzle-orm/node-postgres";

import { DATABASE_CONNECTION } from "@/database/database.connection";
import { PairsRepository } from "@/pairs/pairs.repository";

// Mock database
const mockDatabase = {
  insert: jest.fn().mockReturnThis(),
  values: jest.fn().mockReturnThis(),
  returning: jest.fn(),
  select: jest.fn().mockReturnThis(),
  selectDistinct: jest.fn().mockReturnThis(),
  from: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  innerJoin: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  set: jest.fn().mockReturnThis(),
  delete: jest.fn().mockReturnThis(),
  onConflictDoUpdate: jest.fn().mockReturnThis(),
  onConflictDoNothing: jest.fn().mockReturnThis(),
  transaction: jest.fn(),
};

describe("PairsRepository", () => {
  let repository: PairsRepository;
  let database: NodePgDatabase;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PairsRepository,
        {
          provide: DATABASE_CONNECTION,
          useValue: mockDatabase,
        },
      ],
    }).compile();

    repository = module.get<PairsRepository>(PairsRepository);
    database = module.get<NodePgDatabase>(DATABASE_CONNECTION);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should be defined", () => {
    expect(repository).toBeDefined();
  });

  describe("createPairRequest", () => {
    it("should create a pair request", async () => {
      const mockRequest = {
        id: "request-1",
        requester_id: "user-1",
        requested_id: "user-2",
        status: "pending",
        expires_at: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      };

      mockDatabase.returning.mockResolvedValue([mockRequest]);

      const result = await repository.createPairRequest(
        "user-1",
        "user-2",
        new Date(),
      );

      expect(database.insert).toHaveBeenCalled();
      expect(result).toEqual(mockRequest);
    });
  });

  describe("findPairById", () => {
    it("should find a pair by id", async () => {
      const mockPair = {
        id: "pair-1",
        user1_id: "user-1",
        user2_id: "user-2",
        created_at: new Date(),
      };

      mockDatabase.limit.mockResolvedValue([mockPair]);

      const result = await repository.findPairById("pair-1");

      expect(database.select).toHaveBeenCalled();
      expect(result).toEqual(mockPair);
    });

    it("should return null if pair not found", async () => {
      mockDatabase.limit.mockResolvedValue([]);

      const result = await repository.findPairById("non-existent");

      expect(result).toBeNull();
    });
  });

  describe("getPartnerIds", () => {
    it("should return the other member of every pair of the user, once each", async () => {
      mockDatabase.where.mockResolvedValueOnce([
        { user1_id: "user-1", user2_id: "user-2" },
        { user1_id: "user-0", user2_id: "user-1" },
        { user1_id: "user-1", user2_id: "user-2" },
      ]);

      const result = await repository.getPartnerIds("user-1");

      expect(database.select).toHaveBeenCalled();
      expect(result).toEqual(["user-2", "user-0"]);
    });

    it("should return an empty list for a user with no pair", async () => {
      mockDatabase.where.mockResolvedValueOnce([]);

      const result = await repository.getPartnerIds("user-1");

      expect(result).toEqual([]);
    });

    it("should throw an internal error when the read fails", async () => {
      mockDatabase.where.mockRejectedValueOnce(new Error("db down"));
      const errorLog = jest
        .spyOn(Logger.prototype, "error")
        .mockImplementation(() => undefined);

      await expect(repository.getPartnerIds("user-1")).rejects.toThrow(
        InternalServerErrorException,
      );
      errorLog.mockRestore();
    });
  });

  describe("createSession", () => {
    it("should create a session", async () => {
      const mockSession = {
        id: "session-1",
        pair_id: "pair-1",
        created_by_user_id: "user-1",
        media_type: "movie",
        status: "filter_pending",
        filters_proposed_at: null,
        filters_accepted_at: null,
        ended_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      mockDatabase.returning.mockResolvedValue([mockSession]);

      const result = await repository.createSession(
        "pair-1",
        "user-1",
        "movie",
      );

      expect(database.insert).toHaveBeenCalled();
      expect(result).toEqual(mockSession);
    });
  });

  describe("createSwipe", () => {
    it("should create a swipe", async () => {
      const mockSwipe = {
        id: "swipe-1",
        session_id: "session-1",
        user_id: "user-1",
        tmdb_id: 550,
        media_type: "movie",
        direction: "right",
        created_at: new Date(),
      };

      mockDatabase.returning.mockResolvedValue([mockSwipe]);

      const result = await repository.createSwipe(
        "session-1",
        "user-1",
        550,
        "movie",
        "right",
      );

      expect(database.insert).toHaveBeenCalled();
      expect(mockDatabase.onConflictDoNothing).toHaveBeenCalled();
      expect(result).toEqual(mockSwipe);
    });

    it("should return null when the swipe already exists", async () => {
      mockDatabase.returning.mockResolvedValue([]);

      const result = await repository.createSwipe(
        "session-1",
        "user-1",
        550,
        "movie",
        "right",
      );

      expect(result).toBeNull();
    });
  });

  describe("createMatch", () => {
    it("should create a match", async () => {
      const mockMatch = {
        id: "match-1",
        pair_id: "pair-1",
        session_id: "session-1",
        tmdb_id: 550,
        media_type: "movie",
        title: "Fight Club",
        poster_path: "/poster.jpg",
        overview: "An overview",
        matched_at: new Date(),
        marked_watched: false,
      };

      mockDatabase.returning.mockResolvedValue([mockMatch]);

      const result = await repository.createMatch(
        "pair-1",
        "session-1",
        550,
        "movie",
        "Fight Club",
        "/poster.jpg",
        "An overview",
      );

      expect(database.insert).toHaveBeenCalled();
      expect(result).toEqual(mockMatch);
    });

    it("should return null when the session already has the match", async () => {
      mockDatabase.returning.mockResolvedValue([]);

      const result = await repository.createMatch(
        "pair-1",
        "session-1",
        550,
        "movie",
        "Fight Club",
        null,
        null,
      );

      expect(result).toBeNull();
    });
  });

  describe("findSwipe", () => {
    it("should return the swipe of the user on the title", async () => {
      const mockSwipe = { id: "swipe-1", tmdb_id: 550 };
      mockDatabase.limit.mockResolvedValue([mockSwipe]);

      const result = await repository.findSwipe("session-1", "user-1", 550);

      expect(database.select).toHaveBeenCalled();
      expect(result).toEqual(mockSwipe);
    });

    it("should return null when the user has not swiped the title", async () => {
      mockDatabase.limit.mockResolvedValue([]);

      expect(await repository.findSwipe("session-1", "user-1", 550)).toBeNull();
    });
  });

  describe("findDeckRow", () => {
    it("should return null when the title is not in the deck", async () => {
      mockDatabase.limit.mockResolvedValue([]);

      expect(await repository.findDeckRow("session-1", 550)).toBeNull();
    });
  });

  describe("appendDeckRows", () => {
    it("should return 0 without a transaction when there are no titles", async () => {
      const result = await repository.appendDeckRows("session-1", 1, [], null);

      expect(result).toBe(0);
      expect(mockDatabase.transaction).not.toHaveBeenCalled();
    });

    it("should throw an internal error when the transaction fails", async () => {
      mockDatabase.transaction.mockRejectedValue(new Error("db down"));

      await expect(
        repository.appendDeckRows(
          "session-1",
          1,
          [
            {
              tmdb_id: 1,
              title: "A",
              poster_path: null,
              overview: null,
              vote_average: null,
              release_date: null,
            },
          ],
          null,
        ),
      ).rejects.toThrow("Internal Server Error");
    });
  });

  describe("deleteDeck", () => {
    it("should delete the deck of the session and return the count", async () => {
      mockDatabase.where.mockResolvedValue({ rowCount: 20 });

      const result = await repository.deleteDeck("session-1");

      expect(database.delete).toHaveBeenCalled();
      expect(result).toBe(20);
    });
  });

  describe("deleteOldSwipesOfCompletedSessions", () => {
    it("should return the count of deleted swipes of completed sessions", async () => {
      mockDatabase.where.mockResolvedValue({ rowCount: 100 });

      const result = await repository.deleteOldSwipesOfCompletedSessions(30);

      expect(database.delete).toHaveBeenCalled();
      expect(result).toBe(100);
    });
  });
});
