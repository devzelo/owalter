"use client";

import { LiveSettings } from "@/components/portal/LiveSettings";
import { SettingsPage } from "@/components/portal/SettingsPage";
import { api } from "@/lib/api";

export default function TherapistSettingsPage() {
  return api ? <LiveSettings role="therapist" /> : <SettingsPage role="therapist" accent="magenta" />;
}
