# Auth

The API issues its own JWTs. The web app keeps them in cookies and sends the access token as a Bearer header on REST calls; the socket sends the same token in the handshake auth. For Google sign-in the web app sends the one-time authorization code of the Google sign-in popup; the API exchanges it with Google, verifies the ID token of the exchange and issues its own tokens.

API code: `apps/api/src/auth/`. Web code: `apps/web/src/services/user/`, `apps/web/src/utils/cookies.ts`, `apps/web/src/libs/axios.ts`, `apps/web/src/proxy.ts`, `apps/web/src/providers/AuthProvider.tsx`.

## Tokens

| | Access token | Refresh token |
| --- | --- | --- |
| Used for | `Authorization: Bearer` on REST calls; `auth.token` of the socket handshake | `POST /auth/refresh`, to get a new access token |
| Lifetime | 60 min | 7 days |
| Made by | `AuthService` (`apps/api/src/auth/auth.service.ts`) | `AuthService` |
| `typ` claim | `"access"` | `"refresh"` |
| Accepted by | `AuthGuard()` and `OptionalAuthGuard` (REST), the socket handshake | `POST /auth/refresh` only |

Both tokens are signed with `JWT_SECRET` and carry the claims `id`, `name`, `email` and `typ` (`JwtPayload`, `apps/api/src/auth/jwt-payload.interface.ts`). Sign-up, sign-in and Google sign-in make both tokens in `generateTokens`; `POST /auth/refresh` makes a new access token. No other route signs a token. Which `typ` each place accepts (`isTokenOfType`):

| `typ` of the token | REST guard and socket handshake | `POST /auth/refresh` |
| --- | --- | --- |
| `"access"` | Accepted | 401 |
| `"refresh"` | 401 / disconnect | Accepted |
| No `typ` claim | Accepted | Accepted |
| Any other value | 401 / disconnect | 401 |

Sign-up, sign-in and social login return `{ tokens, user }` (`AuthData` in `apps/api/src/types.ts`). `tokens` is `{ access_token, refresh_token, access_token_expires: 3600, refresh_token_expires: 604800 }` (seconds). `user` is `UserData`: `id`, `name`, `email`, `picture`, `email_confirmed` and `is_left_review` (`FormatDataService`, `apps/api/src/common/services/format-data.service.ts`).

## API flows

