import { ConfigService } from "@nestjs/config";

import { TMDBService } from "@/common/services/tmdb.service";

const buildService = (env: Record<string, string> = {}) =>
  new TMDBService({
    get: (key: string) => ({ TMDB_API_KEY: "key", ...env })[key],
  } as unknown as ConfigService);

const okResponse = (body: unknown) =>
  ({ ok: true, json: async () => body }) as Response;

describe("TMDBService", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe.each([
    ["discoverMoviesPage", "movie", "primary_release_date"],
    ["discoverTVShowsPage", "tv", "first_air_date"],
  ] as const)("%s", (method, path, dateParam) => {
    it("should request the page with the filters and return the capped page count", async () => {
      const results = [{ id: 1 }, { id: 2 }];
      fetchMock.mockResolvedValue(
        okResponse({
          page: 3,
          results,
          total_pages: 900,
          total_results: 18000,
        }),
      );

      const page = await buildService()[method](
        { yearMin: 2000, genreIds: [28] },
        3,
      );

      const url = new URL(fetchMock.mock.calls[0][0]);
      expect(`${url.origin}${url.pathname}`).toBe(
        `https://api.themoviedb.org/3/discover/${path}`,
      );
      expect(url.searchParams.get("page")).toBe("3");
      expect(url.searchParams.get(`${dateParam}.gte`)).toBe("2000-01-01");
      expect(url.searchParams.get("with_genres")).toBe("28");
      expect(page).toEqual({ results, totalPages: 500 });
    });

    it("should return the TMDB page count when it is below the cap", async () => {
      fetchMock.mockResolvedValue(
        okResponse({ page: 1, results: [], total_pages: 7, total_results: 0 }),
      );

      const page = await buildService()[method]({}, 1);

      expect(page.totalPages).toBe(7);
    });

    it("should return no results when the answer has no results list", async () => {
      fetchMock.mockResolvedValue(
        okResponse({ page: 1, total_pages: 4, total_results: 0 }),
      );

      const page = await buildService()[method]({}, 1);

      expect(page).toEqual({ results: [], totalPages: 4 });
    });

    it("should return an empty page when TMDB answers with an error", async () => {
      fetchMock.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: "Server Error",
      } as Response);

      const page = await buildService()[method]({}, 1);

      expect(page).toEqual({ results: [], totalPages: 0 });
    });

    it("should call the host from TMDB_BASE_URL when it is set", async () => {
      fetchMock.mockResolvedValue(
        okResponse({ page: 1, results: [], total_pages: 1, total_results: 0 }),
      );

      await buildService({ TMDB_BASE_URL: "http://localhost:8091/" })[method](
        {},
        1,
      );

      const url = new URL(fetchMock.mock.calls[0][0]);
      expect(url.origin).toBe("http://localhost:8091");
      expect(url.pathname).toBe(`/discover/${path}`);
    });
  });
});
