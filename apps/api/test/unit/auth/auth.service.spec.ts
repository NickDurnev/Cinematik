import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Test, TestingModule } from "@nestjs/testing";
import * as bcrypt from "bcrypt";
import { I18nService } from "nestjs-i18n";

import { AuthService } from "@/auth/auth.service";
import {
  AuthCredentialsDto,
  AuthSignInDto,
} from "@/auth/dto/auth-credentials.dto";
import { User } from "@/auth/schema";
import UsersRepository from "@/auth/user.repository";
import EmailService from "@/common/services/email.service";
import FormatDataService from "@/common/services/format-data.service";
import { GoogleTokenService } from "@/common/services/google-token.service";
import { TokenService } from "@/common/services/token.service";
import { AuthData, TokensData, UserData } from "@/types";

// Mock I18nContext
jest.mock("nestjs-i18n", () => ({
  I18nContext: {
    current: jest.fn().mockReturnValue({ lang: "en" }),
  },
  I18nService: jest.fn().mockImplementation(() => ({
    t: jest.fn((key: string) => key),
  })),
  I18n: () => jest.fn(),
}));

// Mock data
const mockUser = {
  id: "1",
  name: "Test User",
  email: "test@example.com",
  password: "hashedPassword",
  email_confirmed: true,
  email_confirmed_once: true,
  picture: "https://example.com/avatar.jpg",
};

const mockUserData: UserData = {
  id: "1",
  name: "Test User",
  email: "test@example.com",
  email_confirmed: true,
  picture: "https://example.com/avatar.jpg",
  is_left_review: false,
};

const mockTokensData: TokensData = {
  access_token: "access_token",
  refresh_token: "refresh_token",
  access_token_expires: 3600,
  refresh_token_expires: 604800,
};

// Mock repository
const mockUsersRepository = {
  findByEmail: jest.fn(),
  createUserByCredentials: jest.fn(),
  createUserBySocial: jest.fn(),
  replaceUnconfirmedUser: jest.fn(),
  updateUserPassword: jest.fn(),
  findValidTokenByUserId: jest.fn(),
  createUserToken: jest.fn(),
  findValidToken: jest.fn(),
  markTokenAsUsed: jest.fn(),
  deleteExpiredTokens: jest.fn(),
};

// Mock dependencies
const mockJwtService = {
  sign: jest.fn().mockReturnValue("token"),
  verify: jest
    .fn()
    .mockReturnValue({ name: "Test User", email: "test@example.com" }),
};

const mockConfigService = {
  get: jest.fn((key: string) => {
    if (key === "JWT_SECRET") return "secret";
    if (key === "CLIENT_APP_BASE_URL") return "http://localhost:3000";
    return null;
  }),
};

const mockEmailService = {
  sendForgotPasswordEmail: jest
    .fn()
    .mockResolvedValue({ data: { id: "123" }, error: null }),
  sendConfirmEmail: jest
    .fn()
    .mockResolvedValue({ data: { id: "123" }, error: null }),
};

const mockFormatDataService = {
  formatUserData: jest.fn().mockResolvedValue(mockUserData),
};

const mockTokenService = {
  generateToken: jest.fn().mockReturnValue({
    token: "token",
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  }),
  cleanupExpiredTokens: jest.fn(),
};

const mockGoogleTokenService = {
  verifyCode: jest.fn(),
};

