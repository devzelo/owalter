"use client";

import { LiveSecuritySettings } from "@/components/portal/LiveSecuritySettings";
import { SettingsPage } from "@/components/portal/SettingsPage";
import { api } from "@/lib/api";

export default function TherapistSettingsPage() {
  return api ? <LiveSecuritySettings /> : <SettingsPage role="therapist" accent="magenta" />;
}
