/**
 * The part of the Google Identity Services API (`https://accounts.google.com/gsi/client`)
 * that the sign-in button uses.
 */
export interface IGoogleCredentialResponse {
  /** The Google ID token. */
  credential: string;
}

export interface IGoogleIdConfiguration {
  client_id: string;
  callback: (response: IGoogleCredentialResponse) => void;
}

export interface IGoogleButtonOptions {
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "large" | "medium" | "small";
  /** Button width in pixels, 400 at most. */
  width?: number;
  /** Language of the button text, for example `en` or `uk`. */
  locale?: string;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: IGoogleIdConfiguration) => void;
          renderButton: (
            parent: HTMLElement,
            options: IGoogleButtonOptions,
          ) => void;
        };
      };
    };
  }
}
