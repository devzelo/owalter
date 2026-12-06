import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { randomUUID } from "node:crypto";
import { secureHeaders } from "hono/secure-headers";
import type { ErrorCode } from "@owalter/contracts";
import { isDbReady } from "@owalter/db";
import type { Env } from "./env.js";
import type { AppEnv } from "./types.js";
import { accountRoutes } from "./account/routes.js";
import { adminAuditRoutes } from "./admin/audit.js";
import { adminUserRoutes } from "./admin/users.js";
import { appointmentRoutes } from "./appointments/routes.js";
import { adminAuthRoutes } from "./auth/admin.js";
import { mfaRoutes } from "./auth/mfa.js";
import { isAdminPath, loadSession } from "./auth/middleware.js";
import { passwordRoutes } from "./auth/password.js";
import { authRoutes } from "./auth/routes.js";
import { signupRoutes } from "./auth/signup.js";
import { clientIp } from "./lib/client-ip.js";
import { errorCodeFor } from "./lib/http.js";
import { createHasher } from "./lib/identifiers.js";
import { createMailer, type Mailer } from "./lib/mailer.js";
import { createSecretBox } from "./lib/secret-box.js";
import { publicRoutes } from "./public/routes.js";
import { contactRoutes } from "./contact/routes.js";
import { adminArticleRoutes, publicArticleRoutes } from "./content/articles.js";
import { adminFaqRoutes, adminTestimonialRoutes, publicFaqRoutes, publicTestimonialRoutes } from "./content/site-lists.js";
import { adminPodcastRoutes, adminVideoRoutes, publicPodcastRoutes, publicVideoRoutes } from "./content/media.js";
import { adminResourceHubRoutes, publicResourceHubRoutes } from "./content/resource-hub.js";
import { adminPracticeRoutes, publicPracticeRoutes } from "./content/practice.js";
import { adminVisitTypeRoutes } from "./visit-types/routes.js";
import { adminPageTextRoutes, publicPageTextRoutes } from "./content/pages.js";
import { adminProviderRoutes } from "./admin/providers.js";
import { adminSetupRoutes, adminTeamRoutes } from "./admin/team.js";
import { adminAppointmentRoutes } from "./admin/appointments.js";
import { messageRoutes } from "./messages/routes.js";
import { notificationRoutes } from "./notifications/routes.js";
import { adminExerciseRoutes, programRoutes } from "./programs/routes.js";
import { adminContactRoutes } from "./admin/contact.js";
import { therapistPatientRoutes } from "./therapists/patients.js";
import { therapistRoutes } from "./therapists/routes.js";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * The only routes anyone may call without a session. Everything else needs
 * one before routing even starts, so a new route is closed by default even if
 * its author forgets `requireRole` (BAA §8.3). Routes still check the role.
 */
const PUBLIC_ROUTES = new Set([
  "GET /health",
  "POST /auth/login",
  "POST /auth/logout",
  "POST /auth/password/forgot",
  "POST /auth/password/reset",
  "POST /auth/signup",
  "POST /auth/signup/verify",
  "POST /auth/signup/resend",
  "POST /auth/admin/login",
  "POST /auth/admin/logout",
  // Setting up an admin's sign-in from an emailed single-use link (src/admin/team.ts): rate-limited.
  "POST /auth/admin/setup/start",
  "POST /auth/admin/setup/finish",
  // The website's contact form (src/contact/routes.ts): rate-limited and spam-checked.
  "POST /contact",
]);

/**
 * Read-only public data for the website (src/public/routes.ts): GET only,
 * and only under this prefix. Nothing under it may change or reveal records.
 */
const PUBLIC_READ_PREFIX = "/public/";
const isPublic = (method: string, path: string) =>
  PUBLIC_ROUTES.has(`${method} ${path.replace(/\/$/, "") || "/"}`) || (method === "GET" && path.startsWith(PUBLIC_READ_PREFIX));

/** A request path that's safe to log: record ids collapsed, control characters removed. */
const loggablePath = (path: string) =>
  path
    .replace(/[0-9a-f]{24}/gi, ":id")
    .replace(/[^\x21-\x7e]/g, "?")
    .slice(0, 120);

/** "file:line" of the first stack frame: enough to find the bug, nothing from the request. */
const whereThrown = (err: Error) => err.stack?.split("\n").find((l) => l.trim().startsWith("at "))?.trim() ?? "";

export type AppDeps = {
  /** Defaults to the transport in env; tests pass one that captures messages. */
  mailer?: Mailer;
};

