/**
 * The part of the Google Identity Services API (`https://accounts.google.com/gsi/client`)
 * that the Google sign-in button uses: the authorization code model in popup mode.
 */
export interface IGoogleCodeResponse {
  /** The one-time authorization code, when the user signed in. */
  code?: string;
  /** An OAuth error code, when Google refused the request. */
  error?: string;
}

export interface IGoogleCodeClientError {
  type: "popup_failed_to_open" | "popup_closed" | "unknown";
}

export interface IGoogleCodeClientConfig {
  client_id: string;
  scope: string;
  ux_mode: "popup";
  callback: (response: IGoogleCodeResponse) => void;
  error_callback?: (error: IGoogleCodeClientError) => void;
}

export interface IGoogleCodeClient {
  requestCode: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initCodeClient: (
            config: IGoogleCodeClientConfig,
          ) => IGoogleCodeClient;
        };
      };
    };
  }
}
