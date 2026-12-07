import { INestApplication } from "@nestjs/common";
import * as request from "supertest";

import { TestApp } from "./app.helper";
import { TestDataFactory } from "./test-data.factory";

export type Credentials = { name: string; email: string; password: string };

export type ConfirmedUser = {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name: string };
  credentials: { email: string; password: string };
};

export class AuthHelper {
  private readonly app: INestApplication;
  private readonly testApp: TestApp | null;

  /**
   * Takes a TestApp. The INestApplication form is temporary: only the old spec files under
   * test/{auth,profile,movies,reviews,pairs} use it. Remove it in Phase 5a, Task 5.
   */
  constructor(testApp: TestApp | INestApplication) {
    if ("email" in testApp && "tmdb" in testApp) {
      this.testApp = testApp;
      this.app = testApp.app;
    } else {
      this.testApp = null;
      this.app = testApp as INestApplication;
    }
  }

  /** POST /auth/signup. The account is not confirmed yet. */
  async signUp(
    userData: Credentials,
  ): Promise<{ accessToken: string; refreshToken: string; user: any }> {
    const response = await request(this.app.getHttpServer())
      .post("/auth/signup")
      .send(userData)
      .expect(201);

    return {
      accessToken: response.body.data.tokens.access_token,
      refreshToken: response.body.data.tokens.refresh_token,
      user: response.body.data.user,
    };
  }

  /** GET /auth/confirm-email?token= */
  async confirmEmail(token: string): Promise<void> {
    await request(this.app.getHttpServer())
      .get("/auth/confirm-email")
      .query({ token })
      .expect(200);
  }

  /** POST /auth/signin. */
  async signIn(
    email: string,
    password: string,
  ): Promise<{ accessToken: string; refreshToken: string; user: any }> {
    const response = await request(this.app.getHttpServer())
      .post("/auth/signin")
      .send({ email, password })
      .expect(201);

    return {
      accessToken: response.body.data.tokens.access_token,
      refreshToken: response.body.data.tokens.refresh_token,
      user: response.body.data.user,
    };
  }

  /**
   * Signs up, confirms the e-mail with the token the fake e-mail service recorded,
   * and signs in.
   */
  async createConfirmedUser(
    overrides?: Partial<Credentials>,
  ): Promise<ConfirmedUser> {
    if (!this.testApp) {
      throw new Error("AuthHelper.createConfirmedUser needs a TestApp");
    }
    const { name, email, password } = new TestDataFactory().createTestUser(
      overrides,
    );

    await this.signUp({ name, email, password });
    await this.confirmEmail(this.testApp.email.lastToken(email, "confirm"));
    const { accessToken, refreshToken, user } = await this.signIn(
      email,
      password,
    );

    return {
      accessToken,
      refreshToken,
      user: { id: user.id, email: user.email, name: user.name },
      credentials: { email, password },
    };
  }
}
