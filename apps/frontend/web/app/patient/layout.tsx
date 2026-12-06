import type { Metadata } from "next";
import { PatientShell } from "@/components/portal/PatientShell";
import { BRAND } from "@owalter/contracts";

export const metadata: Metadata = {
  title: { default: "Patient Portal", template: `%s · ${BRAND} Patient` },
  // Signed-in pages never belong in search results.
  robots: { index: false, follow: false },
};

export default function PatientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PatientShell>{children}</PatientShell>;
}
