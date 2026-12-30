import { BadRequestException, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test, TestingModule } from "@nestjs/testing";
import * as bcrypt from "bcrypt";
import { I18nService } from "nestjs-i18n";

import { User } from "@/auth/schema";
import UsersRepository from "@/auth/user.repository";
import EmailService from "@/common/services/email.service";
import FormatDataService from "@/common/services/format-data.service";
import { TokenService } from "@/common/services/token.service";
import { UpdateProfileDto } from "@/profile/dto";
import ProfileRepository from "@/profile/profile.repository";
import ProfileService from "@/profile/profile.service";
import { UserData } from "@/types";

jest.mock("nestjs-i18n", () => ({
  I18nContext: {
    current: jest.fn().mockReturnValue({ lang: "en" }),
  },
  I18nService: jest.fn().mockImplementation(() => ({
    t: jest.fn((key: string) => key),
  })),
  I18n: () => jest.fn(),
}));

const CURRENT_PASSWORD = "CurrentPass123";
const NEW_PASSWORD = "NewPass456!";
const currentPasswordHash = bcrypt.hashSync(CURRENT_PASSWORD, 4);

// Mock data
const mockUser: User = {
  id: "1",
  name: "Test User",
  email: "test@example.com",
  password: currentPasswordHash,
  email_confirmed: true,
  email_confirmed_once: true,
  picture: "https://example.com/avatar.jpg",
  created_at: new Date("2023-12-01T10:00:00Z"),
  updated_at: new Date("2023-12-01T10:00:00Z"),
};

const mockUserData: UserData = {
  id: "1",
  name: "Test User",
  email: "test@example.com",
  email_confirmed: true,
  picture: "https://example.com/avatar.jpg",
  is_left_review: false,
};

// Mock repository
const mockProfileRepository = {
  getProfile: jest.fn(),
  updateProfile: jest.fn(),
  deleteProfile: jest.fn(),
};

// Mock format data service
const mockFormatDataService = {
  formatUserData: jest.fn(),
};

// Mock users repository
const mockUsersRepository = {
  findByEmail: jest.fn(),
  findById: jest.fn(),
  createUserToken: jest.fn(),
};

// Mock email service
const mockEmailService = {
  sendForgotPasswordEmail: jest.fn(),
  sendConfirmEmail: jest.fn(),
};

// Mock token service
const mockTokenService = {
  generateToken: jest.fn().mockReturnValue({
    token: "token",
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  }),
  cleanupExpiredTokens: jest.fn(),
};

// Mock config service
const mockConfigService = {
  get: jest.fn((key: string) => {
    if (key === "CLIENT_APP_BASE_URL") return "http://localhost:3000";
    return null;
  }),
};

