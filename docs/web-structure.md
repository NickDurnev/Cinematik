# Web structure

`apps/web` is a Next.js 16 app router project under `src/`, with React 19. The path alias `@/` points to `apps/web/src/`.

## Routes

| URL | File | Notes |
| --- | --- | --- |
| `/` | `apps/web/src/app/(landing)/page.tsx` | Landing page; sections in `(landing)/components/` |
| `/reviews` | `apps/web/src/app/(landing)/reviews/page.tsx` | Public app reviews (`GET /reviews`) |
| `/login`, `/sign-up`, `/forgot-password`, `/reset-password`, `/confirm-email` | `apps/web/src/app/(auth)/*/page.tsx` | Forms in `(auth)/components/` |
| `/app/home` | `apps/web/src/app/app/home/page.tsx` | Signed-in home: browse and search TMDB |
| `/app/movies/[movieId]`, `/app/tv-shows/[tvShowId]`, `/app/actors/[actorId]` | `apps/web/src/app/app/…/page.tsx` | TMDB detail pages |
| `/app/favorites`, `/app/watched` | `apps/web/src/app/app/favorites/page.tsx`, `apps/web/src/app/app/watched/page.tsx` | The user's library (`/movies` API) |
| `/app/pairs` | `apps/web/src/app/app/pairs/page.tsx` | Pair mode; `?pair=<pairId>` opens a pair ([pairs-flow.md](pairs-flow.md)) |
| `/app/profile` | `apps/web/src/app/app/profile/page.tsx` | Profile, password, language |

