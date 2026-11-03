import type { Metadata } from "next";
import { PatientShell } from "@/components/portal/PatientShell";

export const metadata: Metadata = {
  title: { default: "Patient Portal", template: "%s · Owalter Patient" },
};

export default function PatientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PatientShell>{children}</PatientShell>;
}
