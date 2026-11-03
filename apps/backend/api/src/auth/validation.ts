import type { Context } from "hono";

/**
 * zValidator hook: turns a Zod failure into the standard error body, using the
 * first issue's message (the schemas' messages are written for end users).
 */
export function validationHook(
  result: { success: true } | { success: false; error: { issues: { message: string }[] } },
  c: Context,
) {
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Check the form and try again.";
    return c.json({ error: { code: "invalid_input", message } }, 400);
  }
}