export function createApp(env: Env, deps: AppDeps = {}) {
  const app = new Hono<AppEnv>();
  const mailer = deps.mailer ?? createMailer(env);
  const box = createSecretBox(env.MFA_ENCRYPTION_KEY, env.MFA_ENCRYPTION_KEY_PREVIOUS);
  const hasher = createHasher(env.HMAC_KEY);
  const dataBox = createSecretBox(env.DATA_ENCRYPTION_KEY);
  const webOrigins = new Set(env.WEB_ORIGINS);
  const adminOrigins = new Set(env.ADMIN_ORIGINS);
  const originAllowed = (origin: string, path: string) => (isAdminPath(path) ? adminOrigins : webOrigins).has(origin);

  // Always made here, never taken from the client's X-Request-Id, so nobody
  // can plant or reuse ids in the logs and audit rows. Still returned in the
  // response header, for support.
  app.use("*", async (c, next) => {
    const id = randomUUID();
    c.set("requestId", id);
    c.header("X-Request-Id", id);
    await next();
  });

  // Method, path (ids removed), status and timing only — no query strings,
  // bodies or user identifiers, so request logs never carry PHI (BAA §8.4).
  if (env.NODE_ENV !== "test") {
    app.use("*", async (c, next) => {
      const started = performance.now();
      await next();
      const ms = Math.round(performance.now() - started);
      console.log(`${c.req.method} ${loggablePath(c.req.path)} ${c.res.status} ${ms}ms ${c.get("requestId")}`);
    });
  }

  app.use("*", secureHeaders());
  app.use("*", async (c, next) => {
    await next();
    // Responses can hold patient data: never let a browser or proxy cache them.
    c.header("Cache-Control", "no-store");
  });

  app.use(
    "*",
    cors({
      origin: (origin, c) => (originAllowed(origin, c.req.path) ? origin : null),
      credentials: true,
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type"],
      maxAge: 600,
    }),
  );

  // CSRF: the session cookie is SameSite=Lax, and state-changing requests from
  // a browser must come from an allowed origin. (Non-browser clients send no
  // Origin and carry no cookie unless they were given one.)
  app.use("*", async (c, next) => {
    const origin = c.req.header("origin");
    if (UNSAFE_METHODS.has(c.req.method) && origin && !originAllowed(origin, c.req.path)) {
      throw new HTTPException(403, {
        message: "This request isn't allowed from that site.",
        cause: "origin_not_allowed" satisfies ErrorCode,
      });
    }
    await next();
  });

  app.use(
    "*",
    bodyLimit({
      maxSize: 64 * 1024,
      onError: (c) =>
        c.json({ error: { code: "invalid_input", message: "That request is too large." } }, 413),
    }),
  );

  app.use("*", async (c, next) => {
    c.set("ip", clientIp(c, env.TRUST_PROXY_HOPS));
    await next();
  });
  app.use("*", loadSession(env));
  app.use("*", async (c, next) => {
    if (!c.get("user") && !isPublic(c.req.method, c.req.path)) {
      throw new HTTPException(401, {
        message: "Please sign in to continue.",
        cause: "unauthenticated" satisfies ErrorCode,
      });
    }
    await next();
  });

  app.get("/health", (c) =>
    isDbReady()
      ? c.json({ status: "ok" })
      : c.json({ error: { code: "unavailable", message: "Database unavailable." } }, 503),
  );
  app.route("/auth", authRoutes(env, hasher, box));
  app.route("/auth/mfa", mfaRoutes(box, mailer));
  app.route("/account", accountRoutes(env, mailer, hasher));
  app.route("/notifications", notificationRoutes());
  app.route("/messages", messageRoutes(mailer, dataBox));
  app.route("/", programRoutes(dataBox));
  app.route("/admin/exercises", adminExerciseRoutes());
  app.route("/admin/articles", adminArticleRoutes(env));
  app.route("/admin/testimonials", adminTestimonialRoutes(env));
  app.route("/admin/faqs", adminFaqRoutes(env));
  app.route("/admin/podcast", adminPodcastRoutes(env));
  app.route("/admin/video-categories", adminVideoRoutes(env));
  app.route("/admin/resource-hub", adminResourceHubRoutes(env));
  app.route("/admin/pages", adminPageTextRoutes(env));
  app.route("/admin/practice", adminPracticeRoutes(env));
  app.route("/admin/visit-types", adminVisitTypeRoutes());
  app.route("/admin/providers", adminProviderRoutes());
  app.route("/admin/team", adminTeamRoutes(env, mailer, hasher, box));
  app.route("/admin/appointments", adminAppointmentRoutes(mailer));
  app.route("/auth/password", passwordRoutes(mailer, hasher));
  app.route("/auth/admin/setup", adminSetupRoutes(env, mailer, hasher, box));
  app.route("/auth/admin", adminAuthRoutes(env, box, hasher, mailer));
  app.route("/auth/signup", signupRoutes(env, mailer, hasher));
  app.route("/", therapistRoutes());
  app.route("/therapist", therapistPatientRoutes(dataBox));
  app.route("/public", publicRoutes(env));
  app.route("/public/articles", publicArticleRoutes());
  app.route("/public/testimonials", publicTestimonialRoutes());
  app.route("/public/faqs", publicFaqRoutes());
  app.route("/public/podcast", publicPodcastRoutes());
  app.route("/public/videos", publicVideoRoutes());
  app.route("/public/resource-hub", publicResourceHubRoutes());
  app.route("/public/pages", publicPageTextRoutes());
  app.route("/public/practice", publicPracticeRoutes());
  app.route("/contact", contactRoutes(env, mailer, hasher, dataBox));
  app.route("/appointments", appointmentRoutes(env, mailer, dataBox));
  app.route("/admin/users", adminUserRoutes(env, mailer, hasher, dataBox));
  app.route("/admin/audit", adminAuditRoutes());
  app.route("/admin/contact-requests", adminContactRoutes(dataBox));

  app.notFound((c) => c.json({ error: { code: "not_found", message: "Not found." } }, 404));

  app.onError((err, c) => {
    if (err instanceof HTTPException) {
      const code = typeof err.cause === "string" ? err.cause : errorCodeFor(err.status);
      return c.json({ error: { code, message: err.message } }, err.status);
    }
    const code = (err as { code?: unknown }).code;
    // A unique index refused a write another request beat this one to (two
    // saves of the same slug at once): a conflict to retry, not a server error.
    if (code === 11000) {
      return c.json(
        { error: { code: "invalid_state", message: "Something with the same name or address was just saved. Change it and try again." } },
        409,
      );
    }
    // Unexpected: log the error type, code and where it was thrown. Never the
    // message or full stack: a database error message can quote an email.
    console.error(
      `[api] unhandled ${err.name}${code !== undefined ? ` code=${String(code)}` : ""} ${whereThrown(err)} (request ${c.get("requestId")})`,
    );
    return c.json(
      { error: { code: "internal", message: "Something went wrong. Please try again." } },
      500,
    );
  });

  return app;
}
