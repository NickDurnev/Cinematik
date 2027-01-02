export type TokenType = "access" | "refresh";

export interface JwtPayload {
  id: string;
  name: string;
  email: string;
  typ?: TokenType;
}

/**
 * True when a verified payload may be used as a token of `type`: its `typ`
 * claim is `type`, or it has no `typ` claim (tokens signed before the claim
 * existed). Any other `typ` value is refused.
 */
export function isTokenOfType(
  payload: { typ?: unknown },
  type: TokenType,
): boolean {
  return payload.typ === undefined || payload.typ === type;
}
