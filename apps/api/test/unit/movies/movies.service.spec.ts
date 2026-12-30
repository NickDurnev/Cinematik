import { ConflictException, NotFoundException } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { I18nService } from "nestjs-i18n";

import { User } from "@/auth/schema";
import { CreateMovieDto, GetMoviesDto, UpdateMovieDto } from "@/movies/dto";
import MoviesRepository from "@/movies/movies.repository";
import MoviesService from "@/movies/movies.service";
import { Movie, UserMovieId } from "@/movies/schema";
import { PageMetaData } from "@/types";

jest.mock("nestjs-i18n", () => ({
  I18nContext: {
    current: jest.fn().mockReturnValue({ lang: "en" }),
  },
  I18nService: jest.fn(),
}));

// Mock data
const mockMovie: Movie = {
  id: "1",
  title: "Test Movie",
  category: "favorites", // Using valid enum value
  user_id: "1",
  idb_id: 1, // Using number instead of string
  media_type: "movie",
  poster_path: "/poster/path.jpg",
  vote_average: 7.5,
  genres: [
    { id: "28", name: "Action" },
    { id: "12", name: "Adventure" },
  ],
  release_date: "2023-01-01",
  runtime: 120,
  budget: 1000000,
  overview: "A test movie overview",
  tagline: "A test movie tagline",
  created_at: new Date("2023-12-01T10:00:00Z"),
  updated_at: new Date("2023-12-01T10:00:00Z"),
};

const mockUser: User = {
  id: "1",
  name: "Test User",
  email: "test@example.com",
  password: "hashed_password",
  email_confirmed: true,
  email_confirmed_once: true,
  picture: "https://example.com/avatar.jpg",
  created_at: new Date("2023-12-01T10:00:00Z"),
  updated_at: new Date("2023-12-01T10:00:00Z"),
};

// Mock repository
const mockMoviesRepository = {
  getMovies: jest.fn(),
  createMovie: jest.fn(),
  updateMovie: jest.fn(),
  deleteMovie: jest.fn(),
  getUserMovieIds: jest.fn(),
};

