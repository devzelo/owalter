"use client";

import { createContext, useContext } from "react";
import type { SessionUser } from "@owalter/contracts";

export type PortalSession = {
  /** The signed-in user; null in demo mode. */
  user: SessionUser | null;
  /** Live mode only. */
  signOut?: () => Promise<void>;
  /** Live mode only: reads the signed-in user again, e.g. after they change their name. */
  refresh?: () => Promise<void>;
};

export const SessionContext = createContext<PortalSession>({ user: null });

/** The signed-in portal user, or null in demo mode (pages then show sample data). */
export function useSessionUser() {
  return useContext(SessionContext).user;
}

/** Live mode: re-reads the signed-in user, so the shell shows a new name at once. */
export function useSessionRefresh() {
  return useContext(SessionContext).refresh;
}
