import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { eq, ilike } from "drizzle-orm";
import { NodePgDatabase } from "drizzle-orm/node-postgres";
import { I18nContext, I18nService } from "nestjs-i18n";

import { User, users } from "@/auth/schema";
import { DATABASE_CONNECTION } from "@/database/database.connection";

import { UpdateProfileDto } from "./dto";

@Injectable()
class ProfileRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly database: NodePgDatabase,
    private readonly i18n: I18nService,
  ) {}

  private logger = new Logger("ProfileRepository");

  /**
   * A value-free detail of a failed query: the database error code when there
   * is one, else the error name. The message of a failed query holds its
   * parameters, so the logs of queries that take user data use this detail.
   */
  private errorDetail(error: unknown): string {
    const failed = error as {
      code?: unknown;
      name?: unknown;
      cause?: { code?: unknown };
    };
    const code = failed?.cause?.code ?? failed?.code;
    if (typeof code === "string" && code.length > 0) {
      return `code ${code}`;
    }
    return typeof failed?.name === "string" ? failed.name : "unknown error";
  }

  async getProfile(userId: string): Promise<User> {
    try {
      const profile = await this.database
        .select()
        .from(users)
        .where(eq(users.id, userId));

      return profile[0] || null;
    } catch (error) {
      this.logger.error(`Failed to get profile ${userId}`, error.stack);
      throw new InternalServerErrorException();
    }
  }

  async updateProfile(
    userId: string,
    updateProfileDto: Partial<
      Pick<UpdateProfileDto, "name" | "email" | "newPassword">
    > & { email_confirmed?: boolean },
  ): Promise<User> {
    const { name, email, newPassword, email_confirmed } = updateProfileDto;

    let hashedPassword: string | undefined;
    if (newPassword) {
      const salt = await bcrypt.genSalt();
      hashedPassword = await bcrypt.hash(newPassword, salt);
    }

    try {
      const [updatedProfile] = await this.database
        .update(users)
        .set({
          ...(name && { name }),
          ...(email && { email }),
          ...(newPassword && { password: hashedPassword }),
          ...(email_confirmed !== undefined && { email_confirmed }),
        })
        .where(eq(users.id, userId))
        .returning();

      if (!updatedProfile) {
        throw new Error(
          this.i18n.t("auth.profileNotFound", {
            lang: I18nContext.current().lang,
          }),
        );
      }

      return updatedProfile;
    } catch (error) {
      this.logger.error(
        `Failed to update profile ${userId}. Fields: ${Object.keys(updateProfileDto).join(", ")}`,
        this.errorDetail(error),
      );
      throw new InternalServerErrorException();
    }
  }

  async deleteProfile(userId: string): Promise<User> {
    try {
      const [deletedProfile] = await this.database
        .delete(users)
        .where(eq(users.id, userId))
        .returning();

      return deletedProfile;
    } catch (error) {
      this.logger.error(`Failed to delete profile ${userId}`, error.stack);
      throw new InternalServerErrorException();
    }
  }

  async searchUsers(query: string): Promise<User[]> {
    try {
      const foundUsers = await this.database
        .select()
        .from(users)
        .where(ilike(users.name, `%${query}%`));

      return foundUsers;
    } catch (error) {
      this.logger.error("Failed to search users", this.errorDetail(error));
      throw new InternalServerErrorException();
    }
  }
}

export default ProfileRepository;
