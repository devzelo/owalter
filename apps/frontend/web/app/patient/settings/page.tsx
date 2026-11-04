"use client";

import { LiveSettings } from "@/components/portal/LiveSettings";
import { SettingsPage } from "@/components/portal/SettingsPage";
import { api } from "@/lib/api";

export default function PatientSettingsPage() {
  return api ? <LiveSettings role="patient" /> : <SettingsPage role="patient" accent="flame" />;
}
