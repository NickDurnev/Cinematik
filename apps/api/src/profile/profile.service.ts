import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as bcrypt from "bcrypt";
import { I18nContext, I18nService } from "nestjs-i18n";

import { User } from "@/auth/schema";
import UsersRepository from "@/auth/user.repository";
import EmailService from "@/common/services/email.service";
import FormatDataService from "@/common/services/format-data.service";
import { TokenService } from "@/common/services/token.service";
import { UserData } from "@/types";

import { UpdateProfileDto } from "./dto";
import ProfileRepository from "./profile.repository";

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

@Injectable()
class ProfileService {
  constructor(
    private profileRepository: ProfileRepository,
    private formatDataService: FormatDataService,
    private usersRepository: UsersRepository,
    private emailService: EmailService,
    private tokenService: TokenService,
    private configService: ConfigService,
    private i18n: I18nService,
  ) {}

  async getProfile(userId: string): Promise<UserData> {
    const profile = await this.profileRepository.getProfile(userId);

    const userData = await this.formatDataService.formatUserData(profile);
    return userData;
  }

  async updateProfile(
    id: string,
    updateProfileDto: UpdateProfileDto,
  ): Promise<UserData> {
    const currentProfile = await this.profileRepository.getProfile(id);
    const { name, email, newPassword, currentPassword } = updateProfileDto;

    // An e-mail that matches the stored one, ignoring case and outer spaces,
    // is not a change: the stored e-mail stays as it is.
    const isEmailChanged =
      !!email && normalizeEmail(email) !== normalizeEmail(currentProfile.email);

    if (newPassword || isEmailChanged) {
      await this.checkCurrentPassword(currentProfile, currentPassword);
    }

    const profile = await this.profileRepository.updateProfile(id, {
      name,
      ...(isEmailChanged && { email, email_confirmed: false }),
      ...(newPassword && { newPassword }),
    });

    if (isEmailChanged) {
      // Generate confirmation token
      const { token: confirmationToken, expiresAt } =
        this.tokenService.generateToken(24);

      // Save confirmation token to database
      await this.usersRepository.createUserToken(
        profile.id,
        confirmationToken,
        "email_confirmation",
        expiresAt,
      );

      // Create confirmation link
      const confirmationLink = `${this.configService.get("CLIENT_APP_BASE_URL")}/confirm-email?token=${confirmationToken}`;

      // Send email
      await this.emailService.sendConfirmEmail(
        profile,
        confirmationLink,
        false,
      );
    }

    const userData = await this.formatDataService.formatUserData(profile);
    return userData;
  }

  /**
   * A change of the password or the e-mail needs the current password. An
   * account without a password sets one through the password reset first.
   */
  private async checkCurrentPassword(
    user: User,
    currentPassword: string | undefined,
  ): Promise<void> {
    const { lang } = I18nContext.current();

    if (!user.password) {
      throw new BadRequestException(
        this.i18n.t("auth.setPasswordWithReset", { lang }),
      );
    }

    if (!currentPassword) {
      throw new BadRequestException(
        this.i18n.t("auth.currentPasswordRequired", { lang }),
      );
    }

    if (!(await bcrypt.compare(currentPassword, user.password))) {
      throw new UnauthorizedException(
        this.i18n.t("auth.currentPasswordWrong", { lang }),
      );
    }
  }

  async deleteProfile(id: string): Promise<void> {
    await this.profileRepository.deleteProfile(id);
  }

  async searchUsers(query: string): Promise<UserData[]> {
    const users = await this.profileRepository.searchUsers(query);
    const usersData = await Promise.all(
      users.map(user => this.formatDataService.formatUserData(user)),
    );
    return usersData;
  }
}

export default ProfileService;
