import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { and, eq, gt, lt } from "drizzle-orm";
import { NodePgDatabase } from "drizzle-orm/node-postgres";
import { I18nContext, I18nService } from "nestjs-i18n";

import { DATABASE_CONNECTION } from "@/database/database.connection";

import { AuthCredentialsDto } from "./dto/auth-credentials.dto";
import { User, UserToken, users, userTokens } from "./schema";

type SocialUser = {
  name: string;
  email: string;
  picture: string | null;
};

type Executor = Pick<NodePgDatabase, "delete" | "insert">;

function socialUserValues({ name, email, picture }: SocialUser) {
  return {
    name,
    email,
    picture: picture ?? "",
    email_confirmed: true,
    email_confirmed_once: true,
  };
}

@Injectable()
class UsersRepository {
  private readonly logger = new Logger(UsersRepository.name);

  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly database: NodePgDatabase,
    private readonly i18n: I18nService,
  ) {}

  async createUserByCredentials(
    authCredentialsDto: AuthCredentialsDto,
  ): Promise<User> {
    const { name, password, email } = authCredentialsDto;

    const salt = await bcrypt.genSalt();
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = {
      name,
      password: hashedPassword,
      email,
      picture: "",
    };
    try {
      return (await this.database.insert(users).values(user).returning())[0];
    } catch (error) {
      console.error("Database error during user creation:", error);
      throw new InternalServerErrorException(
        this.i18n.t("auth.createUserFailed", {
          lang: I18nContext.current().lang,
        }),
      );
    }
  }

  async createUserBySocial(socialUser: SocialUser): Promise<User> {
    try {
      return (
        await this.database
          .insert(users)
          .values(socialUserValues(socialUser))
          .returning()
      )[0];
    } catch (error) {
      console.error("Database error during user creation:", error);
      throw new InternalServerErrorException(
        this.i18n.t("auth.createUserFailed", {
          lang: I18nContext.current().lang,
        }),
      );
    }
  }

  async confirmUserEmail(userId: string): Promise<User> {
    try {
      return (
        await this.database
          .update(users)
          .set({ email_confirmed: true, email_confirmed_once: true })
          .where(eq(users.id, userId))
          .returning()
      )[0];
    } catch (error) {
      console.error("Database error during email confirmation:", error);
      throw new InternalServerErrorException(
        this.i18n.t("auth.confirmEmailFailed", {
          lang: I18nContext.current().lang,
        }),
      );
    }
  }

  /**
   * Deletes the user only while its e-mail is not confirmed and was never
   * confirmed. Returns the deleted row, or `undefined` when no row matched.
   */
  async deleteUserById(
    userId: string,
    executor: Executor = this.database,
  ): Promise<User | undefined> {
    const [deletedUser] = await executor
      .delete(users)
      .where(
        and(
          eq(users.id, userId),
          eq(users.email_confirmed, false),
          eq(users.email_confirmed_once, false),
        ),
      )
      .returning();
    return deletedUser;
  }

  /**
   * In one transaction: deletes the never confirmed user `userId` and
   * creates the social user. Returns `null` and changes nothing when the
   * user's e-mail is or was confirmed, or the user is gone.
   */
  async replaceUnconfirmedUser(
    userId: string,
    socialUser: SocialUser,
  ): Promise<User | null> {
    try {
      return await this.database.transaction(async tx => {
        const deleted = await this.deleteUserById(userId, tx);
        if (!deleted) {
          return null;
        }
        const [created] = await tx
          .insert(users)
          .values(socialUserValues(socialUser))
          .returning();
        return created;
      });
    } catch (error) {
      this.logger.error("Failed to replace the user", error.stack);
      throw new InternalServerErrorException(
        this.i18n.t("auth.createUserFailed", {
          lang: I18nContext.current().lang,
        }),
      );
    }
  }

  async findById(id: string) {
    const usersData = await this.database
      .select()
      .from(users)
      .where(eq(users.id, id));
    return usersData[0] || null;
  }

  async findByEmail(email: string) {
    const usersData = await this.database
      .select()
      .from(users)
      .where(eq(users.email, email));
    return usersData[0] || null;
  }

  async updateUserPassword(userId: string, newPassword: string): Promise<User> {
    const salt = await bcrypt.genSalt();
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    try {
      return (
        await this.database
          .update(users)
          .set({ password: hashedPassword })
          .where(eq(users.id, userId))
          .returning()
      )[0];
    } catch (error) {
      console.error("Database error during password update:", error);
      throw new InternalServerErrorException(
        this.i18n.t("auth.updatePasswordFailed", {
          lang: I18nContext.current().lang,
        }),
      );
    }
  }

  async deleteExpiredTokens(): Promise<void> {
    const now = new Date();
    await this.database
      .delete(userTokens)
      .where(lt(userTokens.expires_at, now));
  }

  async createUserToken(
    userId: string,
    token: string,
    type: "email_confirmation" | "reset_password",
    expiresAt: Date,
  ): Promise<UserToken> {
    try {
      return (
        await this.database
          .insert(userTokens)
          .values({
            user_id: userId,
            token,
            type,
            expires_at: expiresAt,
          })
          .returning()
      )[0];
    } catch (error) {
      console.error("Database error during user token creation:", error);
      throw new InternalServerErrorException(
        this.i18n.t("auth.createUserTokenFailed", {
          lang: I18nContext.current().lang,
        }),
      );
    }
  }

  private async findValidTokenByField(
    field: "user_id" | "token",
    value: string,
    type: "email_confirmation" | "reset_password",
  ): Promise<UserToken | null> {
    const now = new Date();
    const fieldCondition =
      field === "user_id"
        ? eq(userTokens.user_id, value)
        : eq(userTokens.token, value);

    const tokens = await this.database
      .select()
      .from(userTokens)
      .where(
        and(
          fieldCondition,
          eq(userTokens.type, type),
          eq(userTokens.used, "false"),
          gt(userTokens.expires_at, now),
        ),
      );
    return tokens[0] || null;
  }

  async findValidTokenByUserId(
    userId: string,
    type: "email_confirmation" | "reset_password",
  ): Promise<UserToken | null> {
    return await this.findValidTokenByField("user_id", userId, type);
  }

  async findValidToken(
    token: string,
    type: "email_confirmation" | "reset_password",
  ): Promise<UserToken | null> {
    return await this.findValidTokenByField("token", token, type);
  }

  async markTokenAsUsed(token: string): Promise<void> {
    await this.database
      .update(userTokens)
      .set({ used: "true" })
      .where(eq(userTokens.token, token));
  }
}

export default UsersRepository;
