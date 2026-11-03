import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import type { ErrorCode } from "@owalter/contracts";
import { isDbReady } from "@owalter/db";
import type { Env } from "./env.js";
import type { AppEnv } from "./types.js";
import { adminUserRoutes } from "./admin/users.js";
import { appointmentRoutes } from "./appointments/routes.js";
import { adminAuthRoutes } from "./auth/admin.js";
import { loadSession } from "./auth/middleware.js";
import { passwordRoutes } from "./auth/password.js";
import { authRoutes } from "./auth/routes.js";
import { signupRoutes } from "./auth/signup.js";
import { clientIp } from "./lib/client-ip.js";
import { errorCodeFor } from "./lib/http.js";
import { createMailer, type Mailer } from "./lib/mailer.js";
import { createSecretBox } from "./lib/secret-box.js";
import { therapistRoutes } from "./therapists/routes.js";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export type AppDeps = {
  /** Defaults to the transport in env; tests pass one that captures messages. */
  mailer?: Mailer;
};

export function createApp(env: Env, deps: AppDeps = {}) {
  const app = new Hono<AppEnv>();
  const mailer = deps.mailer ?? createMailer(env);
  const box = createSecretBox(env.MFA_ENCRYPTION_KEY);
  const allowedOrigins = new Set(env.WEB_ORIGINS);

  app.use("*", requestId());

  // Method, path, status and timing only — no query strings, bodies or user
  // identifiers, so request logs never carry PHI (BAA §8.4).
  if (env.NODE_ENV !== "test") {
    app.use("*", async (c, next) => {
      const started = performance.now();
      await next();
      const ms = Math.round(performance.now() - started);
      console.log(`${c.req.method} ${c.req.path} ${c.res.status} ${ms}ms ${c.get("requestId")}`);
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
      origin: (origin) => (allowedOrigins.has(origin) ? origin : null),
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
    if (UNSAFE_METHODS.has(c.req.method) && origin && !allowedOrigins.has(origin)) {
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
    c.set("ip", clientIp(c, env.TRUST_PROXY));
    await next();
  });
  app.use("*", loadSession(env));

  app.get("/health", (c) =>
    isDbReady()
      ? c.json({ status: "ok" })
      : c.json({ error: { code: "unavailable", message: "Database unavailable." } }, 503),
  );
  app.route("/auth", authRoutes(env));
  app.route("/auth/password", passwordRoutes(mailer));
  app.route("/auth/admin", adminAuthRoutes(env, box));
  app.route("/auth/signup", signupRoutes(env, mailer));
  app.route("/", therapistRoutes());
  app.route("/appointments", appointmentRoutes(mailer));
  app.route("/admin/users", adminUserRoutes(mailer));

  app.notFound((c) => c.json({ error: { code: "not_found", message: "Not found." } }, 404));

  app.onError((err, c) => {
    if (err instanceof HTTPException) {
      const code = typeof err.cause === "string" ? err.cause : errorCodeFor(err.status);
      return c.json({ error: { code, message: err.message } }, err.status);
    }
    // Unexpected: log the error type and request id only, never the request.
    console.error(`[api] unhandled ${err.name} (request ${c.get("requestId")})`, err.stack);
    return c.json(
      { error: { code: "internal", message: "Something went wrong. Please try again." } },
      500,
    );
  });

  return app;
}
