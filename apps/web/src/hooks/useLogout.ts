"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { UserStore, useUserStore } from "@/hooks/stores";
import { getWebSocketService } from "@/services/websocket";
import { DEFAULT_USER } from "@/utils/constants";
import { clearAuthTokens } from "@/utils/cookies";

export const useLogout = () => {
  const setUser = useUserStore((state: UserStore) => state.setUser);
  const router = useRouter();
  const queryClient = useQueryClient();

  const handleLogout = () => {
    // Close the socket of the tab and forget its pair rooms. The next sign-in
    // in this tab opens a new socket with the new token.
    getWebSocketService().disconnect();
    queryClient.clear();
    router.replace("/");
    clearAuthTokens();
    setUser(DEFAULT_USER);
  };

  return { handleLogout };
};

export default useLogout;
