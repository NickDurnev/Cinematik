import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface DiscoverFilters {
  yearMin?: number;
  yearMax?: number;
  genreIds?: number[];
}

export interface TMDBMovie {
  id: number;
  title: string;
  poster_path: string | null;
  overview: string;
  vote_average: number;
  release_date: string;
  genre_ids: number[];
}

export interface TMDBTVShow {
  id: number;
  name: string;
  poster_path: string | null;
  overview: string;
  vote_average: number;
  first_air_date: string;
  genre_ids: number[];
}

export interface DiscoverPage<T> {
  results: T[];
  totalPages: number;
}

interface DiscoverResponse<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

interface Genre {
  id: number;
  name: string;
}

interface GenreResponse {
  genres: Genre[];
}

const DEFAULT_TMDB_BASE_URL = "https://api.themoviedb.org/3";
export const MAX_TMDB_PAGES = 500; // TMDB limits discover to 500 pages

@Injectable()
export class TMDBService {
  private readonly logger = new Logger(TMDBService.name);
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private movieGenresCache: Genre[] | null = null;
  private tvGenresCache: Genre[] | null = null;

  constructor(private configService: ConfigService) {
    this.apiKey = this.configService.get<string>("TMDB_API_KEY") || "";
    this.baseUrl = (
      this.configService.get<string>("TMDB_BASE_URL") || DEFAULT_TMDB_BASE_URL
    ).replace(/\/+$/, "");
    if (!this.apiKey) {
      this.logger.warn("TMDB_API_KEY not configured");
    }
  }

  /**
   * One page of discover results for movies, in TMDB popularity order
   */
  discoverMoviesPage(
    filters: DiscoverFilters,
    page: number,
  ): Promise<DiscoverPage<TMDBMovie>> {
    return this.discoverPage<TMDBMovie>(
      "movie",
      "primary_release_date",
      filters,
      page,
    );
  }

  /**
   * One page of discover results for TV shows, in TMDB popularity order
   */
  discoverTVShowsPage(
    filters: DiscoverFilters,
    page: number,
  ): Promise<DiscoverPage<TMDBTVShow>> {
    return this.discoverPage<TMDBTVShow>("tv", "first_air_date", filters, page);
  }

  private async discoverPage<T>(
    media: "movie" | "tv",
    dateParam: string,
    filters: DiscoverFilters,
    page: number,
  ): Promise<DiscoverPage<T>> {
    const empty: DiscoverPage<T> = { results: [], totalPages: 0 };
    try {
      const params = new URLSearchParams({
        api_key: this.apiKey,
        language: "en-US",
        sort_by: "popularity.desc",
        include_adult: "false",
        page: page.toString(),
      });

      if (filters.genreIds && filters.genreIds.length > 0) {
        params.append("with_genres", filters.genreIds.join(","));
      }

      if (filters.yearMin) {
        params.append(`${dateParam}.gte`, `${filters.yearMin}-01-01`);
      }

      if (filters.yearMax) {
        params.append(`${dateParam}.lte`, `${filters.yearMax}-12-31`);
      }

      const response = await fetch(
        `${this.baseUrl}/discover/${media}?${params.toString()}`,
      );

      if (!response.ok) {
        this.logger.error(
          `TMDB API error: ${response.status} ${response.statusText}`,
        );
        return empty;
      }

      const data: DiscoverResponse<T> = await response.json();
      return {
        results: data.results ?? [],
        totalPages: Math.min(data.total_pages, MAX_TMDB_PAGES),
      };
    } catch (error) {
      this.logger.error(`Error discovering ${media} page`, error);
      return empty;
    }
  }

  /**
   * Get movie genres (cached)
   */
  async getMovieGenres(): Promise<Genre[]> {
    if (this.movieGenresCache) {
      return this.movieGenresCache;
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/genre/movie/list?api_key=${this.apiKey}&language=en-US`,
      );

      if (!response.ok) {
        this.logger.error("Failed to fetch movie genres");
        return [];
      }

      const data: GenreResponse = await response.json();
      this.movieGenresCache = data.genres;
      return data.genres;
    } catch (error) {
      this.logger.error("Error fetching movie genres", error);
      return [];
    }
  }

  /**
   * Get TV genres (cached)
   */
  async getTVGenres(): Promise<Genre[]> {
    if (this.tvGenresCache) {
      return this.tvGenresCache;
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/genre/tv/list?api_key=${this.apiKey}&language=en-US`,
      );

      if (!response.ok) {
        this.logger.error("Failed to fetch TV genres");
        return [];
      }

      const data: GenreResponse = await response.json();
      this.tvGenresCache = data.genres;
      return data.genres;
    } catch (error) {
      this.logger.error("Error fetching TV genres", error);
      return [];
    }
  }
}