| Flow | Route | What happens |
| --- | --- | --- |
| Sign-up | `POST /auth/signup` `{ name, email, password }` | Validation (`apps/api/src/common/decorators/dto.decorators.ts`): name 2–40 chars, password 8–32 chars with an upper-case letter, a lower-case letter and a digit or symbol. 409 when the e-mail exists. Creates the user (bcrypt hash, `email_confirmed: false`), stores an `email_confirmation` token in `user_tokens` (32 random bytes, hex, 24 h), sends the e-mail with the link `${CLIENT_APP_BASE_URL}/confirm-email?token=…`, returns tokens and user |
| Confirm e-mail | `GET /auth/confirm-email?token=` | Finds a token of that type that is not used and not expired (404 otherwise), sets `email_confirmed: true` and `email_confirmed_once: true`, marks the token used. The web page is `apps/web/src/app/(auth)/confirm-email/page.tsx` |
| Sign-in | `POST /auth/signin` `{ email, password }` | bcrypt compare (401 on mismatch); 401 when `email_confirmed` is false; returns tokens and user |
| Google sign-in | `POST /auth/social` `{ code }` | 400 when `code` is missing, empty or longer than 2048 characters. 503 when `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` is not set. `GoogleTokenService.verifyCode` (`apps/api/src/common/services/google-token.service.ts`) exchanges the code with Google through `google-auth-library` (`OAuth2Client` with the client id, the client secret and the redirect URI `postmessage` of the popup code flow), then verifies the ID token of the exchange (signature, issuer, expiry, audience = `GOOGLE_CLIENT_ID`) and requires `email_verified: true`. A failed exchange, an exchange without an ID token or a token that does not verify gives 401 and a fixed log line. The access and refresh tokens of the exchange are not used or kept. The verified e-mail then decides the account (see [Google sign-in and existing accounts](#google-sign-in-and-existing-accounts)). Returns tokens and user (status 201) |
| Refresh | `POST /auth/refresh` `{ refresh_token }` | Verifies the token with `JWT_SECRET` and its `typ` ([Tokens](#tokens)), loads the user row by the `id` claim and signs a new access token from that row (current `name` and `email`). 401 for a token that does not verify, a token of the wrong type, or an `id` without a user row |
| Forgot password | `POST /auth/forgot-password` `{ email }` | 404 for an unknown e-mail; 409 when a valid reset token exists; stores a `reset_password` token (1 h), sends the link `${CLIENT_APP_BASE_URL}/reset-password?token=…` |
| Reset password | `POST /auth/reset-password` `{ token, newPassword }` | Valid token (404 otherwise) → new bcrypt hash, token marked used |

### Google sign-in and existing accounts

The API uses only the e-mail, name, picture and `hd` claim of the verified ID token that the code exchange returns, never values from the request body.

Google manages an address when it is a Gmail address (`@gmail.com`, any case) or belongs to a Google Workspace domain (a non-empty `hd` claim). An account that was created through Google sign-in (it has no password) keeps signing in through Google. An account that has a password is opened by Google sign-in only when Google manages the address. A never confirmed account is replaced only when Google manages the address. A new account needs only a verified address.

| An account with the verified e-mail | Result |
| --- | --- |
| Does not exist | A new account: `email_confirmed: true` and `email_confirmed_once: true`, no password, Google's picture. The name is Google's name, trimmed and cut to 40 characters; when that is shorter than 2 characters, the part of the e-mail before `@` (cut to 40), else `User` |
| Exists with a password, Google does not manage the address | 409 with a message that asks the user to sign in with the password of the account. Nothing changes |
| Exists, `email_confirmed: true` | Sign-in to that account. Its name, picture and password stay as they are |
| Exists, `email_confirmed: false`, `email_confirmed_once: true` (a profile e-mail change waits for confirmation) | 409 with a message that asks the user to confirm the new e-mail address first. Nothing changes |
| Exists, `email_confirmed: false`, `email_confirmed_once: false` (the e-mail was never confirmed), Google does not manage the address | 409 as for an account with a password. Nothing changes |
| Exists, `email_confirmed: false`, `email_confirmed_once: false` (the e-mail was never confirmed), Google manages the address | The API deletes that account (its library, reviews and pairs go with it by the foreign keys, and its tokens answer 401) and creates a new account as in the first row. The delete and the insert run in one transaction, and the delete matches the account only while its e-mail is still not confirmed and was never confirmed |

The API checks the rows in this order: first an account with a password and an address that Google does not manage, then the confirmation state of the account.

E-mails go through Resend (`EmailService`, `apps/api/src/common/services/email.service.ts`) with the templates in `apps/api/src/common/templates/`. A profile e-mail change (`PATCH /profile`) also sets `email_confirmed: false` and sends a confirmation e-mail; `email_confirmed_once` stays as it is. Confirming an e-mail (`GET /auth/confirm-email`) sets both `email_confirmed` and `email_confirmed_once` to true.

## Profile changes

`PATCH /profile` `{ name, email, newPassword?, currentPassword? }` (`ProfileService.updateProfile`, `apps/api/src/profile/profile.service.ts`) asks for the current password before it changes the password or the e-mail:

- `currentPassword` is needed when the body has `newPassword`, or when `email` differs from the stored e-mail. The API compares the e-mails without case and outer spaces; an equal e-mail is not a change and the stored e-mail stays as it is. A change of `name` only never needs it.
- When it is needed, the API checks in this order: the account has no password (an account created by Google sign-in) → 400 `auth.setPasswordWithReset`, which tells the user to set a password with "Forgot your password" first; `currentPassword` is missing → 400 `auth.currentPasswordRequired`; bcrypt compare with the stored hash fails → 401 `auth.currentPasswordWrong`. Nothing changes in these cases.
- `currentPassword`, when sent, must be a non-empty string of at most 32 characters (400 otherwise). It is never stored.
- The controller and the repository log only the field names of the body. A failed update logs a fixed text with the field names and the database error code (or the error name), never the values or the query.

## Guards

- `AuthModule` (`apps/api/src/auth/auth.module.ts`) registers Passport with the default strategy `jwt` and a `JwtModule` with `JWT_SECRET`. Other modules import `AuthModule` to use the guard and `JwtService`.
- `AuthGuard()` runs `JwtStrategy` (`apps/api/src/auth/jwt.strategy.ts`): the token comes from `Authorization: Bearer`, is verified with `JWT_SECRET`, and `validate` checks the `typ` claim ([Tokens](#tokens)) and loads the user row by the `id` claim; a refresh token, an unknown `typ`, no `id` or no row: 401. The row becomes `req.user`.
- `@GetUser()` (`apps/api/src/auth/get-user.decorator.ts`) reads `req.user` in a controller.
- `OptionalAuthGuard` (`apps/api/src/auth/optional-auth-guard.ts`) runs the same strategy and sets `req.user` to `null` instead of failing. Only `GET /reviews` uses it.
- The socket gateway checks the token itself at connect time (`jwtService.verifyAsync`, the `typ` claim as for REST, and the user row of the `id` claim), not through Passport. See [socket-contract.md](socket-contract.md#authentication).

## How the web app holds the session

1. **Login.** `LoginForm` and `SignUpForm` (`apps/web/src/app/(auth)/components/`) call the mutations in `apps/web/src/services/user/query-hooks.ts`. On success, `startSession` closes a socket that an earlier session left in the tab (`disconnect()` of the socket service), and `setAuthTokens` writes two cookies with `document.cookie`, `SameSite=Strict`, `path=/`: `accessToken` (60 min) and `refreshToken` (7 days). The user goes into the Zustand `useUserStore` (`apps/web/src/hooks/stores.ts`), kept in `sessionStorage` under `user-storage`.
2. **Requests.** `apiClient` (`apps/web/src/libs/axios.ts`) reads the cookies and sends `Authorization: Bearer <accessToken>` and `X-Accept-Language` from the `NEXT_LOCALE` cookie. `getCookie` (`apps/web/src/utils/cookies.ts`) uses `next/headers` on the server and `document.cookie` in the browser.
3. **Refresh.** On a 401, the response interceptor posts the `refreshToken` cookie to `/auth/refresh`, writes the new `accessToken` cookie and retries the request once. The refresh token goes only to `/auth/refresh`, never on other requests. When there is no `refreshToken` cookie or the refresh fails, the request fails with the original 401 error, so the caller gets an error and not a response. The interceptor clears both cookies and closes the socket of the tab (`disconnect()` of the socket service) only when `/auth/refresh` answers with a 4xx status and the `refreshToken` cookie still holds the token that this call sent; after a sign-in in the meantime, the new cookies and the socket stay. After a network failure, a 5xx answer or an answer without an `access_token`, the cookies stay. A 401 of the retried request is not refreshed again. React Query does not retry a query that failed with a 401 (`retry` in `apps/web/src/libs/query-provider.tsx`); other errors get its default three retries. The status reaches the retry rule through the `cause` of the error that the service rethrows.
4. **Route guard.** `apps/web/src/proxy.ts` (the Next 16 name for middleware) redirects `/app/*` to `/login` unless the `accessToken` cookie is present and not expired, or a `refreshToken` cookie is. It only decodes `exp`; the API verifies the token.
5. **Profile.** `AuthProvider` (`apps/web/src/providers/AuthProvider.tsx`) calls `GET /profile` on every path change, puts the result in `useUserStore`, and sends the user to `/login` from `/app/*` when there is no profile.
6. **Google.** `GoogleLogin` (`apps/web/src/components/landing/GoogleLogin.tsx`), on the login and sign-up pages, loads the Google Identity Services script (`https://accounts.google.com/gsi/client`) and renders the app's own button ("Continue with Google", the common `Button`). The button is disabled until the script is ready. A click opens the Google sign-in popup with `google.accounts.oauth2.initCodeClient` (scope `openid email profile`, `ux_mode: "popup"`) and `requestCode()`. When the user picks a Google account, Google gives the page a one-time authorization code; `useSocialLoginUser` posts it as `{ code }` to `POST /auth/social`, and the button shows its loading state until the answer comes. The API exchanges the code with Google, verifies the ID token of the exchange against `GOOGLE_CLIENT_ID` and requires a verified e-mail ([API flows](#api-flows)). On success the web app stores the answer as in step 1, clears the React Query cache and opens `/app/home`; on an error (401, 409, 503) it shows the API message in a toast. When the user closes the popup, nothing is shown; when the popup does not open or Google answers with an error, a translated toast (`landing.auth.googleSignInFailed`) is shown. `GoogleLogin` also renders the "or" divider above the button. When `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is empty, `GoogleLogin` renders nothing and loads no script; when the script does not load, it hides the button area and the divider.
7. **Logout.** `useLogout` (`apps/web/src/hooks/useLogout.ts`) closes the socket of the tab (`disconnect()` of the socket service, which also forgets the joined pair ids), clears the React Query cache, goes to `/`, clears both cookies and resets the user in the store. The user's pair partners get `user-offline` when this was the user's last socket. The next sign-in in the same tab opens a new socket with the new access token. The e-mail change on the profile page ends the session in the same way: 3 s after the save, the page clears both cookies, closes the socket and opens `/login`.