describe("AuthService", () => {
  let service: AuthService;
  let repository: UsersRepository;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersRepository,
          useValue: mockUsersRepository,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
        {
          provide: FormatDataService,
          useValue: mockFormatDataService,
        },
        {
          provide: TokenService,
          useValue: mockTokenService,
        },
        {
          provide: GoogleTokenService,
          useValue: mockGoogleTokenService,
        },
        {
          provide: I18nService,
          useValue: {
            t: jest.fn((key: string) => key),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    repository = module.get<UsersRepository>(UsersRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("SignUp", () => {
    it("should create a new user successfully", async () => {
      const signUpDto: AuthCredentialsDto = {
        name: "Test User",
        email: "test@example.com",
        password: "password123",
      };

      mockUsersRepository.findByEmail.mockResolvedValue(null);
      mockUsersRepository.createUserByCredentials.mockResolvedValue(mockUser);

      const result = await service.SignUp(signUpDto);

      expect(repository.findByEmail).toHaveBeenCalledWith(signUpDto.email);
      expect(repository.createUserByCredentials).toHaveBeenCalledWith(
        signUpDto,
      );
      expect(result.user).toEqual(mockUserData);
      expect(result.tokens).toBeDefined();
    });

    it("should throw ConflictException if user already exists", async () => {
      const signUpDto: AuthCredentialsDto = {
        name: "Test User",
        email: "existing@example.com",
        password: "password123",
      };

      mockUsersRepository.findByEmail.mockResolvedValue(mockUser);

      await expect(service.SignUp(signUpDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe("SignIn", () => {
    it("should sign in a user successfully", async () => {
      const signInDto: AuthSignInDto = {
        email: "test@example.com",
        password: "password123",
      };

      mockUsersRepository.findByEmail.mockResolvedValue(mockUser);
      jest
        .spyOn(bcrypt, "compare")
        .mockImplementation(() => Promise.resolve(true));

      const result = await service.SignIn(signInDto, { t: jest.fn() } as any);

      expect(repository.findByEmail).toHaveBeenCalledWith(signInDto.email);
      expect(result.user.email).toBe(mockUser.email);
      expect(result.tokens).toBeDefined();
    });

    it("should throw UnauthorizedException if password is incorrect", async () => {
      const signInDto: AuthSignInDto = {
        email: "test@example.com",
        password: "wrongpassword",
      };

      mockUsersRepository.findByEmail.mockResolvedValue(mockUser);
      jest
        .spyOn(bcrypt, "compare")
        .mockImplementation(() => Promise.resolve(false));

      await expect(
        service.SignIn(signInDto, { t: jest.fn() } as any),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe("socialLogin", () => {
    const googleProfile = {
      email: "google.user@example.com",
      name: "Google User",
      picture: "https://example.com/google-picture.jpg",
      authoritative: true,
    };

    const userRow = (overrides: Partial<User> = {}): User => ({
      id: "user-1",
      name: "Existing User",
      email: googleProfile.email,
      password: null,
      picture: "",
      email_confirmed: true,
      email_confirmed_once: true,
      created_at: new Date(),
      updated_at: new Date(),
      ...overrides,
    });

    it("should create a confirmed user from the verified profile when the e-mail is new", async () => {
      const created = userRow({ id: "new-user", name: googleProfile.name });
      mockGoogleTokenService.verifyCode.mockResolvedValue(googleProfile);
      mockUsersRepository.findByEmail.mockResolvedValue(null);
      mockUsersRepository.createUserBySocial.mockResolvedValue(created);

      const result = await service.socialLogin({ code: "google-code" });

      expect(mockGoogleTokenService.verifyCode).toHaveBeenCalledWith(
        "google-code",
      );
      expect(repository.findByEmail).toHaveBeenCalledWith(googleProfile.email);
      expect(repository.createUserBySocial).toHaveBeenCalledWith({
        name: "Google User",
        email: googleProfile.email,
        picture: googleProfile.picture,
      });
      expect(mockFormatDataService.formatUserData).toHaveBeenCalledWith(
        created,
      );
      expect(mockJwtService.sign).toHaveBeenCalledWith(
        {
          id: "new-user",
          name: googleProfile.name,
          email: googleProfile.email,
          typ: "access",
        },
        expect.any(Object),
      );
      expect(result).toEqual({
        tokens: expect.any(Object),
        user: mockUserData,
      });
    });

    it("should cut the name to 40 characters when Google gives a longer one", async () => {
      mockGoogleTokenService.verifyCode.mockResolvedValue({
        ...googleProfile,
        name: `  ${"a".repeat(45)}  `,
      });
      mockUsersRepository.findByEmail.mockResolvedValue(null);
      mockUsersRepository.createUserBySocial.mockResolvedValue(userRow());

      await service.socialLogin({ code: "google-code" });

      expect(repository.createUserBySocial).toHaveBeenCalledWith(
        expect.objectContaining({ name: "a".repeat(40) }),
      );
    });

    it.each([
      ["no name", ""],
      ["a name shorter than 2 characters", " X "],
    ])("should use the part of the e-mail before @ when Google gives %s", async (_label, name) => {
      mockGoogleTokenService.verifyCode.mockResolvedValue({
        ...googleProfile,
        name,
      });
      mockUsersRepository.findByEmail.mockResolvedValue(null);
      mockUsersRepository.createUserBySocial.mockResolvedValue(userRow());

      await service.socialLogin({ code: "google-code" });

      expect(repository.createUserBySocial).toHaveBeenCalledWith(
        expect.objectContaining({ name: "google.user" }),
      );
    });

    it('should use "User" when neither the name nor the e-mail gives 2 characters', async () => {
      mockGoogleTokenService.verifyCode.mockResolvedValue({
        ...googleProfile,
        email: "x@example.com",
        name: "",
      });
      mockUsersRepository.findByEmail.mockResolvedValue(null);
      mockUsersRepository.createUserBySocial.mockResolvedValue(userRow());

      await service.socialLogin({ code: "google-code" });

      expect(repository.createUserBySocial).toHaveBeenCalledWith(
        expect.objectContaining({ name: "User" }),
      );
    });

    it("should sign in to the existing account when its e-mail is confirmed", async () => {
      const existing = userRow({ id: "existing-user" });
      mockGoogleTokenService.verifyCode.mockResolvedValue(googleProfile);
      mockUsersRepository.findByEmail.mockResolvedValue(existing);

      await service.socialLogin({ code: "google-code" });

      expect(repository.createUserBySocial).not.toHaveBeenCalled();
      expect(repository.replaceUnconfirmedUser).not.toHaveBeenCalled();
      expect(mockFormatDataService.formatUserData).toHaveBeenCalledWith(
        existing,
      );
      expect(mockJwtService.sign).toHaveBeenCalledWith(
        {
          id: "existing-user",
          name: existing.name,
          email: existing.email,
          typ: "access",
        },
        expect.any(Object),
      );
    });

    it("should replace the existing account in one step when its e-mail was never confirmed", async () => {
      const unconfirmed = userRow({
        id: "old-user",
        email_confirmed: false,
        email_confirmed_once: false,
      });
      const created = userRow({ id: "new-user", name: googleProfile.name });
      mockGoogleTokenService.verifyCode.mockResolvedValue(googleProfile);
      mockUsersRepository.findByEmail.mockResolvedValue(unconfirmed);
      mockUsersRepository.replaceUnconfirmedUser.mockResolvedValue(created);

      await service.socialLogin({ code: "google-code" });

      expect(repository.replaceUnconfirmedUser).toHaveBeenCalledWith(
        "old-user",
        {
          name: googleProfile.name,
          email: googleProfile.email,
          picture: googleProfile.picture,
        },
      );
      expect(repository.createUserBySocial).not.toHaveBeenCalled();
      expect(mockFormatDataService.formatUserData).toHaveBeenCalledWith(
        created,
      );
    });

    it("should throw UnauthorizedException when the never confirmed account was not replaced", async () => {
      mockGoogleTokenService.verifyCode.mockResolvedValue(googleProfile);
      mockUsersRepository.findByEmail.mockResolvedValue(
        userRow({
          id: "old-user",
          email_confirmed: false,
          email_confirmed_once: false,
        }),
      );
      mockUsersRepository.replaceUnconfirmedUser.mockResolvedValue(null);

      await expect(
        service.socialLogin({ code: "google-code" }),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockJwtService.sign).not.toHaveBeenCalled();
    });

    it("should throw ConflictException and change nothing when the account waits for the confirmation of a new e-mail", async () => {
      mockGoogleTokenService.verifyCode.mockResolvedValue(googleProfile);
      mockUsersRepository.findByEmail.mockResolvedValue(
        userRow({
          id: "existing-user",
          email_confirmed: false,
          email_confirmed_once: true,
        }),
      );

      const call = service.socialLogin({ code: "google-code" });

      await expect(call).rejects.toThrow(ConflictException);
      await expect(call).rejects.toThrow("auth.confirmNewEmailFirst");
      expect(repository.replaceUnconfirmedUser).not.toHaveBeenCalled();
      expect(repository.createUserBySocial).not.toHaveBeenCalled();
      expect(mockJwtService.sign).not.toHaveBeenCalled();
    });

    it.each([
      ["confirmed", true],
      ["not confirmed", false],
    ])("should throw ConflictException and change nothing when the account with a password is %s and Google does not manage the address", async (_label, emailConfirmed) => {
      mockGoogleTokenService.verifyCode.mockResolvedValue({
        ...googleProfile,
        authoritative: false,
      });
      mockUsersRepository.findByEmail.mockResolvedValue(
        userRow({
          id: "existing-user",
          password: "password-hash",
          email_confirmed: emailConfirmed,
        }),
      );

      const call = service.socialLogin({ code: "google-code" });

      await expect(call).rejects.toThrow(ConflictException);
      await expect(call).rejects.toThrow("auth.googleSignInUsePassword");
      expect(repository.replaceUnconfirmedUser).not.toHaveBeenCalled();
      expect(repository.createUserBySocial).not.toHaveBeenCalled();
      expect(mockJwtService.sign).not.toHaveBeenCalled();
    });

    it("should sign in to the confirmed account without a password when Google does not manage the address", async () => {
      const existing = userRow({ id: "google-user", password: null });
      mockGoogleTokenService.verifyCode.mockResolvedValue({
        ...googleProfile,
        authoritative: false,
      });
      mockUsersRepository.findByEmail.mockResolvedValue(existing);

      await service.socialLogin({ code: "google-code" });

      expect(repository.replaceUnconfirmedUser).not.toHaveBeenCalled();
      expect(repository.createUserBySocial).not.toHaveBeenCalled();
      expect(mockFormatDataService.formatUserData).toHaveBeenCalledWith(
        existing,
      );
      expect(mockJwtService.sign).toHaveBeenCalledWith(
        {
          id: "google-user",
          name: existing.name,
          email: existing.email,
          typ: "access",
        },
        expect.any(Object),
      );
    });

    it("should throw ConflictException and replace nothing when the account without a password was never confirmed and Google does not manage the address", async () => {
      mockGoogleTokenService.verifyCode.mockResolvedValue({
        ...googleProfile,
        authoritative: false,
      });
      mockUsersRepository.findByEmail.mockResolvedValue(
        userRow({
          id: "existing-user",
          password: null,
          email_confirmed: false,
          email_confirmed_once: false,
        }),
      );

      await expect(
        service.socialLogin({ code: "google-code" }),
      ).rejects.toThrow(ConflictException);
      expect(repository.replaceUnconfirmedUser).not.toHaveBeenCalled();
      expect(repository.createUserBySocial).not.toHaveBeenCalled();
    });

    it("should create a new account when the e-mail is new and Google does not manage the address", async () => {
      const created = userRow({ id: "new-user", name: googleProfile.name });
      mockGoogleTokenService.verifyCode.mockResolvedValue({
        ...googleProfile,
        authoritative: false,
      });
      mockUsersRepository.findByEmail.mockResolvedValue(null);
      mockUsersRepository.createUserBySocial.mockResolvedValue(created);

      await service.socialLogin({ code: "google-code" });

      expect(repository.createUserBySocial).toHaveBeenCalledWith({
        name: googleProfile.name,
        email: googleProfile.email,
        picture: googleProfile.picture,
      });
      expect(mockFormatDataService.formatUserData).toHaveBeenCalledWith(
        created,
      );
    });

    it.each([
      ["UnauthorizedException", new UnauthorizedException()],
      ["ServiceUnavailableException", new ServiceUnavailableException()],
    ])("should pass the %s through without a user lookup when the verifier throws it", async (_label, error) => {
      mockGoogleTokenService.verifyCode.mockRejectedValue(error);

      await expect(service.socialLogin({ code: "google-code" })).rejects.toBe(
        error,
      );
      expect(repository.findByEmail).not.toHaveBeenCalled();
      expect(repository.createUserBySocial).not.toHaveBeenCalled();
    });
  });

  describe("forgotPassword", () => {
    it("should send password reset email successfully", async () => {
      const email = "test@example.com";

      mockUsersRepository.findByEmail.mockResolvedValue(mockUser);
      mockUsersRepository.findValidTokenByUserId.mockResolvedValue(null);

      const result = await service.forgotPassword(email);

      expect(repository.findByEmail).toHaveBeenCalledWith(email);
      expect(repository.createUserToken).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });

    it("should throw NotFoundException if user not found", async () => {
      const email = "nonexistent@example.com";
      mockUsersRepository.findByEmail.mockResolvedValue(null);

      await expect(service.forgotPassword(email)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe("resetPassword", () => {
    it("should reset password successfully", async () => {
      const token = "valid_token";
      const newPassword = "newPassword123";
      const mockResetToken = { user_id: "1", token: "valid_token" };

      mockUsersRepository.findValidToken.mockResolvedValue(mockResetToken);

      const result = await service.resetPassword(token, newPassword);

      expect(repository.findValidToken).toHaveBeenCalledWith(
        token,
        "reset_password",
      );
      expect(repository.updateUserPassword).toHaveBeenCalledWith(
        "1",
        newPassword,
      );
      expect(repository.markTokenAsUsed).toHaveBeenCalledWith(token);
      expect(result.success).toBe(true);
    });

    it("should throw NotFoundException if token is invalid", async () => {
      mockUsersRepository.findValidToken.mockResolvedValue(null);

      await expect(service.resetPassword("invalid", "pass")).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});

describe("AuthService tokens", () => {
  const jwtService = new JwtService({ secret: "secret" });
  const findById = jest.fn();
  let service: AuthService;

  const row = {
    ...mockUser,
    id: "0b0e4c0e-6a0f-4b53-9d5e-0e0a4a8d1c11",
    name: "Current Name",
  };
  const claims = { id: row.id, name: "Old Name", email: row.email };

  beforeEach(() => {
    findById.mockReset();
    service = new AuthService(
      { findById } as unknown as UsersRepository,
      jwtService,
      mockConfigService as unknown as ConfigService,
      mockEmailService as unknown as EmailService,
      mockFormatDataService as unknown as FormatDataService,
      mockTokenService as unknown as TokenService,
      mockGoogleTokenService as unknown as GoogleTokenService,
      { t: jest.fn((key: string) => key) } as unknown as I18nService,
    );
  });

  describe("generateTokens", () => {
    it('should sign the access token with typ "access" and the refresh token with typ "refresh"', async () => {
      const tokens = await service.generateTokens(claims);

      expect(jwtService.decode(tokens.access_token)).toEqual(
        expect.objectContaining({ ...claims, typ: "access" }),
      );
      expect(jwtService.decode(tokens.refresh_token)).toEqual(
        expect.objectContaining({ ...claims, typ: "refresh" }),
      );
    });
  });

  describe("refreshAccessToken", () => {
    it('should return an access token with typ "access" and the current name of the user', async () => {
      findById.mockResolvedValue(row);
      const refreshToken = jwtService.sign({ ...claims, typ: "refresh" });

      const { access_token } = await service.refreshAccessToken(refreshToken);

      expect(findById).toHaveBeenCalledWith(row.id);
      expect(jwtService.decode(access_token)).toEqual(
        expect.objectContaining({
          id: row.id,
          name: "Current Name",
          email: row.email,
          typ: "access",
        }),
      );
    });

    it("should accept a token without a type", async () => {
      findById.mockResolvedValue(row);
      const untyped = jwtService.sign(claims);

      const { access_token } = await service.refreshAccessToken(untyped);

      expect(jwtService.decode(access_token)).toEqual(
        expect.objectContaining({ id: row.id, typ: "access" }),
      );
    });

    it('should throw 401 for a token with typ "access"', async () => {
      findById.mockResolvedValue(row);
      const accessToken = jwtService.sign({ ...claims, typ: "access" });

      await expect(service.refreshAccessToken(accessToken)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(findById).not.toHaveBeenCalled();
    });

    it("should throw 401 for a token with an unknown type", async () => {
      findById.mockResolvedValue(row);
      const other = jwtService.sign({ ...claims, typ: "other" });

      await expect(service.refreshAccessToken(other)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(findById).not.toHaveBeenCalled();
    });

    it("should throw 401 when no user has the id of the token", async () => {
      findById.mockResolvedValue(null);
      const refreshToken = jwtService.sign({ ...claims, typ: "refresh" });

      await expect(service.refreshAccessToken(refreshToken)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
