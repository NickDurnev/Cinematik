---
name: socket-event
description: Use when adding, renaming, removing or changing the payload of a socket.io event in the `/pairs` namespace ("add socket event", "new notify", "rename event", "change event payload").
---

# Change a pairs socket event

The contract is [docs/socket-contract.md](../../../docs/socket-contract.md): rooms, the payload envelope and every event. It lives in three places that must match (`architecture` rule, invariant 3): the gateway, the web service with its types, and the doc.

## Preconditions

- Read [socket-contract.md](../../../docs/socket-contract.md) (all of it) and [pairs-flow.md](../../../docs/pairs-flow.md).
- Decide the direction and the trigger first:
  - **Server → client state event:** the REST route writes, then `PairsService` calls a `notify*` method. The event never carries a decision the web app makes.
  - **Client → server event:** joins or leaves a room, or relays a flag. It never changes stored state.
  - Identity comes from `client.data.userId` (set in `handleConnection`), never from the payload.

## Steps

Work in this order. Each step names its file.

1. **Gateway** (`apps/api/src/pairs/pairs.gateway.ts`): add or change the `notify*` method (server → client) or the `@SubscribeMessage` handler (client → server). Send state events with the envelope `{ type, data, timestamp }`, like the existing `notify*` methods. Pick the room from the contract's "Rooms" table.
2. **Service** (`apps/api/src/pairs/pairs.service.ts`): call the `notify*` method after the write succeeds. Never emit from a controller or a repository.
3. **API test:** add or update the unit test that asserts the `notify*` call (`api/testing` rule). Run `npm test -w cinematik-api -- pairs`.
4. **Web service** (`apps/web/src/services/websocket.ts`): add the name to the `events` list and add a typed `on*` wrapper (`this.on("…")`), or an emit method (`this.emit("…")`) for a client event. Add or change the payload type in `apps/web/src/types/websocket.ts`.
5. **Web hook or listener:** subscribe in a `useEffect` and call the returned unsubscribe in its cleanup (`apps/web/src/hooks/usePairEvents.ts` is the pattern). On an event, invalidate React Query keys or update local state; do not replace the REST call (`web/data` rule). User-visible text goes into both message files (`web/i18n` rule).
6. **Contract doc** (`docs/socket-contract.md`): add or change the row between the `client-events` or `server-events` markers: name, payload, room, trigger, web listeners. If the flow changed, update [pairs-flow.md](../../../docs/pairs-flow.md).
7. **Contract check:** `scripts/check-socket-contract.sh`. It compares names only; check the payload, room and listener columns by hand against steps 1–5.
8. For a rename or removal: `git grep -n -F '<old-name>' apps docs` until nothing remains.

## Done

- `scripts/check-socket-contract.sh` exits 0, and `make ci` passes.
- The doc row matches the code in name, payload, room, trigger and listeners.
- Every web subscription has a cleanup that unsubscribes.
- `run-local`: trigger the event with Alice and Bob. The other window reacts once per event (a toast or an updated view), also after you leave and reopen the page.
- `contract-reviewer` dispatched with only the target (branch name or "uncommitted"), and every finding fixed or answered.

## Never

- Emit a state event from a gateway handler or before the database write.
- Read a user id from an event payload.
- Change one of the three places without the other two.
