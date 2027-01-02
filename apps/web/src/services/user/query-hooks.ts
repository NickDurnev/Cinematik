"use client";

import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { UserStore, useUserStore } from "@/hooks/stores";
import {
  confirmEmail,
  forgotPassword,
  loginUser,
  resetPassword,
  searchUsers,
  signUpUser,
  socialLoginUser,
  updateUserProfile,
} from "@/services/user/service";
import { getWebSocketService } from "@/services/websocket";
import { IAuthData, IUser } from "@/types/user";
import { setAuthTokens } from "@/utils/cookies";

/**
 * Starts the session of the user who just signed in: closes a socket that an
 * earlier session left in this tab, stores the tokens and drops every cached
 * query, so that the tab connects again with the new token and no data of an
 * earlier session stays on screen.
 */
const startSession = (queryClient: QueryClient, authData: IAuthData) => {
  getWebSocketService().disconnect();
  setAuthTokens(authData.tokens.access_token, authData.tokens.refresh_token);
  queryClient.removeQueries();
};

export const useSignUpUser = () => {
  const setUser = useUserStore((state: UserStore) => state.setUser);
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["sign-up"],
    mutationFn: signUpUser,
    onSuccess: (optimisticData: IAuthData) => {
      startSession(queryClient, optimisticData);
      setUser(optimisticData.user);
      return optimisticData;
    },
  });
};

export const useLoginUser = () => {
  const setUser = useUserStore((state: UserStore) => state.setUser);
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["login"],
    mutationFn: loginUser,
    onSuccess: (optimisticData: IAuthData) => {
      startSession(queryClient, optimisticData);
      setUser(optimisticData.user);
      return optimisticData;
    },
  });
};

export const useSocialLoginUser = () => {
  const setUser = useUserStore((state: UserStore) => state.setUser);
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["social-login"],
    mutationFn: socialLoginUser,
    onSuccess: (optimisticData: IAuthData) => {
      startSession(queryClient, optimisticData);
      setUser(optimisticData.user);
      return optimisticData;
    },
  });
};

export const useForgotPassword = () => {
  return useMutation({
    mutationKey: ["forgot-password"],
    mutationFn: forgotPassword,
    onSuccess: (optimisticData: { success: boolean; message: string }) => {
      return optimisticData;
    },
  });
};

export const useResetPassword = () => {
  return useMutation({
    mutationKey: ["reset-password"],
    mutationFn: resetPassword,
    onSuccess: (optimisticData: { success: boolean; message: string }) => {
      return optimisticData;
    },
  });
};

export const useUpdateUserProfile = () => {
  const setUser = useUserStore((state: UserStore) => state.setUser);

  return useMutation({
    mutationKey: ["update-user-profile"],
    mutationFn: updateUserProfile,
    onSuccess: (optimisticData: IUser) => {
      setUser(optimisticData);
      return optimisticData;
    },
  });
};

export const useConfirmEmail = () => {
  return useMutation({
    mutationKey: ["confirm-email"],
    mutationFn: confirmEmail,
    onSuccess: (optimisticData: { success: boolean; message: string }) => {
      return optimisticData;
    },
  });
};

export const useSearchUsers = (query: string, enabled: boolean) =>
  useQuery({
    queryKey: ["users-search", query],
    queryFn: () => searchUsers(query),
    enabled,
  });
