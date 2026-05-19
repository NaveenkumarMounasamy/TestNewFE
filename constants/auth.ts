/** Default email on login screen (standard user). */
export const DEMO_LOGIN_EMAIL = 'test@atheniq.dev';

/** Test admin account — must match API <c>AdminAccess:AdminEmails</c>. */
export const ADMIN_TEST_EMAIL = 'admin@atheniq.dev';

export function isAdminEmail(email: string | null | undefined): boolean {
  return email?.trim().toLowerCase() === ADMIN_TEST_EMAIL.toLowerCase();
}
