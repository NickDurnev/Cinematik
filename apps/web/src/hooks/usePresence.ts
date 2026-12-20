import { useCallback, useSyncExternalStore } from "react";

import { useWebSocket } from "./useWebSocket";

const NO_USERS: ReadonlySet<string> = new Set();

/**
 * Who is connected to the app. The tab's socket service keeps the set from
 * `online-users` (sent at connect) and `user-online` / `user-offline`, so a
 * view that mounts after the connect still knows who is online. While the tab
 * has no connection, the set is empty.
 */
export function usePresence() {
  const ws = useWebSocket();

  const subscribe = useCallback(
    (onChange: () => void) => ws.subscribePresence(onChange),
    [ws],
  );

  const onlineUsers = useSyncExternalStore(
    subscribe,
    () => ws.getOnlineUsers(),
    () => NO_USERS,
  );

  return {
    onlineUsers,
    isUserOnline: (userId: string) => onlineUsers.has(userId),
  };
}
