import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString } from "class-validator";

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
      "The Google ID token (the `credential` that Google Identity Services returns)",
    example: "eyJhbGciOiJSUzI1NiIsImtpZCI6...",
  })
  @IsString()
  @IsNotEmpty()
  id_token: string;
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
