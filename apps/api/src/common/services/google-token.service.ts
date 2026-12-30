import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { OAuth2Client, TokenPayload } from "google-auth-library";
import { I18nContext, I18nService } from "nestjs-i18n";

export type GoogleProfile = {
  email: string;
  name: string;
  picture: string | null;
  /**
   * True when Google manages the address: a Gmail address or an account of a
   * Google Workspace domain (the `hd` claim).
   */
  authoritative: boolean;
};

const GMAIL_SUFFIX = "@gmail.com";

/**
 * The redirect URI of the Google Identity Services code model in popup mode:
 * the code comes back to the page through `postMessage`, not a redirect.
 */
const POPUP_REDIRECT_URI = "postmessage";

/**
 * Exchanges the authorization code of the Google sign-in popup with Google
 * (client id and client secret), then checks the ID token of the exchange
 * (signature, issuer, expiry and audience = the configured `GOOGLE_CLIENT_ID`)
 * and returns the profile of its verified e-mail address. The access and
 * refresh tokens of the exchange are not used or kept.
 */
@Injectable()
export class GoogleTokenService {
  private readonly logger = new Logger(GoogleTokenService.name);
  private client: OAuth2Client | undefined;

  constructor(
    private readonly configService: ConfigService,
    private readonly i18n: I18nService,
  ) {}

  async verifyCode(code: string): Promise<GoogleProfile> {
    const clientId = this.configService.get<string>("GOOGLE_CLIENT_ID");
    const clientSecret = this.configService.get<string>("GOOGLE_CLIENT_SECRET");
    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableException(
        this.translate("auth.googleSignInUnavailable"),
      );
    }

    const client = this.getClient(clientId, clientSecret);
    let payload: TokenPayload | undefined;
    try {
      const { tokens } = await client.getToken(code);
      if (tokens.id_token) {
        const ticket = await client.verifyIdToken({
          idToken: tokens.id_token,
          audience: clientId,
        });
        payload = ticket.getPayload();
      } else {
        this.logger.warn("Google sign-in code refused");
      }
    } catch {
      this.logger.warn("Google sign-in code refused");
    }

    if (!payload?.email || payload.email_verified !== true) {
      throw new UnauthorizedException(
        this.translate("auth.googleSignInRefused"),
      );
    }

    return {
      email: payload.email,
      name: payload.name ?? "",
      picture: payload.picture ?? null,
      authoritative:
        payload.email.toLowerCase().endsWith(GMAIL_SUFFIX) ||
        Boolean(payload.hd),
    };
  }

  /** One client per service, so the Google certificates stay cached. */
  private getClient(clientId: string, clientSecret: string): OAuth2Client {
    this.client ??= new OAuth2Client({
      clientId,
      clientSecret,
      redirectUri: POPUP_REDIRECT_URI,
    });
    return this.client;
  }

  private translate(key: string): string {
    return this.i18n.t(key, { lang: I18nContext.current().lang });
  }
}
