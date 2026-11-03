import { createApiClient } from "@owalter/api-client";

/**
 * Set → **live mode**: real accounts and data through the Owalter API.
 * Unset → **demo mode**: the client-approved clickable demo with sample data
 * and no sign-in (what `npm run dist` exports).
 *
 * Must be read as `process.env.NEXT_PUBLIC_API_URL` literally so Next inlines it.
 */
export const API_URL = process.env.NEXT_PUBLIC_API_URL || null;

export const api = API_URL ? createApiClient(API_URL) : null;