describe("MoviesService", () => {
  let service: MoviesService;
  let repository: MoviesRepository;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MoviesService,
        {
          provide: MoviesRepository,
          useValue: mockMoviesRepository,
        },
        {
          provide: I18nService,
          useValue: {
            t: jest.fn((key: string) => key),
          },
        },
      ],
    }).compile();

    service = module.get<MoviesService>(MoviesService);
    repository = module.get<MoviesRepository>(MoviesRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("getMovies", () => {
    it("should return paginated movies", async () => {
      const mockData = [mockMovie];
      const mockMeta: PageMetaData = {
        total: 1,
        page: 1,
        limit: 10,
        total_pages: 1,
      };
      const queryDto: GetMoviesDto = { page: "1", category: "favorites" };
      const expectedResult = { data: mockData, meta: mockMeta };

      mockMoviesRepository.getMovies.mockResolvedValue(expectedResult);

      const result = await service.getMovies(queryDto, mockUser);

      expect(repository.getMovies).toHaveBeenCalledWith(queryDto, mockUser);
      expect(result).toEqual(expectedResult);
    });

    it("should handle repository errors", async () => {
      const queryDto: GetMoviesDto = { page: "1", category: "favorites" };

      mockMoviesRepository.getMovies.mockRejectedValue(
        new Error("Database error"),
      );

      await expect(service.getMovies(queryDto, mockUser)).rejects.toThrow(
        "Database error",
      );
    });
  });

  describe("createMovie", () => {
    it("should create a new movie", async () => {
      const createDto: CreateMovieDto = {
        title: "New Movie",
        category: "favorites", // Using valid enum value
        idb_id: 123, // Using number instead of string
        poster_path: "/poster/path.jpg",
        vote_average: 7.5,
        genres: [
          { id: "28", name: "Action" },
          { id: "12", name: "Adventure" },
        ],
        release_date: "2023-01-01",
        runtime: 120,
        budget: 1000000,
        overview: "A new movie overview",
        tagline: "A new movie tagline",
      };
      const newMovie = { ...mockMovie, title: createDto.title };

      mockMoviesRepository.createMovie.mockResolvedValue(newMovie);

      const result = await service.createMovie(createDto, mockUser);

      expect(repository.createMovie).toHaveBeenCalledWith(createDto, mockUser);
      expect(result).toEqual(newMovie);
    });

    it("should throw ConflictException when the title is already in the library", async () => {
      const createDto: CreateMovieDto = {
        title: "New Movie",
        category: "favorites",
        idb_id: 123,
        media_type: "tv",
        vote_average: 7.5,
        genres: [],
        release_date: "2023-01-01",
        overview: "A new movie overview",
      };

      mockMoviesRepository.createMovie.mockResolvedValue(undefined);

      await expect(service.createMovie(createDto, mockUser)).rejects.toThrow(
        new ConflictException("content.movieAlreadyInLibrary"),
      );
      expect(repository.createMovie).toHaveBeenCalledWith(createDto, mockUser);
    });

    it("should handle repository errors during creation", async () => {
      const createDto: CreateMovieDto = {
        title: "New Movie",
        category: "favorites", // Using valid enum value
        idb_id: 123,
        poster_path: "/poster/path.jpg",
        vote_average: 7.5,
        genres: [
          { id: "28", name: "Action" },
          { id: "12", name: "Adventure" },
        ],
        release_date: "2023-01-01",
        runtime: 120,
        budget: 1000000,
        overview: "A new movie overview",
      };

      mockMoviesRepository.createMovie.mockRejectedValue(
        new Error("Failed to create movie"),
      );

      await expect(service.createMovie(createDto, mockUser)).rejects.toThrow(
        "Failed to create movie",
      );
    });
  });

  describe("updateMovie", () => {
    it("should update the movie when the caller has the entry", async () => {
      const movieId = "1";
      const updateDto: UpdateMovieDto = { category: "watched" };
      const updatedMovie = { ...mockMovie, id: movieId, category: "watched" };

      mockMoviesRepository.updateMovie.mockResolvedValue(updatedMovie);

      const result = await service.updateMovie(movieId, updateDto, mockUser);

      expect(repository.updateMovie).toHaveBeenCalledWith(
        movieId,
        updateDto,
        mockUser,
      );
      expect(result).toEqual(updatedMovie);
    });

    it("should throw NotFoundException when the caller has no such entry", async () => {
      const updateDto: UpdateMovieDto = { category: "watched" };

      mockMoviesRepository.updateMovie.mockResolvedValue(undefined);

      await expect(
        service.updateMovie("999", updateDto, mockUser),
      ).rejects.toThrow(new NotFoundException("content.movieNotFound"));
    });
  });

  describe("deleteMovie", () => {
    it("should delete the movie when the caller has the entry", async () => {
      const movieId = "1";
      const deletedMovie = { ...mockMovie, id: movieId };

      mockMoviesRepository.deleteMovie.mockResolvedValue(deletedMovie);

      const result = await service.deleteMovie(movieId, mockUser);

      expect(repository.deleteMovie).toHaveBeenCalledWith(movieId, mockUser);
      expect(result).toEqual(deletedMovie);
    });

    it("should throw NotFoundException when the caller has no such entry", async () => {
      mockMoviesRepository.deleteMovie.mockResolvedValue(undefined);

      await expect(service.deleteMovie("999", mockUser)).rejects.toThrow(
        new NotFoundException("content.movieNotFound"),
      );
    });
  });

  describe("getUserMovieIds", () => {
    it("should return user movie IDs", async () => {
      const mockIds: UserMovieId[] = [
        { id: "1", idb_id: 1, category: "favorites", media_type: "movie" },
        { id: "2", idb_id: 2, category: "watched", media_type: "tv" },
      ];

      mockMoviesRepository.getUserMovieIds.mockResolvedValue(mockIds);

      const result = await service.getUserMovieIds(mockUser);

      expect(repository.getUserMovieIds).toHaveBeenCalledWith(mockUser);
      expect(result).toEqual(mockIds);
    });

    it("should handle user with no movies", async () => {
      const mockIds: UserMovieId[] = [];

      mockMoviesRepository.getUserMovieIds.mockResolvedValue(mockIds);

      const result = await service.getUserMovieIds(mockUser);

      expect(repository.getUserMovieIds).toHaveBeenCalledWith(mockUser);
      expect(result).toEqual([]);
    });
  });
});
