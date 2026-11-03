import type { Metadata } from "next";
import { TherapistShell } from "@/components/portal/TherapistShell";

export const metadata: Metadata = {
  title: { default: "Therapist Portal", template: "%s · Owalter Therapist" },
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
