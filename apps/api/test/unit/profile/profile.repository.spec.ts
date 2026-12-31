import { InternalServerErrorException, Logger } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { I18nService } from "nestjs-i18n";

import { DATABASE_CONNECTION } from "@/database/database.connection";
import ProfileRepository from "@/profile/profile.repository";

jest.mock("nestjs-i18n", () => ({
  I18nContext: {
    current: jest.fn().mockReturnValue({ lang: "en" }),
  },
  I18nService: jest.fn().mockImplementation(() => ({
    t: jest.fn((key: string) => key),
  })),
  I18n: () => jest.fn(),
}));

const EMAIL = "alice.new@example.com";
const HASH = "$2b$10$abcdefghijklmnopqrstuuOFAKEHASHFAKEHASHFAKEHASH12";
const NAME = "Alice Liddell";

/** A failed query as drizzle reports it: the message holds the query parameters. */
function failedQuery(params: string[], code?: string): Error {
  const cause = Object.assign(new Error("duplicate key value"), { code });
  return Object.assign(
    new Error(
      `Failed query: update "users" set "name" = $1, "email" = $2, "password" = $3\nparams: ${params.join(",")}`,
    ),
    { name: "DrizzleQueryError", params, cause },
  );
}

const mockDatabase = {
  select: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
};

/** The text of every argument that the logger got, joined. */
function loggedText(spy: jest.SpyInstance): string {
  return spy.mock.calls
    .flat()
    .map(argument =>
      typeof argument === "string" ? argument : JSON.stringify(argument),
    )
    .join("\n");
}

describe("ProfileRepository", () => {
  let repository: ProfileRepository;
  let errorSpy: jest.SpyInstance;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProfileRepository,
        { provide: DATABASE_CONNECTION, useValue: mockDatabase },
        {
          provide: I18nService,
          useValue: { t: jest.fn((key: string) => key) },
        },
      ],
    }).compile();

    repository = module.get<ProfileRepository>(ProfileRepository);
    errorSpy = jest
      .spyOn(Logger.prototype, "error")
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.clearAllMocks();
    errorSpy.mockRestore();
  });

  describe("updateProfile", () => {
    function rejectUpdate(error: Error) {
      const returning = jest.fn().mockRejectedValue(error);
      const where = jest.fn().mockReturnValue({ returning });
      const set = jest.fn().mockReturnValue({ where });
      mockDatabase.update.mockReturnValue({ set });
    }

    it("should log the field names and the database error code without the values when the update fails", async () => {
      rejectUpdate(failedQuery([NAME, EMAIL, HASH], "23505"));

      await expect(
        repository.updateProfile("user-1", {
          name: NAME,
          email: EMAIL,
          newPassword: "NewPassword456",
        }),
      ).rejects.toThrow(InternalServerErrorException);

      const text = loggedText(errorSpy);
      expect(text).toContain("name, email, newPassword");
      expect(text).toContain("23505");
      expect(text).not.toContain(EMAIL);
      expect(text).not.toContain(HASH);
      expect(text).not.toContain(NAME);
      expect(text).not.toContain("NewPassword456");
    });

    it("should log the error name when the failed update has no code", async () => {
      rejectUpdate(failedQuery([NAME, EMAIL, HASH]));

      await expect(
        repository.updateProfile("user-1", { name: NAME, email: EMAIL }),
      ).rejects.toThrow(InternalServerErrorException);

      const text = loggedText(errorSpy);
      expect(text).toContain("DrizzleQueryError");
      expect(text).not.toContain(EMAIL);
      expect(text).not.toContain(HASH);
    });
  });

  describe("searchUsers", () => {
    it("should log the error code without the query text when the search fails", async () => {
      const where = jest
        .fn()
        .mockRejectedValue(failedQuery([`%${NAME}%`], "57014"));
      const from = jest.fn().mockReturnValue({ where });
      mockDatabase.select.mockReturnValue({ from });

      await expect(repository.searchUsers(NAME)).rejects.toThrow(
        InternalServerErrorException,
      );

      const text = loggedText(errorSpy);
      expect(text).toContain("57014");
      expect(text).not.toContain(NAME);
    });
  });
});
