import {
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test, TestingModule } from "@nestjs/testing";
import { LoginTicket, OAuth2Client, TokenPayload } from "google-auth-library";
import { I18nService } from "nestjs-i18n";

import { GoogleTokenService } from "@/common/services/google-token.service";

jest.mock("nestjs-i18n", () => ({
  I18nContext: {
    current: jest.fn().mockReturnValue({ lang: "en" }),
  },
  I18nService: jest.fn().mockImplementation(() => ({
    t: jest.fn((key: string) => key),
  })),
}));

const CLIENT_ID = "test-client-id.apps.googleusercontent.com";
const CLIENT_SECRET = "test-client-secret";
const CODE = "google-code";
const EXCHANGED_ID_TOKEN = "exchanged-id-token";

const verifiedPayload: TokenPayload = {
  iss: "https://accounts.google.com",
  sub: "google-sub-1",
  aud: CLIENT_ID,
  iat: 0,
  exp: 0,
  email: "google.user@example.com",
  email_verified: true,
  name: "Google User",
  picture: "https://example.com/google-picture.jpg",
};

function ticketFor(payload: TokenPayload | undefined): LoginTicket {
  return { getPayload: () => payload } as LoginTicket;
}

describe("GoogleTokenService", () => {
  let service: GoogleTokenService;
  let clientId: string | undefined;
  let clientSecret: string | undefined;
  let getToken: jest.SpyInstance;
  let verifyIdToken: jest.SpyInstance;

  beforeEach(async () => {
    clientId = CLIENT_ID;
    clientSecret = CLIENT_SECRET;
    getToken = (
      jest.spyOn(
        OAuth2Client.prototype,
        "getToken",
      ) as unknown as jest.SpyInstance
    ).mockResolvedValue({
      tokens: {
        id_token: EXCHANGED_ID_TOKEN,
        access_token: "exchanged-access-token",
        refresh_token: "exchanged-refresh-token",
      },
      res: null,
    });
    verifyIdToken = jest.spyOn(OAuth2Client.prototype, "verifyIdToken");

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GoogleTokenService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === "GOOGLE_CLIENT_ID") return clientId;
              if (key === "GOOGLE_CLIENT_SECRET") return clientSecret;
              return undefined;
            }),
          },
        },
        {
          provide: I18nService,
          useValue: { t: jest.fn((key: string) => key) },
        },
      ],
    }).compile();

    service = module.get<GoogleTokenService>(GoogleTokenService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("verifyCode", () => {
    it("should return the e-mail, name and picture when the e-mail is verified", async () => {
      verifyIdToken.mockResolvedValue(ticketFor(verifiedPayload));

      await expect(service.verifyCode(CODE)).resolves.toEqual({
        email: "google.user@example.com",
        name: "Google User",
        picture: "https://example.com/google-picture.jpg",
        authoritative: false,
      });
    });

    it.each([
      ["a Gmail address", { email: "someone@gmail.com" }],
      ["a Gmail address in capitals", { email: "Someone@GMAIL.COM" }],
      ["a Google Workspace domain", { hd: "example.com" }],
    ])("should mark the profile as authoritative when the token has %s", async (_label, fields) => {
      verifyIdToken.mockResolvedValue(
        ticketFor({ ...verifiedPayload, ...fields }),
      );

      await expect(service.verifyCode(CODE)).resolves.toEqual(
        expect.objectContaining({ authoritative: true }),
      );
    });

    it.each([
      ["another domain and no hd claim", {}],
      ["an empty hd claim", { hd: "" }],
      ["gmail.com only inside the address", { email: "a@gmail.com.example" }],
    ])("should mark the profile as not authoritative when the token has %s", async (_label, fields) => {
      verifyIdToken.mockResolvedValue(
        ticketFor({ ...verifiedPayload, ...fields }),
      );

      await expect(service.verifyCode(CODE)).resolves.toEqual(
        expect.objectContaining({ authoritative: false }),
      );
    });

    it("should exchange the code with the client id, the client secret and the postmessage redirect", async () => {
      let exchangeClient: OAuth2Client | undefined;
      getToken.mockImplementation(async function (this: OAuth2Client) {
        exchangeClient = this;
        return { tokens: { id_token: EXCHANGED_ID_TOKEN }, res: null };
      });
      verifyIdToken.mockResolvedValue(ticketFor(verifiedPayload));

      await service.verifyCode(CODE);

      expect(getToken).toHaveBeenCalledWith(CODE);
      const built = exchangeClient as unknown as {
        _clientId?: string;
        _clientSecret?: string;
        redirectUri?: string;
      };
      expect(built._clientId).toBe(CLIENT_ID);
      expect(built._clientSecret).toBe(CLIENT_SECRET);
      expect(built.redirectUri).toBe("postmessage");
    });

    it("should check the exchanged id token against the configured client id when it verifies", async () => {
      verifyIdToken.mockResolvedValue(ticketFor(verifiedPayload));

      await service.verifyCode(CODE);

      expect(verifyIdToken).toHaveBeenCalledWith({
        idToken: EXCHANGED_ID_TOKEN,
        audience: CLIENT_ID,
      });
    });

    it("should throw UnauthorizedException when the code exchange fails", async () => {
      getToken.mockRejectedValue(new Error("invalid_grant"));

      await expect(service.verifyCode(CODE)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(verifyIdToken).not.toHaveBeenCalled();
    });

    it("should throw UnauthorizedException when the exchange returns no id token", async () => {
      getToken.mockResolvedValue({
        tokens: { access_token: "exchanged-access-token" },
        res: null,
      });

      await expect(service.verifyCode(CODE)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(verifyIdToken).not.toHaveBeenCalled();
    });

    it("should return an empty name and no picture when the payload has neither", async () => {
      verifyIdToken.mockResolvedValue(
        ticketFor({ ...verifiedPayload, name: undefined, picture: undefined }),
      );

      await expect(service.verifyCode(CODE)).resolves.toEqual({
        email: "google.user@example.com",
        name: "",
        picture: null,
        authoritative: false,
      });
    });

    it("should throw UnauthorizedException when the library refuses the token", async () => {
      verifyIdToken.mockRejectedValue(new Error("Wrong recipient"));

      await expect(service.verifyCode(CODE)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should log a fixed text without the code, the tokens, the e-mail or the library message when the token is refused", async () => {
      const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation();
      verifyIdToken.mockRejectedValue(
        new Error("Wrong recipient google.user@example.com exchanged-id-token"),
      );

      await expect(service.verifyCode("secret-code")).rejects.toThrow(
        UnauthorizedException,
      );

      expect(warn).toHaveBeenCalledTimes(1);
      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).not.toContain("secret-code");
      expect(logged).not.toContain(EXCHANGED_ID_TOKEN);
      expect(logged).not.toContain("exchanged-access-token");
      expect(logged).not.toContain("exchanged-refresh-token");
      expect(logged).not.toContain("google.user@example.com");
      expect(logged).not.toContain("Wrong recipient");
    });

    it("should log a fixed text without the code or the library message when the exchange fails", async () => {
      const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation();
      getToken.mockRejectedValue(new Error("invalid_grant secret-code"));

      await expect(service.verifyCode("secret-code")).rejects.toThrow(
        UnauthorizedException,
      );

      expect(warn).toHaveBeenCalledTimes(1);
      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).not.toContain("secret-code");
      expect(logged).not.toContain("invalid_grant");
    });

    it("should not return the access or refresh token of the exchange when the code is accepted", async () => {
      verifyIdToken.mockResolvedValue(ticketFor(verifiedPayload));

      const profile = await service.verifyCode(CODE);

      const returned = JSON.stringify(profile);
      expect(returned).not.toContain("exchanged-access-token");
      expect(returned).not.toContain("exchanged-refresh-token");
    });

    it("should throw UnauthorizedException when the e-mail is not verified", async () => {
      verifyIdToken.mockResolvedValue(
        ticketFor({ ...verifiedPayload, email_verified: false }),
      );

      await expect(service.verifyCode(CODE)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should throw UnauthorizedException when the payload has no e-mail", async () => {
      verifyIdToken.mockResolvedValue(
        ticketFor({ ...verifiedPayload, email: undefined }),
      );

      await expect(service.verifyCode(CODE)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should throw UnauthorizedException when the ticket has no payload", async () => {
      verifyIdToken.mockResolvedValue(ticketFor(undefined));

      await expect(service.verifyCode(CODE)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it.each([
      ["empty", ""],
      ["missing", undefined],
    ])("should throw ServiceUnavailableException when the client id is %s", async (_label, value) => {
      clientId = value;

      await expect(service.verifyCode(CODE)).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(getToken).not.toHaveBeenCalled();
      expect(verifyIdToken).not.toHaveBeenCalled();
    });

    it.each([
      ["empty", ""],
      ["missing", undefined],
    ])("should throw ServiceUnavailableException when the client secret is %s", async (_label, value) => {
      clientSecret = value;

      await expect(service.verifyCode(CODE)).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(getToken).not.toHaveBeenCalled();
      expect(verifyIdToken).not.toHaveBeenCalled();
    });
  });
});
