import { UserDataSchema } from "@/auth/auth.docs";

import { UpdateProfileDto } from "./dto";

export const UpdateProfileApiBody = {
  type: UpdateProfileDto,
  description:
    "Profile update data. A new password or a new e-mail needs currentPassword.",
};

export const UpdateProfileBadRequestApiResponse = {
  status: 400,
  description:
    "Invalid body; currentPassword is missing for a new password or a new e-mail; or the account has no password and must set one through the password reset first",
};

export const UpdateProfileUnauthorizedApiResponse = {
  status: 401,
  description: "No valid access token, or currentPassword is not correct",
};

export const GetProfileApiResponse = {
  status: 200,
  description: "Profile retrieved successfully",
  schema: {
    type: "object",
    properties: {
      data: UserDataSchema,
      code: { type: "string" },
      message: { type: "string" },
    },
  },
};

export const UpdateProfileApiResponse = {
  status: 200,
  description: "Profile updated successfully",
  schema: {
    type: "object",
    properties: {
      data: UserDataSchema,
      code: { type: "string" },
      message: { type: "string" },
    },
  },
};
