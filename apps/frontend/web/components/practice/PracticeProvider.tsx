"use client";

import { createContext, useContext, type ReactNode } from "react";
import { PRACTICE_DEFAULTS, type PracticeDetails } from "@owalter/contracts";

const PracticeContext = createContext<PracticeDetails>(PRACTICE_DEFAULTS);

/** Hands the practice's details (read once by the root layout) to browser components. */
export function PracticeProvider({ value, children }: { value: PracticeDetails; children: ReactNode }) {
  return <PracticeContext.Provider value={value}>{children}</PracticeContext.Provider>;
}

/** The practice's details in a browser component: phone, hours, service area, payment, experience. */
export const usePractice = () => useContext(PracticeContext);
