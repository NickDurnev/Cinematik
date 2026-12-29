/**
 * The pair events that this tab caused itself. The API sends these events to
 * both partners, also to the tab that made the change; that tab skips the
 * event toast (the refetch on the event still runs). Module state: one record
 * per tab.
 */
export type OwnPairEvent =
  | "session-created"
  | "filters-proposed"
  | "filters-accepted"
  | "session-ended";

// A record that no event consumed (for example, the event was lost) must not
// hide a later toast of the partner's action.
const OWN_ACTION_VALID_MS = 15_000;

// "<event>:<pairId>" -> the time the record was made (Date.now()).
const ownActions = new Map<string, number>();

function recordKey(event: OwnPairEvent, pairId: string): string {
  return `${event}:${pairId}`;
}

/** Records that this tab is about to cause `event` on the pair. */
export function markOwnAction(event: OwnPairEvent, pairId: string): void {
  ownActions.set(recordKey(event, pairId), Date.now());
}

/** Drops the record, for example when the request failed. */
export function clearOwnAction(event: OwnPairEvent, pairId: string): void {
  ownActions.delete(recordKey(event, pairId));
}

/**
 * True when this tab caused `event` on the pair less than 15 s ago. The record
 * is gone after the call, so the next event of the same kind shows its toast.
 */
export function consumeOwnAction(event: OwnPairEvent, pairId: string): boolean {
  const key = recordKey(event, pairId);
  const markedAt = ownActions.get(key);
  ownActions.delete(key);
  return markedAt !== undefined && Date.now() - markedAt < OWN_ACTION_VALID_MS;
}
