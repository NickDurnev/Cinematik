import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

import {
  IsEmail,
  IsName,
  IsPassword,
} from "@/common/decorators/dto.decorators";

export class UpdateProfileDto {
  @IsName()
  name: string;

  @IsEmail()
  email: string;

  @IsPassword()
  @ApiProperty({ required: false })
  @IsOptional()
  newPassword?: string;

  @ApiProperty({
    required: false,
    description:
      "The current password of the account. Required when newPassword is sent or when email differs from the stored e-mail (case and outer spaces ignored).",
    maxLength: 32,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  currentPassword?: string;
}
