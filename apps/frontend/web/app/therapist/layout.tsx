import type { Metadata } from "next";
import { TherapistShell } from "@/components/portal/TherapistShell";
import { BRAND } from "@owalter/contracts";

export const metadata: Metadata = {
  title: { default: "Therapist Portal", template: `%s · ${BRAND} Therapist` },
  // Signed-in pages never belong in search results.
  robots: { index: false, follow: false },
};

export default function TherapistLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <TherapistShell>{children}</TherapistShell>;
}
