import { z } from "zod";

import {
  allowsPlainConnection,
  isBlankCa,
  SSL_CA_REQUIRED_MESSAGE,
} from "@/database/ssl";

export const configValidationSchema = z
  .object({
    PORT: z.preprocess(
      value => (value === "" ? undefined : value),
      z.coerce.number().default(8080),
    ),
    STAGE: z.string(),
    DB_USER: z.string(),
    DB_PASSWORD: z.string(),
    DB_HOST: z.string(),
    DB_PORT: z.coerce.number(),
    DB_NAME: z.string(),
    DATABASE_SSL_CA: z.string().optional(),
    JWT_SECRET: z.string(),
    RESEND_API_KEY: z.string(),
    CLIENT_APP_BASE_URL: z.string(),
    TMDB_API_KEY: z.string(),
    TMDB_BASE_URL: z.string().optional(),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
  })
  .superRefine((config, ctx) => {
    if (
      isBlankCa(config.DATABASE_SSL_CA) &&
      !allowsPlainConnection({ host: config.DB_HOST, stage: config.STAGE })
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["DATABASE_SSL_CA"],
        message: SSL_CA_REQUIRED_MESSAGE,
      });
    }
  });
