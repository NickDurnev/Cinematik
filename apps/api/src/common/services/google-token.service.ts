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
 * Checks a Google ID token (signature, issuer, expiry and audience = the
 * configured `GOOGLE_CLIENT_ID`) and returns the profile of its verified
 * e-mail address.
 */
@Injectable()
export class GoogleTokenService {
  private readonly logger = new Logger(GoogleTokenService.name);
  private readonly client = new OAuth2Client();

  constructor(
    private readonly configService: ConfigService,
    private readonly i18n: I18nService,
  ) {}

  async verify(idToken: string): Promise<GoogleProfile> {
    const clientId = this.configService.get<string>("GOOGLE_CLIENT_ID");
    if (!clientId) {
      throw new ServiceUnavailableException(
        this.translate("auth.googleSignInUnavailable"),
      );
    }

    let payload: TokenPayload | undefined;
    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: clientId,
      });
      payload = ticket.getPayload();
    } catch (error) {
      this.logger.warn(`Google ID token refused: ${error.message}`);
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

  private translate(key: string): string {
    return this.i18n.t(key, { lang: I18nContext.current().lang });
  }
}
