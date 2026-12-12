export const FIXED_CORS_ORIGINS: readonly string[] = [
  "http://localhost:3000",
  "https://cinematik-git-dev-nickdurnevs-projects.vercel.app",
  "https://www.cinematik.click",
];

/** The REST CORS list: the fixed origins plus the configured client origin. */
export function corsOrigins(clientAppBaseUrl?: string): string[] {
  const origins = [...FIXED_CORS_ORIGINS];
  if (clientAppBaseUrl && !origins.includes(clientAppBaseUrl)) {
    origins.push(clientAppBaseUrl);
  }
  return origins;
}
