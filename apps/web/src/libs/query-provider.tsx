"use client";

import {
  isServer,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ReactQueryStreamedHydration } from "@tanstack/react-query-next-experimental";
import { ReactNode } from "react";

import ErrorHelper from "@/libs/error-helper";
import { ENVIRONMENT } from "@/utils/constants";

// React Query's own default: three retries in the browser, none on the server.
const MAX_RETRIES = isServer ? 0 : 3;

// A 401 means the session ended: a retry gets the same answer. The services
// keep the axios error as the `cause` of the error they rethrow.
const retry = (failureCount: number, error: Error) =>
  ErrorHelper.getStatus(error) !== 401 && failureCount < MAX_RETRIES;

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10 * (60 * 1000), // 10 mins
        gcTime: 15 * (60 * 1000), // 15 mins
        retry,
      },
    },
  });
}

let clientQueryClient: QueryClient | undefined = undefined;

function getQueryClient() {
  if (typeof window === "undefined") {
    return makeQueryClient();
  } else {
    if (!clientQueryClient) {
      clientQueryClient = makeQueryClient();
    }
    return clientQueryClient;
  }
}

const QueryProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = getQueryClient();

  const isDevelopment = ENVIRONMENT === "development";

  return (
    <QueryClientProvider client={queryClient}>
      <ReactQueryStreamedHydration>{children}</ReactQueryStreamedHydration>
      {isDevelopment && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
};

export default QueryProvider;
