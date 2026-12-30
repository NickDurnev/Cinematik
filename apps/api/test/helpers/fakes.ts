import { UnauthorizedException } from "@nestjs/common";
import { CreateEmailResponse } from "resend";

import { User } from "@/auth/schema";
import EmailService from "@/common/services/email.service";
import {
  GoogleProfile,
  GoogleTokenService,
} from "@/common/services/google-token.service";
import {
  type DiscoverPage,
  TMDBMovie,
  TMDBService,
  TMDBTVShow,
} from "@/common/services/tmdb.service";

export type EmailKind = "confirm" | "forgot-password";

export type SentEmail = { kind: EmailKind; to: string; token: string };

function tokenFromLink(link: string): string {
  const token = new URL(link).searchParams.get("token");
  if (!token) {
    throw new Error(`FakeEmailService: no token in link ${link}`);
  }
  return token;
}

/** Records every e-mail instead of calling Resend. */
export class FakeEmailService
  implements Pick<EmailService, "sendForgotPasswordEmail" | "sendConfirmEmail">
{
  readonly sent: SentEmail[] = [];

  async sendForgotPasswordEmail(
    user: User,
    resetLink: string,
  ): Promise<CreateEmailResponse> {
    return this.record("forgot-password", user, resetLink);
  }

  async sendConfirmEmail(
    user: User,
    confirmationLink: string,
    _isNewAccount = true,
  ): Promise<CreateEmailResponse> {
    return this.record("confirm", user, confirmationLink);
  }

  /** The token of the last e-mail of this kind sent to this address. */
  lastToken(to: string, kind: EmailKind): string {
    const match = [...this.sent]
      .reverse()
      .find(mail => mail.to === to && mail.kind === kind);
    if (!match) {
      throw new Error(`FakeEmailService: no ${kind} e-mail sent to ${to}`);
    }
    return match.token;
  }

  private record(
    kind: EmailKind,
    user: User,
    link: string,
  ): CreateEmailResponse {
    this.sent.push({ kind, to: user.email, token: tokenFromLink(link) });
    return { data: { id: `fake-email-${this.sent.length}` }, error: null };
  }
}

/**
 * Google sign-in without Google: a test registers a sign-in code string with
 * the profile it stands for. Any other code is refused with 401, as the real
 * service refuses a code that does not exchange or verify.
 */
export class FakeGoogleTokenService
  implements Pick<GoogleTokenService, "verifyCode">
{
  private readonly profiles = new Map<string, GoogleProfile>();

  /**
   * Makes `code` verify as `profile`. `authoritative` (Google manages the
   * address) is true unless the test sets it.
   */
  accept(
    code: string,
    profile: Omit<GoogleProfile, "authoritative"> & { authoritative?: boolean },
  ): void {
    this.profiles.set(code, {
      ...profile,
      authoritative: profile.authoritative ?? true,
    });
  }

  async verifyCode(code: string): Promise<GoogleProfile> {
    const profile = this.profiles.get(code);
    if (!profile) {
      throw new UnauthorizedException("FakeGoogleTokenService: code refused");
    }
    return profile;
  }
}

type Genres = Awaited<ReturnType<TMDBService["getMovieGenres"]>>;

export type FakeMovie = TMDBMovie;
export type FakeTVShow = TMDBTVShow;

const TITLE_COUNT = 25;

/** Fixed movies: ids 1001..1025, in this order on every call. */
export const FAKE_MOVIES: readonly FakeMovie[] = Array.from(
  { length: TITLE_COUNT },
  (_, i) => ({
    id: 1001 + i,
    title: `Fake Movie ${i + 1}`,
    poster_path: `/fake-movie-${i + 1}.jpg`,
    overview: `Overview of fake movie ${i + 1}`,
    vote_average: 7,
    release_date: "2020-01-01",
    genre_ids: [28],
  }),
);

/** Fixed TV shows: ids 2001..2025, in this order on every call. */
export const FAKE_TV_SHOWS: readonly FakeTVShow[] = Array.from(
  { length: TITLE_COUNT },
  (_, i) => ({
    id: 2001 + i,
    name: `Fake Show ${i + 1}`,
    poster_path: `/fake-show-${i + 1}.jpg`,
    overview: `Overview of fake show ${i + 1}`,
    vote_average: 7,
    first_air_date: "2020-01-01",
    genre_ids: [18],
  }),
);

export const FAKE_MOVIE_GENRES: Genres = [
  { id: 28, name: "Action" },
  { id: 35, name: "Comedy" },
];

export const FAKE_TV_GENRES: Genres = [
  { id: 18, name: "Drama" },
  { id: 35, name: "Comedy" },
];

const FAKE_PAGE_SIZE = 10;
const FAKE_TOTAL_PAGES = 3;

/** 10 titles per page, 3 pages; a page above 3 is empty. */
function fakePage<T>(titles: readonly T[], page: number): DiscoverPage<T> {
  const start = (page - 1) * FAKE_PAGE_SIZE;
  const results =
    page < 1 || page > FAKE_TOTAL_PAGES
      ? []
      : titles.slice(start, start + FAKE_PAGE_SIZE);
  return { results, totalPages: FAKE_TOTAL_PAGES };
}

/**
 * Deterministic TMDB: ignores the filters and serves the fixed lists page by
 * page. No network.
 */
export class FakeTmdbService
  implements
    Pick<
      TMDBService,
      | "discoverMoviesPage"
      | "discoverTVShowsPage"
      | "getMovieGenres"
      | "getTVGenres"
    >
{
  async discoverMoviesPage(
    _filters: Parameters<TMDBService["discoverMoviesPage"]>[0],
    page: number,
  ): Promise<DiscoverPage<FakeMovie>> {
    return fakePage(FAKE_MOVIES, page);
  }

  async discoverTVShowsPage(
    _filters: Parameters<TMDBService["discoverTVShowsPage"]>[0],
    page: number,
  ): Promise<DiscoverPage<FakeTVShow>> {
    return fakePage(FAKE_TV_SHOWS, page);
  }

  async getMovieGenres(): Promise<Genres> {
    return FAKE_MOVIE_GENRES;
  }

  async getTVGenres(): Promise<Genres> {
    return FAKE_TV_GENRES;
  }
}
