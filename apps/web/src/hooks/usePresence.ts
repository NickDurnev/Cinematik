import { useCallback, useSyncExternalStore } from "react";

import { useWebSocket } from "./useWebSocket";

const NO_USERS: ReadonlySet<string> = new Set();

/**
 * Who is connected to the app. The tab's socket service keeps the set from
 * `online-users` (sent at connect) and `user-online` / `user-offline`, so a
 * view that mounts after the connect still knows who is online.
 */
export function usePresence() {
  const ws = useWebSocket();

  const subscribe = useCallback(
    (onChange: () => void) => {
      const unsubscribeList = ws.onOnlineUsers(onChange);
      const unsubscribeOnline = ws.onUserOnline(onChange);
      const unsubscribeOffline = ws.onUserOffline(onChange);
      return () => {
        unsubscribeList();
        unsubscribeOnline();
        unsubscribeOffline();
      };
    },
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