describe("ProfileService", () => {
  let service: ProfileService;
  let repository: ProfileRepository;
  let formatDataService: FormatDataService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProfileService,
        {
          provide: ProfileRepository,
          useValue: mockProfileRepository,
        },
        {
          provide: FormatDataService,
          useValue: mockFormatDataService,
        },
        {
          provide: UsersRepository,
          useValue: mockUsersRepository,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
        {
          provide: TokenService,
          useValue: mockTokenService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: I18nService,
          useValue: {
            t: jest.fn((key: string) => key),
          },
        },
      ],
    }).compile();

    service = module.get<ProfileService>(ProfileService);
    repository = module.get<ProfileRepository>(ProfileRepository);
    formatDataService = module.get<FormatDataService>(FormatDataService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("getProfile", () => {
    it("should return formatted user data", async () => {
      const userId = "1";

      mockProfileRepository.getProfile.mockResolvedValue(mockUser);
      mockFormatDataService.formatUserData.mockResolvedValue(mockUserData);

      const result = await service.getProfile(userId);

      expect(repository.getProfile).toHaveBeenCalledWith(userId);
      expect(formatDataService.formatUserData).toHaveBeenCalledWith(mockUser);
      expect(result).toEqual(mockUserData);
    });

    it("should handle profile not found", async () => {
      const userId = "999";

      mockProfileRepository.getProfile.mockRejectedValue(
        new Error("Profile not found"),
      );

      await expect(service.getProfile(userId)).rejects.toThrow(
        "Profile not found",
      );
    });
  });

  describe("updateProfile", () => {
    it("should update and return formatted user data", async () => {
      const userId = "1";
      const updateDto: UpdateProfileDto = {
        name: "Updated Name",
        email: "test@example.com",
      };
      const updatedUser = { ...mockUser, name: updateDto.name };
      const updatedUserData = { ...mockUserData, name: updateDto.name };

      mockProfileRepository.getProfile.mockResolvedValue(mockUser);
      mockProfileRepository.updateProfile.mockResolvedValue(updatedUser);
      mockFormatDataService.formatUserData.mockResolvedValue(updatedUserData);

      const result = await service.updateProfile(userId, updateDto);

      expect(repository.updateProfile).toHaveBeenCalledWith(userId, {
        name: "Updated Name",
      });
      expect(formatDataService.formatUserData).toHaveBeenCalledWith(
        updatedUser,
      );
      expect(result).toEqual(updatedUserData);
    });

    describe("current password", () => {
      const userId = "1";

      beforeEach(() => {
        mockProfileRepository.getProfile.mockResolvedValue(mockUser);
        mockProfileRepository.updateProfile.mockResolvedValue(mockUser);
        mockFormatDataService.formatUserData.mockResolvedValue(mockUserData);
      });

      it("should change the password when the current password is right", async () => {
        await service.updateProfile(userId, {
          name: mockUser.name,
          email: mockUser.email,
          newPassword: NEW_PASSWORD,
          currentPassword: CURRENT_PASSWORD,
        });

        expect(repository.updateProfile).toHaveBeenCalledWith(userId, {
          name: mockUser.name,
          newPassword: NEW_PASSWORD,
        });
      });

      it("should throw 400 when newPassword comes without currentPassword", async () => {
        const call = service.updateProfile(userId, {
          name: mockUser.name,
          email: mockUser.email,
          newPassword: NEW_PASSWORD,
        });

        await expect(call).rejects.toThrow(BadRequestException);
        await expect(call).rejects.toThrow("auth.currentPasswordRequired");
        expect(repository.updateProfile).not.toHaveBeenCalled();
      });

      it("should throw 401 when the current password is wrong", async () => {
        const call = service.updateProfile(userId, {
          name: mockUser.name,
          email: mockUser.email,
          newPassword: NEW_PASSWORD,
          currentPassword: "WrongPass123",
        });

        await expect(call).rejects.toThrow(UnauthorizedException);
        await expect(call).rejects.toThrow("auth.currentPasswordWrong");
        expect(repository.updateProfile).not.toHaveBeenCalled();
      });

      it("should throw 400 when the e-mail changes without currentPassword", async () => {
        const call = service.updateProfile(userId, {
          name: mockUser.name,
          email: "new@example.com",
        });

        await expect(call).rejects.toThrow(BadRequestException);
        await expect(call).rejects.toThrow("auth.currentPasswordRequired");
        expect(repository.updateProfile).not.toHaveBeenCalled();
        expect(mockEmailService.sendConfirmEmail).not.toHaveBeenCalled();
      });

      it("should throw 401 when the e-mail changes with a wrong current password", async () => {
        const call = service.updateProfile(userId, {
          name: mockUser.name,
          email: "new@example.com",
          currentPassword: "WrongPass123",
        });

        await expect(call).rejects.toThrow(UnauthorizedException);
        expect(repository.updateProfile).not.toHaveBeenCalled();
      });

      it("should change the e-mail and reset email_confirmed when the current password is right", async () => {
        await service.updateProfile(userId, {
          name: mockUser.name,
          email: "new@example.com",
          currentPassword: CURRENT_PASSWORD,
        });

        expect(repository.updateProfile).toHaveBeenCalledWith(userId, {
          name: mockUser.name,
          email: "new@example.com",
          email_confirmed: false,
        });
        expect(mockEmailService.sendConfirmEmail).toHaveBeenCalled();
      });

      it("should not ask for the current password when the e-mail differs only in case and spaces", async () => {
        await service.updateProfile(userId, {
          name: "New Name",
          email: "  TEST@Example.com ",
        });

        expect(repository.updateProfile).toHaveBeenCalledWith(userId, {
          name: "New Name",
        });
        expect(mockEmailService.sendConfirmEmail).not.toHaveBeenCalled();
      });

      it("should change the name without the current password", async () => {
        await service.updateProfile(userId, {
          name: "New Name",
          email: mockUser.email,
        });

        expect(repository.updateProfile).toHaveBeenCalledWith(userId, {
          name: "New Name",
        });
      });

      describe("an account without a password", () => {
        beforeEach(() => {
          mockProfileRepository.getProfile.mockResolvedValue({
            ...mockUser,
            password: null,
          });
        });

        it("should throw 400 with the reset hint when the password changes", async () => {
          const call = service.updateProfile(userId, {
            name: mockUser.name,
            email: mockUser.email,
            newPassword: NEW_PASSWORD,
            currentPassword: CURRENT_PASSWORD,
          });

          await expect(call).rejects.toThrow(BadRequestException);
          await expect(call).rejects.toThrow("auth.setPasswordWithReset");
          expect(repository.updateProfile).not.toHaveBeenCalled();
        });

        it("should throw 400 with the reset hint when the e-mail changes without currentPassword", async () => {
          const call = service.updateProfile(userId, {
            name: mockUser.name,
            email: "new@example.com",
          });

          await expect(call).rejects.toThrow("auth.setPasswordWithReset");
          expect(repository.updateProfile).not.toHaveBeenCalled();
        });

        it("should change the name", async () => {
          await service.updateProfile(userId, {
            name: "New Name",
            email: mockUser.email,
          });

          expect(repository.updateProfile).toHaveBeenCalledWith(userId, {
            name: "New Name",
          });
        });
      });
    });

    it("should handle profile not found during update", async () => {
      const userId = "999";
      const updateDto: UpdateProfileDto = {
        name: "Updated Name",
        email: "test@example.com",
      };

      mockProfileRepository.getProfile.mockRejectedValue(
        new Error("Profile not found"),
      );

      await expect(service.updateProfile(userId, updateDto)).rejects.toThrow(
        "Profile not found",
      );
    });
  });

  describe("deleteProfile", () => {
    it("should delete profile", async () => {
      const userId = "1";

      mockProfileRepository.deleteProfile.mockResolvedValue(undefined);

      await service.deleteProfile(userId);

      expect(repository.deleteProfile).toHaveBeenCalledWith(userId);
    });

    it("should handle profile not found during deletion", async () => {
      const userId = "999";

      mockProfileRepository.deleteProfile.mockRejectedValue(
        new Error("Profile not found"),
      );

      await expect(service.deleteProfile(userId)).rejects.toThrow(
        "Profile not found",
      );
    });
  });
});
