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
  let verifyIdToken: jest.SpyInstance;

  beforeEach(async () => {
    clientId = CLIENT_ID;
    verifyIdToken = jest.spyOn(OAuth2Client.prototype, "verifyIdToken");

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GoogleTokenService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) =>
              key === "GOOGLE_CLIENT_ID" ? clientId : undefined,
            ),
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

  describe("verify", () => {
    it("should return the e-mail, name and picture when the e-mail is verified", async () => {
      verifyIdToken.mockResolvedValue(ticketFor(verifiedPayload));

      await expect(service.verify("id-token")).resolves.toEqual({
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

      await expect(service.verify("id-token")).resolves.toEqual(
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

      await expect(service.verify("id-token")).resolves.toEqual(
        expect.objectContaining({ authoritative: false }),
      );
    });

    it("should check the token against the configured client id when it verifies", async () => {
      verifyIdToken.mockResolvedValue(ticketFor(verifiedPayload));

      await service.verify("id-token");

      expect(verifyIdToken).toHaveBeenCalledWith({
        idToken: "id-token",
        audience: CLIENT_ID,
      });
    });

    it("should return an empty name and no picture when the payload has neither", async () => {
      verifyIdToken.mockResolvedValue(
        ticketFor({ ...verifiedPayload, name: undefined, picture: undefined }),
      );

      await expect(service.verify("id-token")).resolves.toEqual({
        email: "google.user@example.com",
        name: "",
        picture: null,
        authoritative: false,
      });
    });

    it("should throw UnauthorizedException when the library refuses the token", async () => {
      verifyIdToken.mockRejectedValue(new Error("Wrong recipient"));

      await expect(service.verify("id-token")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should log a fixed text without the token, the e-mail or the library message when the token is refused", async () => {
      const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation();
      verifyIdToken.mockRejectedValue(
        new Error("Wrong recipient google.user@example.com secret-id-token"),
      );

      await expect(service.verify("secret-id-token")).rejects.toThrow(
        UnauthorizedException,
      );

      expect(warn).toHaveBeenCalledTimes(1);
      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).not.toContain("secret-id-token");
      expect(logged).not.toContain("google.user@example.com");
      expect(logged).not.toContain("Wrong recipient");
    });

    it("should throw UnauthorizedException when the e-mail is not verified", async () => {
      verifyIdToken.mockResolvedValue(
        ticketFor({ ...verifiedPayload, email_verified: false }),
      );

      await expect(service.verify("id-token")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should throw UnauthorizedException when the payload has no e-mail", async () => {
      verifyIdToken.mockResolvedValue(
        ticketFor({ ...verifiedPayload, email: undefined }),
      );

      await expect(service.verify("id-token")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("should throw UnauthorizedException when the ticket has no payload", async () => {
      verifyIdToken.mockResolvedValue(ticketFor(undefined));

      await expect(service.verify("id-token")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it.each([
      ["empty", ""],
      ["missing", undefined],
    ])("should throw ServiceUnavailableException when the client id is %s", async (_label, value) => {
      clientId = value;

      await expect(service.verify("id-token")).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(verifyIdToken).not.toHaveBeenCalled();
    });
  });
});