`(landing)` and `(auth)` are route groups (no URL segment). Locale is not in the URL. `apps/web/src/proxy.ts` guards `/app/*` ([auth.md](auth.md#how-the-web-app-holds-the-session)).

## Layouts and providers

`apps/web/src/app/layout.tsx` (server component) wraps every page, outermost first:

1. `AuthProvider` (`apps/web/src/providers/AuthProvider.tsx`): next-auth `SessionProvider`, loads `GET /profile` into the user store.
2. `QueryProvider` (`apps/web/src/libs/query-provider.tsx`): one React Query client per browser; `staleTime` 10 min, `gcTime` 15 min; devtools when `NEXT_PUBLIC_ENVIRONMENT` is `development`.
3. `StyleProviders` (`apps/web/src/providers/StyleProviders.tsx`): Emotion cache, next-themes (`attribute="class"`, default `system`), MUI `ThemeProvider`, Framer Motion `MotionConfig reducedMotion="user"`, react-toastify `ToastContainer`.
4. `NextIntlClientProvider` with the messages for the current locale.

`apps/web/src/app/app/layout.tsx` (client component) adds, for every `/app` page: `GlobalNotificationListener` and `NotificationListener` (socket notifications, `apps/web/src/components/app/pairs/`), `AppBar`, `AppHeader` and the page transition `AppRouteMotion`.

## Data: services, hooks, stores

- **HTTP.** Two axios clients in `apps/web/src/libs/axios.ts`: `apiClient` for the API (`NEXT_PUBLIC_API_BASE_URL`, Bearer token, token refresh) and `imdbApiClient` for TMDB (`https://api.themoviedb.org/3/`, `api_key` from `NEXT_PUBLIC_IMDB_API_KEY`, `language` from the locale).
- **Services.** One folder per domain in `apps/web/src/services/`: `service.ts` holds the HTTP calls, `query-hooks.ts` the React Query hooks and query keys. `actors`, `movies` and `tv-shows` call TMDB; `library`, `review`, `user` and `pairs` call the API. Zod schemas for forms are next to the service (`apps/web/src/services/user/schemas.ts`, `apps/web/src/services/review/schemas.ts`).
- **Library.** `apps/web/src/services/library/`. `useLibraryIds` loads `GET /movies/ids` once (`libraryKeys.ids`, no refetch while the cache holds it), and `useLibraryEntry(mediaType, tmdbId)` finds the entry of one title by media type and TMDB id. `LibraryControls` (`apps/web/src/components/app/LibraryControls.tsx`) on the movie and TV pages adds a title to the favourites (`idb_id` is the TMDB id), moves it to watched, and removes it; the add body comes from `toLibraryEntry` (`apps/web/src/utils/library-entry.ts`), which sends an empty `release_date` and `overview` when TMDB has none, leaves out a missing `tagline`, and cuts `title` and `tagline` to 255 characters; the change and the removal send the entry `id`. Every library mutation invalidates `libraryKeys.ids` and the gallery lists (`libraryKeys.lists`) when it settles, also after an error (a 409 or 404 means the tab's state is old); the controls stay disabled until the ids are loaded again. `LibraryGallery` links each card to `/app/movies/<idb_id>` or `/app/tv-shows/<idb_id>` by `media_type`, and gives the card the first stored genre of the entry (`ILibraryMovie` has the shape of the stored row).
- **Socket.** `apps/web/src/services/websocket.ts` and the hooks `useWebSocket`, `usePairEvents`, `usePairRequests`, `usePresence` in `apps/web/src/hooks/`. See [socket-contract.md](socket-contract.md).
- **Stores.** Zustand in `apps/web/src/hooks/stores.ts`, persisted in `sessionStorage`:

| Store | Key | Holds |
| --- | --- | --- |
| `useUserStore` | `user-storage` | the signed-in user (`IUser`) |
| `useFormsDataStore` | `forms-data-storage` | auth form values between pages |
| `useContentDataStore` | `movies-data-storage` | genres, search value, content type, filters, the current movie or TV show |

  Read and write them through the selector hooks exported from the same file (for example `useMovieGenres`, `useContentFiltersSetter`).
- **Types.** `apps/web/src/types/` (`movie.ts`, `tv-show.ts`, `pairs.ts`, `websocket.ts`, `user.ts`, …). API responses use `IApiResponse<T>` and `IPaginatedResponse<T>`.

## Forms

TanStack Form with zod validation in the auth forms (`apps/web/src/app/(auth)/components/`) and the profile page. The password rules in `passwordSchema` (`apps/web/src/services/user/schemas.ts`) match the API's `IsPassword` validator.

## i18n

- next-intl, plugin in `apps/web/next.config.ts`, request config in `apps/web/src/i18n/request.ts`.
- The locale comes from the `NEXT_LOCALE` cookie (`en` or `ua`, `LanguageEnum` in `apps/web/src/types/user.ts`), default `en`. The profile page writes the cookie.
- Messages: `apps/web/src/i18n/locales/en.json` and `apps/web/src/i18n/locales/ua.json`, by namespace (for example `app.pairs`, `landing.auth`). Components use `useTranslations("<namespace>")`.
- The same cookie sets `X-Accept-Language` for the API and the TMDB `language` parameter (`en-US` or `uk-UA`).

## Theming and styling

- MUI 7 with Emotion. The theme is `apps/web/src/utils/theme.ts` (`createTheme`, with palette type extensions).
- Tailwind CSS 4 (`@import "tailwindcss"` in `apps/web/src/app/globals.css`, `apps/web/postcss.config.mjs`). Components mix MUI components and Tailwind classes.
- Colours are CSS variables in `apps/web/src/app/globals.css`: `:root` for light, `.dark` for dark. next-themes sets the `dark` class on `<html>`; `ThemeSwitcher` (`apps/web/src/components/common/ThemeSwitcher.tsx`) switches it.
- Fonts Muller and Technovier are local files in `apps/web/src/fonts/`, declared with `@font-face` in `globals.css`.
- Toasts: react-toastify; custom toast content in `apps/web/src/components/common/Toast/`.
- SVG files import as React components through `@svgr/webpack` (`apps/web/next.config.ts`).
