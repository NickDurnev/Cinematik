export type SslTarget = { host: string | undefined; stage: string | undefined };

export const SSL_CA_REQUIRED_MESSAGE =
  "DATABASE_SSL_CA is required unless DB_HOST is localhost or 127.0.0.1 and STAGE is not prod";

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

/** True when a connection without SSL is allowed: a local host and a stage other than prod. */
export function allowsPlainConnection(target: SslTarget): boolean {
  return (
    target.host !== undefined &&
    LOCAL_HOSTS.includes(target.host) &&
    target.stage !== "prod"
  );
}

export function isBlankCa(ca: string | undefined): boolean {
  return !ca || !ca.trim();
}

/**
 * Builds the `ssl` option of the Postgres connection. A CA gives strict TLS. Without a CA,
 * only a local, non-prod target may connect without SSL; any other target throws.
 */
export function buildSslOptions(
  ca: string | undefined,
  target: SslTarget,
): { ca: string; rejectUnauthorized: true } | false {
  if (ca === undefined || isBlankCa(ca)) {
    if (allowsPlainConnection(target)) {
      return false;
    }
    throw new Error(SSL_CA_REQUIRED_MESSAGE);
  }
  return { ca, rejectUnauthorized: true };
}
