import { ApiProperty } from "@nestjs/swagger";
import { IsOptional } from "class-validator";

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
}
