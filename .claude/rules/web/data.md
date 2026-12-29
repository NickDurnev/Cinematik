---
paths:
  - "apps/web/**"
---

# Web data: HTTP, React Query, Zustand, socket

Applies to `apps/web`. The data layers are mapped in [docs/web-structure.md › Data](../../../docs/web-structure.md#data-services-hooks-stores); the session in [docs/auth.md](../../../docs/auth.md#how-the-web-app-holds-the-session).

## HTTP

- Call the API only through `apiClient`, and TMDB only through `imdbApiClient`, both from `@/libs/axios`. The interceptors add the Bearer token, `X-Accept-Language` and the TMDB `api_key` and `language`, and refresh an expired token. Never create another axios instance or call `fetch` for these services.
- One function per endpoint in `apps/web/src/services/<domain>/service.ts`. Type the call with `IApiResponse<T>` or `IPaginatedResponse<T>` (`apps/web/src/types/general.ts`).
- Catch errors in the service and rethrow a readable one: `throw new Error(ErrorHelper.getMessage(error) ?? "Failed to ...")` with `ErrorHelper` from `@/libs/error-helper`. Pattern: `apps/web/src/services/review/service.ts`.
- Some domains return the envelope (`response.data`), others the payload (`response.data.data`, as in `apps/web/src/services/pairs/service.ts`). Keep the choice of the domain you edit.
- A web type that mirrors an API DTO or row changes in the same PR as the API (`architecture` rule).

## React Query

- Fetch server data with React Query hooks in `query-hooks.ts` next to the service. Do not fetch in `useEffect` and keep the result in state.
- Build query keys from a key factory, as `pairsKeys` in `apps/web/src/services/pairs/query-hooks.ts`. Never repeat a key as a literal in a component.
- Mutations use `useMutation` with a `mutationKey`. After the request, invalidate every key that the change affects (`onSettled`, as in `apps/web/src/services/library/query-hooks.ts` and `apps/web/src/services/review/query-hooks.ts`), or update the cache with `setQueryData` in the shape of that query (an infinite query holds `{ pages, pageParams }`). Check both users' views: a pair change that the partner sees also arrives by socket.
- Pagination uses `useInfiniteQuery` with `meta.page` and `meta.total_pages` (`useReviews` in `apps/web/src/services/review/query-hooks.ts`).
- Show loading with the skeletons or `Spinner` from `@/components/common`, and errors with a toast or inline text from the message files.
- The client defaults (`staleTime`, `gcTime`) are in `apps/web/src/libs/query-provider.tsx`. Override them per query only with a reason.

## Zustand

- All stores are in `apps/web/src/hooks/stores.ts` and persist to `sessionStorage`. Add a field to the store it belongs to; create a new store only for a new domain.
- Export a selector hook for each field and setter (`useMovieGenres`, `useMovieGenresSetter`) and use those in components, so a component re-renders only for the field it reads.
- Never put tokens in a store. Tokens are cookies (`apps/web/src/utils/cookies.ts`).

## Socket

- One `PairsWebSocketService` per tab, from `getWebSocketService()` in `apps/web/src/services/websocket.ts`. Connect through `useWebSocket`; do not open a second socket.
- Each `on*` method returns an unsubscribe function. Subscribe in `useEffect` and call every unsubscribe in the cleanup, as `apps/web/src/hooks/usePairEvents.ts` does. A missing cleanup runs the handler twice after a remount.
- The socket notifies; it does not replace REST. On an event, update local state or invalidate queries, then let React Query refetch.
- Adding or changing an event: use the `socket-event` skill and run `scripts/check-socket-contract.sh`.
