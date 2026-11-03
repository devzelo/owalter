import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { ErrorCode } from "@owalter/contracts";

/**
 * Throws an error the global handler turns into
 * `{ error: { code, message } }`. `message` is shown to users, so it must be
 * plain and never contain internal detail or PHI.
 */
export function fail(status: ContentfulStatusCode, code: ErrorCode, message: string): never {
  throw new HTTPException(status, { message, cause: code });
}

export function errorCodeFor(status: number): ErrorCode {
  if (status === 400 || status === 413) return "invalid_input";
  if (status === 401) return "unauthenticated";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status === 503) return "unavailable";
  return "internal";
}
