import { createApiClient } from "@owalter/api-client";

/**
 * Set → the admin portal signs in against the Owalter API.
 * Unset → scaffold mode: the module map only, no sign-in.
 * Read literally so Next inlines it at build time.
 */
export const API_URL = process.env.NEXT_PUBLIC_API_URL || null;

export const api = API_URL ? createApiClient(API_URL) : null;
