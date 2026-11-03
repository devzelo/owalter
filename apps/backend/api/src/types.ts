import type { SessionUser } from "@owalter/contracts";

/** Per-request values set by middleware in app.ts. */
export type AppEnv = {
  Variables: {
    requestId: string;
    /** Client IP, resolved once per request (see lib/client-ip.ts). */
    ip: string;
    /** Set when the request carries a valid session. */
    user: SessionUser | undefined;
  };
};
