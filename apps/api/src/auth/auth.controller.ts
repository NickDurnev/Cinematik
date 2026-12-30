import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiBody,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import { I18n, I18nContext, I18nService } from "nestjs-i18n";

import { AuthData, ResponseCode, ResponseWrapper, TokensData } from "@/types";
import { buildResponse } from "@/utils/response/response-wrapper";

import {
  ConfirmEmailApiResponse,
  ForgotPasswordApiResponse,
  ForgotPasswordBody,
  RefreshTokenApiBody,
  RefreshTokenApiResponse,
  ResetPasswordApiResponse,
  ResetPasswordBody,
  SignInApiBody,
  SignInApiResponse,
  SignUpApiBody,
  SignUpApiResponse,
  SocialLoginApiBody,
} from "./auth.docs";
import { AuthService } from "./auth.service";
import {
  AuthCredentialsDto,
  AuthSignInDto,
  AuthSocialDto,
  ConfirmEmailDto,
  ForgotPasswordDto,
  ResetPasswordDto,
} from "./dto/auth-credentials.dto";

@ApiTags("Authentication")
@Controller("auth")
export class AuthController {
  constructor(
    private authService: AuthService,
    private readonly i18n: I18nService,
  ) {}

  @Post("/signup")
  @ApiOperation({ summary: "Sign up new user" })
  @ApiBody(SignUpApiBody)
  @ApiResponse(SignUpApiResponse)
  @ApiResponse({ status: 400, description: "Bad request - invalid data" })
  @ApiResponse({ status: 409, description: "Conflict - user already exists" })
  async signUp(
    @Body() authCredentialsDto: AuthCredentialsDto,
  ): Promise<ResponseWrapper<AuthData>> {
    const data = await this.authService.SignUp(authCredentialsDto);
    return buildResponse({
      data,
      code: ResponseCode.OK,
      message: this.i18n.t("auth.signUpSuccessMessage", {
        lang: I18nContext.current().lang,
      }),
    });
  }

  @Post("/signin")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Sign in existing user" })
  @ApiBody(SignInApiBody)
  @ApiResponse(SignInApiResponse)
  @ApiResponse({
    status: 400,
    description: "Bad request - invalid credentials",
  })
  @ApiResponse({
    status: 401,
    description: "Unauthorized - invalid credentials",
  })
  async signIn(
    @Body() authSignInDto: AuthSignInDto,
    @I18n() i18n: I18nService,
  ): Promise<ResponseWrapper<AuthData>> {
    const data = await this.authService.SignIn(authSignInDto, i18n);
    return buildResponse({
      data,
      code: ResponseCode.OK,
      message: i18n.t("auth.signInSuccessMessage"),
    });
  }

  @Post("/social")
  @ApiOperation({
    summary: "Sign in with Google",
    description:
      "Exchanges the authorization code of the Google sign-in popup with Google (client id and " +
      "client secret), verifies the ID token of the exchange against the configured client id " +
      "and requires a verified e-mail. A new e-mail gets a new confirmed account. An account that has a password is used " +
      "only when Google manages the address (a Gmail address or a Google Workspace domain); an " +
      "account created through Google sign-in keeps signing in through Google. A confirmed " +
      "account is signed in, an account that waits for the confirmation of a new e-mail gets " +
      "409, and an account whose e-mail was never confirmed is deleted and replaced when Google " +
      "manages the address.",
  })
  @ApiBody(SocialLoginApiBody)
  @ApiResponse(SignUpApiResponse)
  @ApiResponse({
    status: 400,
    description:
      "Bad request - code is missing, empty or longer than 2048 characters",
  })
  @ApiResponse({
    status: 401,
    description:
      "Unauthorized - Google does not exchange the code, or the ID token of the exchange does " +
      "not verify or has no verified e-mail",
  })
  @ApiResponse({
    status: 409,
    description:
      "Conflict - an account with that e-mail exists, it has a password or was never confirmed, " +
      "and Google does not manage the address (sign in with the password of the account), or " +
      "the account waits for the confirmation of its new e-mail (confirm it first)",
  })
  @ApiResponse({
    status: 503,
    description:
      "Service unavailable - Google sign-in is not configured (client id or client secret)",
  })
  async socialLogin(
    @Body() authSocialDto: AuthSocialDto,
  ): Promise<ResponseWrapper<AuthData>> {
    const data = await this.authService.socialLogin(authSocialDto);
    return buildResponse({
      data,
      code: ResponseCode.OK,
      message: this.i18n.t("auth.socialLoginSuccessMessage", {
        lang: I18nContext.current().lang,
      }),
    });
  }

  @Post("/refresh")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Refresh access token" })
  @ApiBody(RefreshTokenApiBody)
  @ApiResponse(RefreshTokenApiResponse)
  @ApiResponse({
    status: 400,
    description: "Bad request - invalid refresh token",
  })
  @ApiResponse({
    status: 401,
    description: "Unauthorized - invalid or expired refresh token",
  })
  async refresh(
    @Body("refresh_token") refreshToken: string,
  ): Promise<
    ResponseWrapper<Pick<TokensData, "access_token" | "access_token_expires">>
  > {
    const data = await this.authService.refreshAccessToken(refreshToken);
    return buildResponse({
      data,
      code: ResponseCode.OK,
      message: this.i18n.t("auth.accessTokenRefreshed", {
        lang: I18nContext.current().lang,
      }),
    });
  }

  @Post("/forgot-password")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Request password reset email" })
  @ApiBody(ForgotPasswordBody)
  @ApiResponse(ForgotPasswordApiResponse)
  @ApiResponse({ status: 400, description: "Bad request - invalid email" })
  async forgotPassword(
    @Body() forgotPasswordDto: ForgotPasswordDto,
  ): Promise<ResponseWrapper<{ success: boolean; message: string }>> {
    const data = await this.authService.forgotPassword(forgotPasswordDto.email);
    return buildResponse({
      data,
      code: ResponseCode.OK,
      message: data.message,
    });
  }

  @Post("/reset-password")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Reset password using token" })
  @ApiBody(ResetPasswordBody)
  @ApiResponse(ResetPasswordApiResponse)
  @ApiResponse({ status: 400, description: "Bad request - invalid data" })
  @ApiResponse({
    status: 404,
    description: "Not found - invalid or expired token",
  })
  async resetPassword(
    @Body() resetPasswordDto: ResetPasswordDto,
  ): Promise<ResponseWrapper<{ success: boolean; message: string }>> {
    const data = await this.authService.resetPassword(
      resetPasswordDto.token,
      resetPasswordDto.newPassword,
    );
    return buildResponse({
      data,
      code: ResponseCode.OK,
      message: data.message,
    });
  }

  @Get("/confirm-email")
  @ApiOperation({ summary: "Confirm email using token" })
  @ApiQuery({
    name: "token",
    description: "Email confirmation token from email",
  })
  @ApiResponse(ConfirmEmailApiResponse)
  @ApiResponse({ status: 400, description: "Bad request - invalid data" })
  @ApiResponse({
    status: 404,
    description: "Not found - invalid or expired token",
  })
  async confirmEmail(
    @Query() confirmEmailDto: ConfirmEmailDto,
  ): Promise<ResponseWrapper<{ success: boolean; message: string }>> {
    const data = await this.authService.confirmEmail(confirmEmailDto.token);
    return buildResponse({
      data,
      code: ResponseCode.OK,
      message: data.message,
    });
  }
}
