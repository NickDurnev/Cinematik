import axios, {
  AxiosError,
  AxiosInstance,
  AxiosResponse,
  InternalAxiosRequestConfig,
  isAxiosError,
} from "axios";

import { getWebSocketService } from "@/services/websocket";
import { LanguageEnum } from "@/types/user";
import { API_BASE_URL, IMDB_API_KEY, IMDB_BASE_URL } from "@/utils/constants";
import { clearAuthTokens, getCookie, setAccessToken } from "@/utils/cookies";

// IMDB axios instance with base URL
export const imdbApiClient: AxiosInstance = axios.create({
  baseURL: IMDB_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  params: {
    api_key: IMDB_API_KEY,
  },
});

// Add request interceptor to attach locale to IMDB requests
imdbApiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    // Get current locale and update language parameter
    const locale = (await getCookie("NEXT_LOCALE")) ?? LanguageEnum.EN;
    const language = locale === LanguageEnum.EN ? "en-US" : "uk-UA";

    config.params = {
      ...config.params,
      language,
    };

    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  },
);

// Base axios instance with base URL
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add request interceptor to attach tokens from cookies
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    // Get access token from cookie
    const accessToken = await getCookie("accessToken");

    // If token exists, add it to the header
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    // Get current locale and add to headers
    const locale = await getCookie("NEXT_LOCALE");
    if (locale) {
      config.headers["X-Accept-Language"] = locale;
    }

    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  },
);

// Add response interceptor for token refresh handling
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    // On a 401, refresh the access token once and retry the request once.
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      const refreshToken = await getCookie("refreshToken");
      if (!refreshToken) {
        return Promise.reject(error);
      }

      let accessToken: unknown;
      try {
        const response = await axios.post(
          `${apiClient.defaults.baseURL}/auth/refresh`,
          {
            refresh_token: refreshToken,
          },
        );
        accessToken = response.data?.data?.access_token;
      } catch (refreshError) {
        // Only a refusal of the refresh token (a 4xx answer) ends the session,
        // and only while the cookie still holds the token that this call sent:
        // a sign-in in the meantime keeps its new cookies. After a network
        // failure or a 5xx the cookies stay.
        const status = isAxiosError(refreshError)
          ? refreshError.response?.status
          : undefined;
        if (
          status !== undefined &&
          status >= 400 &&
          status < 500 &&
          (await getCookie("refreshToken")) === refreshToken
        ) {
          clearAuthTokens();
          // The session has ended: close the socket of the tab, as a sign-out does.
          getWebSocketService().disconnect();
        }
        return Promise.reject(error);
      }

      // An answer without an access token changes nothing.
      if (typeof accessToken !== "string" || !accessToken) {
        return Promise.reject(error);
      }

      setAccessToken(accessToken);
      originalRequest.headers.Authorization = `Bearer ${accessToken}`;
      return apiClient(originalRequest);
    }

    // Return original error for other cases
    return Promise.reject(error);
  },
);
