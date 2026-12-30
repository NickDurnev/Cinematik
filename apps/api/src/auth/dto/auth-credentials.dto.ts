import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";

import {
  IsEmail,
  IsName,
  IsPassword,
} from "@/common/decorators/dto.decorators";

export class AuthCredentialsDto {
  @IsName()
  name: string;

  @IsPassword()
  password: string;

  @IsEmail()
  email: string;
}

export class AuthSocialDto {
  @ApiProperty({
    description:
      "The one-time authorization code that the Google sign-in popup returns " +
      "(Google Identity Services code model)",
    example: "4/0AVMBsJh...",
    maxLength: 2048,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  code: string;
}

export class AuthSignInDto {
  @IsEmail()
  email: string;

  @IsPassword()
  password: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  email: string;
}

export class ResetPasswordDto {
  token: string;

  @IsPassword()
  newPassword: string;
}

export class ConfirmEmailDto {
  token: string;
}
