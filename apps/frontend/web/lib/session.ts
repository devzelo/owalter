"use client";

import { createContext, useContext } from "react";
import type { SessionUser } from "@owalter/contracts";

export type PortalSession = {
  /** The signed-in user; null in demo mode. */
  user: SessionUser | null;
  /** Live mode only. */
  signOut?: () => Promise<void>;
};

export const SessionContext = createContext<PortalSession>({ user: null });

/** The signed-in portal user, or null in demo mode (pages then show sample data). */
export function useSessionUser() {
  return useContext(SessionContext).user;
}
