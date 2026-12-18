const envAllowedDomain =
  typeof process !== "undefined" && process.env
    ? process.env.EXPO_PUBLIC_ALLOWED_DOMAIN
    : undefined;

export const ALLOWED_DOMAIN = (envAllowedDomain || "hbplus.fit")
  .trim()
  .toLowerCase();

export const ACCESS_RESTRICTED_ERROR =
  "Access restricted. Please login using your official domain email.";

/**
 * Extracts and normalizes the domain portion of an email address.
 */
export function getEmailDomain(email?: string | null): string | null {
  if (!email) return null;
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === normalized.length - 1) return null;
  return normalized.slice(atIndex + 1);
}

/**
 * Returns true only when the email belongs strictly to the approved domain.
 */
export function isAllowedEmail(email?: string | null): boolean {
  return getEmailDomain(email) === ALLOWED_DOMAIN;
}
