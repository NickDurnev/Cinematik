// A local stand-in for the TMDB API, for the browser suite only.
// The API under test reaches it through TMDB_BASE_URL. It answers the routes
// TMDBService calls (apps/api/src/common/services/tmdb.service.ts) with fixed
// data in TMDB's field names. Every page holds 10 titles with distinct names.
import { createServer } from "node:http";

const PORT = Number(process.env.TMDB_STUB_PORT ?? 8091);
const TOTAL_PAGES = 3;
const PAGE_SIZE = 10;

const MOVIE_GENRES = [
  { id: 28, name: "Action" },
  { id: 35, name: "Comedy" },
  { id: 18, name: "Drama" },
];

const TV_GENRES = [
  { id: 10759, name: "Action & Adventure" },
  { id: 35, name: "Comedy" },
  { id: 18, name: "Drama" },
];

const pad = n => String(n).padStart(2, "0");

function movie(index) {
  return {
    id: 900000 + index,
    title: `Stub Movie ${pad(index)}`,
    poster_path: `/stub-movie-${pad(index)}.jpg`,
    overview: `Overview of Stub Movie ${pad(index)}.`,
    vote_average: 7,
    release_date: "2020-01-01",
    genre_ids: [MOVIE_GENRES[index % MOVIE_GENRES.length].id],
  };
}

function tvShow(index) {
  return {
    id: 800000 + index,
    name: `Stub Show ${pad(index)}`,
    poster_path: `/stub-show-${pad(index)}.jpg`,
    overview: `Overview of Stub Show ${pad(index)}.`,
    vote_average: 7,
    // Dateless on purpose: a show without a date must still get the TV details route.
    first_air_date: "",
    genre_ids: [TV_GENRES[index % TV_GENRES.length].id],
  };
}

function discoverPage(build, page) {
  const results =
    page >= 1 && page <= TOTAL_PAGES
      ? Array.from({ length: PAGE_SIZE }, (_, i) =>
          build((page - 1) * PAGE_SIZE + i + 1),
        )
      : [];
  return {
    page,
    total_pages: TOTAL_PAGES,
    total_results: TOTAL_PAGES * PAGE_SIZE,
    results,
  };
}

function send(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);
  if (request.method !== "GET") {
    send(response, 404, { status_message: "not found" });
    return;
  }
  const page = Number(url.searchParams.get("page") ?? 1);
  switch (url.pathname) {
    case "/health":
      send(response, 200, { ok: true });
      return;
    case "/discover/movie":
      send(response, 200, discoverPage(movie, page));
      return;
    case "/discover/tv":
      send(response, 200, discoverPage(tvShow, page));
      return;
    case "/genre/movie/list":
      send(response, 200, { genres: MOVIE_GENRES });
      return;
    case "/genre/tv/list":
      send(response, 200, { genres: TV_GENRES });
      return;
    default:
      send(response, 404, { status_message: "not found" });
  }
});

server.listen(PORT, "localhost", () => {
  console.log(`tmdb-stub listening on ${PORT}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
