import type { BrowserContext, Route } from "@playwright/test";

/**
 * The titles that `serveTitlePages` serves. The web app reads TMDB from the
 * browser (`imdbApiClient`), so the title pages need TMDB data in the page.
 */
export const LIBRARY_MOVIE = {
  id: 910001,
  title: "Library Movie",
  genre: "Action",
} as const;
export const LIBRARY_SHOW = {
  id: 910001,
  name: "Library Show",
  genre: "Action & Adventure",
} as const;

const TMDB_API = "https://api.themoviedb.org/3/";

const MOVIE_GENRES = [
  { id: 28, name: LIBRARY_MOVIE.genre },
  { id: 35, name: "Comedy" },
  { id: 18, name: "Drama" },
];

const TV_GENRES = [
  { id: 10759, name: LIBRARY_SHOW.genre },
  { id: 35, name: "Comedy" },
  { id: 18, name: "Drama" },
];

const movieDetails = {
  id: LIBRARY_MOVIE.id,
  title: LIBRARY_MOVIE.title,
  // No poster: the page shows the local placeholder, image.tmdb.org stays unused.
  poster_path: null,
  overview: "Overview of Library Movie.",
  // Longer than the 255 characters that the API accepts: the add cuts it.
  tagline: "A movie for the library. ".repeat(12).trim(),
  release_date: "2021-05-01",
  runtime: 101,
  budget: 1000000,
  // A fraction, so the gallery card rounds a number the API sends back.
  vote_average: 7.5,
  genres: [MOVIE_GENRES[0]],
  genre_ids: [MOVIE_GENRES[0].id],
};

const tvDetails = {
  id: LIBRARY_SHOW.id,
  name: LIBRARY_SHOW.name,
  poster_path: null,
  backdrop_path: null,
  // TMDB sends null for the fields it has no data for; the add still works.
  overview: null,
  tagline: null,
  first_air_date: null,
  last_air_date: "2020-09-01",
  episode_run_time: [42],
  number_of_seasons: 2,
  number_of_episodes: 20,
  status: "Ended",
  created_by: [],
  networks: [],
  vote_average: 8.25,
  vote_count: 10,
  genres: [TV_GENRES[0]],
  genre_ids: [TV_GENRES[0].id],
};

const emptyPage = { page: 1, total_pages: 1, total_results: 0, results: [] };

/** The JSON body for a TMDB path (without the `/3/` prefix), or null for 404. */
function bodyFor(path: string): unknown {
  switch (path) {
    case "genre/movie/list":
      return { genres: MOVIE_GENRES };
    case "genre/tv/list":
      return { genres: TV_GENRES };
    case `movie/${LIBRARY_MOVIE.id}`:
      return movieDetails;
    case `tv/${LIBRARY_SHOW.id}`:
      return tvDetails;
  }
  const sub = /^(movie|tv)\/(\d+)\/(videos|credits|similar|reviews)$/.exec(
    path,
  );
  if (!sub) {
    return null;
  }
  const [, type, idText, part] = sub;
  const id = Number(idText);
  if (id !== (type === "tv" ? LIBRARY_SHOW.id : LIBRARY_MOVIE.id)) {
    return null;
  }
  switch (part) {
    case "videos":
      return { id, results: [] };
    case "credits":
      return { id, cast: [], crew: [] };
    default:
      return { id, ...emptyPage };
  }
}

function fulfil(route: Route): Promise<void> {
  const url = new URL(route.request().url());
  const path = url.pathname.replace(/^\/3\//, "");
  const body = bodyFor(path);
  return route.fulfill({
    status: body === null ? 404 : 200,
    contentType: "application/json",
    // TMDB answers the browser with CORS headers; the app sends no credentials.
    headers: { "Access-Control-Allow-Origin": "*" },
    body: JSON.stringify(
      body ?? { success: false, status_message: "not found" },
    ),
  });
}

/**
 * Answers the TMDB requests of the movie and TV pages of `LIBRARY_MOVIE` and
 * `LIBRARY_SHOW` with fixed JSON, inside the browser context. Any other TMDB
 * API path gets 404 JSON. Register it after the fixture guard (on a context from
 * `newUserContext`): Playwright runs the newest matching route first. It only
 * fulfils `api.themoviedb.org/3`; image.tmdb.org stays blocked by the guard.
 */
export async function serveTitlePages(context: BrowserContext): Promise<void> {
  await context.route(`${TMDB_API}**`, fulfil);
}
