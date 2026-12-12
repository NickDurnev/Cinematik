import { CreateMovieDto } from "@/movies/dto";
import { CreateReviewDto } from "@/reviews/dto";

export class TestDataFactory {
  private static counter = 0;

  private static generateId(): string {
    return `test_${Date.now()}_${this.counter++}`;
  }

  private static randomEmail(): string {
    return `test_${this.generateId()}@example.com`;
  }

  private static randomName(): string {
    const id = this.counter++;
    return `User${id}`;
  }

  createTestUser(
    overrides?: Partial<{
      name: string;
      email: string;
      password: string;
    }>,
  ): {
    name: string;
    email: string;
    password: string;
    picture: string;
  } {
    return {
      name: overrides?.name || TestDataFactory.randomName(),
      email: overrides?.email || TestDataFactory.randomEmail(),
      password: overrides?.password || "Password123!",
      picture: "https://example.com/avatar.jpg",
    };
  }

  /** A `POST /movies` body that `CreateMovieDto` accepts; each call gets a new `idb_id`. */
  createTestMovie(overrides?: Partial<CreateMovieDto>): CreateMovieDto {
    const n = TestDataFactory.counter++;
    return {
      idb_id: 100000 + n,
      poster_path: `/test-movie-${n}.jpg`,
      category: "favorites",
      title: `Test Movie ${n}`,
      vote_average: 7.5,
      genres: [{ id: "28", name: "Action" }],
      release_date: "2020-01-01",
      overview: `Overview of test movie ${n}`,
      ...overrides,
    };
  }

  /** A `POST /reviews` body that `CreateReviewDto` accepts. */
  createTestReview(overrides?: Partial<CreateReviewDto>): CreateReviewDto {
    return {
      text: "A great movie night pick.",
      rating: "5",
      ...overrides,
    };
  }
}
