import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { AppModule } from "@/app.module";
import EmailService from "@/common/services/email.service";
import { GoogleTokenService } from "@/common/services/google-token.service";
import { TMDBService } from "@/common/services/tmdb.service";
import { DATABASE_CONNECTION } from "@/database/database.connection";
import { TransformInterceptor } from "@/transform.interceptor";
import { ResponseInterceptor } from "@/utils/response/response.interceptor";
import ResponseExceptionFilter from "@/utils/response/response-exception.filter";

import {
  FakeEmailService,
  FakeGoogleTokenService,
  FakeTmdbService,
} from "./fakes";

export type TestApp = {
  app: INestApplication;
  email: FakeEmailService;
  tmdb: FakeTmdbService;
  google: FakeGoogleTokenService;
  close(): Promise<void>;
};

/**
 * The full AppModule with Resend, TMDB and the Google token check replaced by fakes, and the same
 * global pipe, interceptors and filter as `src/main.ts`.
 */
export async function createTestApp(): Promise<TestApp> {
  const email = new FakeEmailService();
  const tmdb = new FakeTmdbService();
  const google = new FakeGoogleTokenService();

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(EmailService)
    .useValue(email)
    .overrideProvider(TMDBService)
    .useValue(tmdb)
    .overrideProvider(GoogleTokenService)
    .useValue(google)
    .compile();

  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe());
  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new ResponseExceptionFilter());
  await app.init();

  // The API never ends its pool; end it here so Jest exits when the suite is done.
  const database = app.get<NodePgDatabase & { $client: Pool }>(
    DATABASE_CONNECTION,
  );

  return {
    app,
    email,
    tmdb,
    google,
    close: async () => {
      try {
        await app.close();
      } finally {
        await database.$client.end();
      }
    },
  };
}
